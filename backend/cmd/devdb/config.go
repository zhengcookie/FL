package main

import (
	"errors"
	"flag"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strconv"
	"strings"
)

const (
	defaultPGVersion = "19.0.0"
	defaultPort      = 5432
	defaultDataRoot  = ".local/devdb"
	defaultMirror    = "https://repo1.maven.org/maven2"

	devUser     = "forklift"
	devPassword = "forklift123"
	devDatabase = "forklift_training"

	envDataRoot     = "DEVDB_DATA_ROOT"
	envPort         = "DEVDB_PORT"
	envPGVersion    = "DEVDB_PG_VERSION"
	envBinariesPath = "DEVDB_PG_BIN"
	envMirror       = "DEVDB_PG_MIRROR"
)

var pgVersionPattern = regexp.MustCompile(`^[0-9]+(\.[0-9]+){1,2}$`)
var pgBinaryVersionPattern = regexp.MustCompile(`(?i)PostgreSQL\)\s+([0-9]+)`)

type options struct {
	dataRoot     string
	port         uint
	pgVersion    string
	binariesPath string
	mirror       string
	reset        bool
	stop         bool
}

type layout struct {
	root    string
	data    string
	runtime string
	bin     string
	logFile string
}

func parseOptions(args []string) (options, error) {
	portDefault, err := envUint(envPort, defaultPort)
	if err != nil {
		return options{}, err
	}
	opts := options{}
	fs := flag.NewFlagSet("devdb", flag.ContinueOnError)
	fs.SetOutput(os.Stdout)
	fs.StringVar(&opts.dataRoot, "data-root", envString(envDataRoot, defaultDataRoot), "数据根目录（data、二进制、日志都在其下；也可用 DEVDB_DATA_ROOT）")
	fs.UintVar(&opts.port, "port", portDefault, "监听端口 127.0.0.1（也可用 DEVDB_PORT）")
	fs.StringVar(&opts.pgVersion, "pg-version", envString(envPGVersion, defaultPGVersion), "PostgreSQL 版本，主版本须与已有二进制/数据目录一致（也可用 DEVDB_PG_VERSION）")
	fs.StringVar(&opts.binariesPath, "binaries-path", envString(envBinariesPath, ""), "已解压的 PostgreSQL 二进制目录，含 bin/pg_ctl；空则用 <data-root>/bin（也可用 DEVDB_PG_BIN）")
	fs.StringVar(&opts.mirror, "mirror", envString(envMirror, defaultMirror), "PostgreSQL 二进制下载源（Maven 仓库基址，也可用 DEVDB_PG_MIRROR）")
	fs.BoolVar(&opts.reset, "reset", false, "清空 <data-root>/data 后重新初始化（数据丢失）")
	fs.BoolVar(&opts.stop, "stop", false, "停止该数据目录上运行的 PostgreSQL 后退出")
	fs.Usage = func() {
		fmt.Fprintln(fs.Output(), "用法: devdb [flags]（flag 优先于 DEVDB_* 环境变量）")
		fs.PrintDefaults()
	}
	if err := fs.Parse(args); err != nil {
		return options{}, err
	}
	if fs.NArg() > 0 {
		return options{}, fmt.Errorf("不接受的参数: %s", strings.Join(fs.Args(), " "))
	}
	if opts.port == 0 || opts.port > 65535 {
		return options{}, fmt.Errorf("端口必须在 1-65535 之间: %d", opts.port)
	}
	if !pgVersionPattern.MatchString(opts.pgVersion) {
		return options{}, fmt.Errorf("pg-version 需形如 19.0.0: %q", opts.pgVersion)
	}
	opts.dataRoot = strings.TrimSpace(opts.dataRoot)
	if opts.dataRoot == "" {
		return options{}, errors.New("data-root 不能为空")
	}
	opts.binariesPath = strings.TrimSpace(opts.binariesPath)
	opts.mirror = strings.TrimSpace(opts.mirror)
	if opts.mirror == "" {
		opts.mirror = defaultMirror
	}
	if opts.reset && opts.stop {
		return options{}, errors.New("-reset 与 -stop 不能同时使用")
	}
	return opts, nil
}

