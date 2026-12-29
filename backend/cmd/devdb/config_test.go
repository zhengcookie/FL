package main

import (
	"net"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func clearDevdbEnv(t *testing.T) {
	t.Helper()
	for _, k := range []string{envDataRoot, envPort, envPGVersion, envBinariesPath, envMirror} {
		t.Setenv(k, "")
	}
}

func TestParseOptionsDefaults(t *testing.T) {
	clearDevdbEnv(t)
	opts, err := parseOptions(nil)
	if err != nil {
		t.Fatalf("parseOptions: %v", err)
	}
	if opts.dataRoot != defaultDataRoot || opts.port != defaultPort || opts.pgVersion != defaultPGVersion {
		t.Fatalf("默认值不符: %+v", opts)
	}
	if opts.binariesPath != "" || opts.mirror != defaultMirror || opts.reset || opts.stop {
		t.Fatalf("默认值不符: %+v", opts)
	}
}

func TestParseOptionsEnvAndFlags(t *testing.T) {
	clearDevdbEnv(t)
	tmp := t.TempDir()
	envRoot := filepath.Join(tmp, "envroot")
	envBin := filepath.Join(tmp, "pgbin")
	t.Setenv(envDataRoot, envRoot)
	t.Setenv(envPort, "55432")
	t.Setenv(envPGVersion, "18.3.0")
	t.Setenv(envBinariesPath, envBin)
	t.Setenv(envMirror, "https://mirror.example/maven")
	flagRoot := filepath.Join(tmp, "flagroot")
	opts, err := parseOptions([]string{"-data-root", flagRoot, "-port", "55433", "-pg-version", "19.0.0", "-reset"})
	if err != nil {
		t.Fatalf("parseOptions: %v", err)
	}
	if opts.dataRoot != flagRoot || opts.port != 55433 || opts.pgVersion != "19.0.0" {
		t.Fatalf("flag 未覆盖默认值/环境变量: %+v", opts)
	}
	if opts.binariesPath != envBin || opts.mirror != "https://mirror.example/maven" {
		t.Fatalf("环境变量未生效: %+v", opts)
	}
	if !opts.reset || opts.stop {
		t.Fatalf("动作开关不符: %+v", opts)
	}
}

func TestParseOptionsRejects(t *testing.T) {
	t.Run("env-port", func(t *testing.T) {
		clearDevdbEnv(t)
		t.Setenv(envPort, "notaport")
		if _, err := parseOptions(nil); err == nil {
			t.Fatal("非法 DEVDB_PORT 应报错")
		}
	})
	cases := map[string][]string{
		"port-zero":      {"-port", "0"},
		"port-too-big":   {"-port", "65536"},
		"version-short":  {"-pg-version", "19"},
		"version-text":   {"-pg-version", "abc"},
		"reset-and-stop": {"-reset", "-stop"},
		"positional":     {"unexpected"},
		"unknown-flag":   {"-nope"},
	}
	for name, args := range cases {
		t.Run(name, func(t *testing.T) {
			clearDevdbEnv(t)
			if _, err := parseOptions(args); err == nil {
				t.Fatalf("%v 应报错", args)
			}
		})
	}
}

func TestNewLayout(t *testing.T) {
	root := filepath.Join(t.TempDir(), "devdb")
	l, err := newLayout(root)
	if err != nil {
		t.Fatalf("newLayout: %v", err)
	}
	absRoot, _ := filepath.Abs(root)
	if l.root != absRoot || l.data != filepath.Join(absRoot, "data") || l.runtime != filepath.Join(absRoot, "runtime") {
		t.Fatalf("布局不符: %+v", l)
	}
	if l.bin != filepath.Join(absRoot, "bin") || l.logFile != filepath.Join(absRoot, "postgres.log") {
		t.Fatalf("布局不符: %+v", l)
	}
	if strings.HasPrefix(l.data, l.runtime) || strings.HasPrefix(l.runtime, l.data) {
		t.Fatalf("data 与 runtime 必须平级（embedded-postgres 每次启动会 RemoveAll runtime）: %+v", l)
	}
}

func TestConnectionURL(t *testing.T) {
	got := connectionURL(5433)
	want := "postgres://forklift:forklift123@localhost:5433/forklift_training?sslmode=disable"
	if got != want {
		t.Fatalf("connectionURL = %q, want %q", got, want)
	}
}

func TestMajorVersionAndBinaryParse(t *testing.T) {
	for in, want := range map[string]string{"19.0.0": "19", "18.3.0": "18", "9.6.24": "9"} {
		if got := majorVersion(in); got != want {
			t.Fatalf("majorVersion(%q) = %q, want %q", in, got, want)
		}
	}
	cases := []struct{ out, want string }{
		{"postgres (PostgreSQL) 19.0 on x86_64-windows, compiled by msvc-19.44", "19"},
		{"postgres (PostgreSQL) 18.3 (Debian 18.3-1.pgdg120+1)", "18"},
		{"", ""},
		{"no version here", ""},
	}
	for _, c := range cases {
		if got := parseBinaryMajor(c.out); got != c.want {
			t.Fatalf("parseBinaryMajor(%q) = %q, want %q", c.out, got, c.want)
		}
	}
}

func TestCheckCompatibilityDataDir(t *testing.T) {
	tmp := t.TempDir()
	l, err := newLayout(filepath.Join(tmp, "devdb"))
	if err != nil {
		t.Fatalf("newLayout: %v", err)
	}
	opts := options{pgVersion: "19.0.0"}
	emptyBin := filepath.Join(tmp, "emptybin")
	if err := checkCompatibility(opts, l, emptyBin); err != nil {
		t.Fatalf("空数据目录应通过: %v", err)
	}
	if err := os.MkdirAll(l.data, 0o755); err != nil {
		t.Fatal(err)
	}
	versionFile := filepath.Join(l.data, "PG_VERSION")
	if err := os.WriteFile(versionFile, []byte("19\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if major, err := dataDirMajor(l.data); err != nil || major != "19" {
		t.Fatalf("dataDirMajor = %q, %v", major, err)
	}
	if err := checkCompatibility(opts, l, emptyBin); err != nil {
		t.Fatalf("同主版本应通过: %v", err)
	}
	if err := os.WriteFile(versionFile, []byte("18\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	err = checkCompatibility(opts, l, emptyBin)
	if err == nil || !strings.Contains(err.Error(), "-reset") {
		t.Fatalf("主版本不一致应报错并提示 -reset, got %v", err)
	}
	if _, statErr := os.Stat(versionFile); statErr != nil {
		t.Fatal("版本校验失败时不得删除数据")
	}
}

func TestHasBinaries(t *testing.T) {
	dir := t.TempDir()
	if hasBinaries(dir) {
		t.Fatal("空目录不应判定有二进制")
	}
	binDir := filepath.Join(dir, "bin")
	if err := os.MkdirAll(binDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(binDir, pgBinaryName("pg_ctl")), []byte("x"), 0o755); err != nil {
		t.Fatal(err)
	}
	if !hasBinaries(dir) {
		t.Fatal("存在 bin/pg_ctl 应判定有二进制")
	}
}

func TestCheckPortFree(t *testing.T) {
	ln, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen: %v", err)
	}
	port := uint(ln.Addr().(*net.TCPAddr).Port)
	if err := checkPortFree(port); err == nil {
		t.Fatal("被占用的端口应报错")
	}
	if err := ln.Close(); err != nil {
		t.Fatal(err)
	}
	deadline := time.Now().Add(2 * time.Second)
	for {
		err := checkPortFree(port)
		if err == nil {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("关闭监听后端口应可用: %v", err)
		}
		time.Sleep(20 * time.Millisecond)
	}
}

func TestStopServerNoRunningPostgres(t *testing.T) {
	tmp := t.TempDir()
	l, err := newLayout(filepath.Join(tmp, "devdb"))
	if err != nil {
		t.Fatalf("newLayout: %v", err)
	}
	if err := stopServer(l, filepath.Join(tmp, "nobin")); err != nil {
		t.Fatalf("没有数据目录时应为空操作: %v", err)
	}
}

func TestStopServerWithoutBinaries(t *testing.T) {
	tmp := t.TempDir()
	l, err := newLayout(filepath.Join(tmp, "devdb"))
	if err != nil {
		t.Fatalf("newLayout: %v", err)
	}
	if err := os.MkdirAll(l.data, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(l.data, "postmaster.pid"), []byte("123\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	err = stopServer(l, filepath.Join(tmp, "nobin"))
	if err == nil || !strings.Contains(err.Error(), "-binaries-path") {
		t.Fatalf("缺 pg_ctl 应报错并提示 -binaries-path, got %v", err)
	}
}
