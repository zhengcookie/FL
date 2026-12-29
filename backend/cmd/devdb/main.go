// Package main 提供本地开发用的内嵌 PostgreSQL 启动器（cmd/devdb）。
//
// 起的是真实的 PostgreSQL 进程（embedded-postgres 复用或下载官方二进制），不是 SQL
// 协议模拟器：迁移、JSONB、advisory lock 与 pgx 原生 SQL 都与生产同引擎。默认账号、
// 库名、端口与 backend/.env、backend/docker-compose.yml 对齐，因此不用改 DATABASE_URL。
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	embeddedpostgres "github.com/fergusstrange/embedded-postgres"
)

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, "devdb:", err)
		os.Exit(1)
	}
}

func run(args []string) error {
	opts, err := parseOptions(args)
	if errors.Is(err, flag.ErrHelp) {
		return nil
	}
	if err != nil {
		return err
	}
	l, err := newLayout(opts.dataRoot)
	if err != nil {
		return err
	}
	binDir := l.bin
	if opts.binariesPath != "" {
		binDir, err = filepath.Abs(opts.binariesPath)
		if err != nil {
			return fmt.Errorf("解析 binaries-path 失败: %w", err)
		}
	}
	if opts.stop {
		return stopServer(l, binDir)
	}
	if err := checkPortFree(opts.port); err != nil {
		return fmt.Errorf("%w；可能已有 PostgreSQL 或 devdb 在运行：换 -port 并同步 DATABASE_URL，或先执行 make dev-db-stop", err)
	}
	if opts.reset {
		if err := checkBinaries(opts, binDir); err != nil {
			return err
		}
		if err := os.RemoveAll(l.data); err != nil {
			return fmt.Errorf("清空数据目录 %s 失败: %w", l.data, err)
		}
		fmt.Printf("devdb: 已清空数据目录 %s\n", l.data)
	} else if err := checkCompatibility(opts, l, binDir); err != nil {
		return err
	}
	if err := os.MkdirAll(l.root, 0o755); err != nil {
		return fmt.Errorf("创建数据根 %s 失败: %w", l.root, err)
	}
	logFile, err := os.OpenFile(l.logFile, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o644)
	if err != nil {
		return fmt.Errorf("打开日志 %s 失败: %w", l.logFile, err)
	}
	defer func() { _ = logFile.Close() }()

	cfg := embeddedpostgres.DefaultConfig().
		Version(embeddedpostgres.PostgresVersion(opts.pgVersion)).
		Port(uint32(opts.port)).
		Database(devDatabase).
		Username(devUser).
		Password(devPassword).
		RuntimePath(l.runtime).
		DataPath(l.data).
		BinariesPath(binDir).
		BinaryRepositoryURL(opts.mirror).
		Locale("C").
		Encoding("UTF8").
		StartParameters(map[string]string{"timezone": "Asia/Shanghai"}).
		StartTimeout(60 * time.Second).
		Logger(logFile)
	pg := embeddedpostgres.NewDatabase(cfg)
	if err := pg.Start(); err != nil {
		return fmt.Errorf("启动 PostgreSQL %s 失败: %w（日志 %s）", opts.pgVersion, err, l.logFile)
	}
	fmt.Printf("devdb: PostgreSQL %s 已就绪（数据 %s，日志 %s）\n", opts.pgVersion, l.data, l.logFile)
	fmt.Printf("devdb: DATABASE_URL=%s\n", connectionURL(opts.port))
	fmt.Println("devdb: 另开终端执行 make run（启动时自动迁移；也可先 make migrate-up）")
	fmt.Println("devdb: 前台运行中，Ctrl+C 停止")

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, os.Interrupt, syscall.SIGTERM)
	defer signal.Stop(sigCh)
	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-sigCh:
			fmt.Println("devdb: 正在停止 PostgreSQL...")
			if !postgresRunning(l.data) {
				fmt.Println("devdb: PostgreSQL 已不在运行")
				return nil
			}
			if err := pg.Stop(); err != nil {
				return fmt.Errorf("停止 PostgreSQL 失败: %w", err)
			}
			fmt.Println("devdb: 已停止")
			return nil
		case <-ticker.C:
			if !postgresRunning(l.data) {
				fmt.Println("devdb: PostgreSQL 已停止")
				return nil
			}
		}
	}
}

func stopServer(l layout, binDir string) error {
	if !postgresRunning(l.data) {
		fmt.Printf("devdb: 数据目录 %s 没有运行中的 PostgreSQL（无 postmaster.pid）\n", l.data)
		return nil
	}
	pgCtl := filepath.Join(binDir, "bin", pgBinaryName("pg_ctl"))
	if _, err := os.Stat(pgCtl); err != nil {
		return fmt.Errorf("未找到 pg_ctl（%s）：请用 -binaries-path 指定含 bin/pg_ctl 的 PostgreSQL 二进制目录", pgCtl)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, pgCtl, "stop", "-w", "-D", l.data)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("停止 PostgreSQL 失败: %w", err)
	}
	fmt.Println("devdb: 已停止")
	return nil
}

func postgresRunning(dataDir string) bool {
	_, err := os.Stat(filepath.Join(dataDir, "postmaster.pid"))
	return err == nil
}