func envString(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func envUint(key string, fallback uint) (uint, error) {
	v := strings.TrimSpace(os.Getenv(key))
	if v == "" {
		return fallback, nil
	}
	n, err := strconv.ParseUint(v, 10, 32)
	if err != nil {
		return 0, fmt.Errorf("环境变量 %s 不是合法端口: %q", key, v)
	}
	return uint(n), nil
}

func newLayout(dataRoot string) (layout, error) {
	root, err := filepath.Abs(dataRoot)
	if err != nil {
		return layout{}, fmt.Errorf("解析 data-root 失败: %w", err)
	}
	return layout{
		root:    root,
		data:    filepath.Join(root, "data"),
		runtime: filepath.Join(root, "runtime"),
		bin:     filepath.Join(root, "bin"),
		logFile: filepath.Join(root, "postgres.log"),
	}, nil
}

func connectionURL(port uint) string {
	return fmt.Sprintf("postgres://%s:%s@localhost:%d/%s?sslmode=disable", devUser, devPassword, port, devDatabase)
}

func majorVersion(version string) string {
	parts := strings.SplitN(version, ".", 2)
	return parts[0]
}

func pgBinaryName(base string) string {
	if runtime.GOOS == "windows" {
		return base + ".exe"
	}
	return base
}

func hasBinaries(binDir string) bool {
	info, err := os.Stat(filepath.Join(binDir, "bin", pgBinaryName("pg_ctl")))
	return err == nil && !info.IsDir()
}

func parseBinaryMajor(output string) string {
	m := pgBinaryVersionPattern.FindStringSubmatch(output)
	if len(m) != 2 {
		return ""
	}
	return m[1]
}

func binaryMajor(binDir string) (string, error) {
	bin := filepath.Join(binDir, "bin", pgBinaryName("postgres"))
	out, err := exec.Command(bin, "--version").CombinedOutput()
	if err != nil {
		return "", fmt.Errorf("%s --version 失败: %w（%s）", bin, err, strings.TrimSpace(string(out)))
	}
	return parseBinaryMajor(string(out)), nil
}

func dataDirMajor(dataDir string) (string, error) {
	b, err := os.ReadFile(filepath.Join(dataDir, "PG_VERSION"))
	if errors.Is(err, os.ErrNotExist) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	return strings.TrimSpace(string(b)), nil
}

func checkCompatibility(opts options, l layout, binDir string) error {
	if err := checkDataDir(opts, l); err != nil {
		return err
	}
	return checkBinaries(opts, binDir)
}

func checkDataDir(opts options, l layout) error {
	want := majorVersion(opts.pgVersion)
	got, err := dataDirMajor(l.data)
	if err != nil {
		return fmt.Errorf("读取数据目录版本失败（%s）: %w", l.data, err)
	}
	if got != "" && got != want {
		return fmt.Errorf("数据目录 %s 由 PostgreSQL %s 创建，与 -pg-version %s 主版本不一致；为免误删数据已拒绝启动：用 -reset 清空重建，或改用主版本为 %s 的 -pg-version", l.data, got, opts.pgVersion, got)
	}
	return nil
}

func checkBinaries(opts options, binDir string) error {
	if !hasBinaries(binDir) {
		return nil
	}
	want := majorVersion(opts.pgVersion)
	binVersion, err := binaryMajor(binDir)
	if err != nil {
		return fmt.Errorf("读取 PostgreSQL 二进制版本失败（%s）: %w", binDir, err)
	}
	if binVersion == "" {
		return fmt.Errorf("无法识别 PostgreSQL 二进制版本（%s/bin/%s --version）", binDir, pgBinaryName("postgres"))
	}
	if binVersion != want {
		return fmt.Errorf("二进制目录 %s 是 PostgreSQL %s，与 -pg-version %s 主版本不一致：改用匹配的 -pg-version，或让 -binaries-path 指向正确版本", binDir, binVersion, opts.pgVersion)
	}
	return nil
}

// checkPortFree 只探测 IPv4 回环：PostgreSQL 默认 listen_addresses=localhost，
// 本机现有占用（Docker 映射、旧 devdb）都会落到 127.0.0.1 上。
func checkPortFree(port uint) error {
	ln, err := net.Listen("tcp4", fmt.Sprintf("127.0.0.1:%d", port))
	if err != nil {
		return fmt.Errorf("无法监听 127.0.0.1:%d: %w", port, err)
	}
	return ln.Close()
}
