package logger

import (
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"go.uber.org/zap"
)

func TestIsSensitiveKey(t *testing.T) {
	sensitive := []string{"password", "Password", "api_secret", "jwt_token", "auth_code", "SMTP_PASSWORD", "token", "mobile_phone"}
	for _, k := range sensitive {
		if !isSensitiveKey(k) {
			t.Errorf("%q 应判为敏感", k)
		}
	}
	plain := []string{"user_id", "path", "duration_ms", "message", "level"}
	for _, k := range plain {
		if isSensitiveKey(k) {
			t.Errorf("%q 不应判为敏感", k)
		}
	}
}

func TestRedact(t *testing.T) {
	if got := Redact(zap.String("password", "s3cret")); got.String != "***" {
		t.Errorf("敏感 key 值应打码, got %q", got.String)
	}
	if got := Redact(zap.Int("user_id", 7)); got.Integer != 7 {
		t.Errorf("非敏感 key 原样, got %v", got.Integer)
	}
}

func TestRedactError(t *testing.T) {
	err := errors.New(`连接失败: postgres://user:topsecret@db:5432/x?sslmode=disable`)
	got := RedactError(err)
	if got == err.Error() {
		t.Errorf("错误串应脱敏, got %q", got)
	}
	if strings.Contains(got, "topsecret") {
		t.Errorf("密码不应残留, got %q", got)
	}
	plain := errors.New("普通错误")
	if RedactError(plain) != plain.Error() {
		t.Error("无凭证错误应原样")
	}
}

func TestNew_RedactedJSONFile(t *testing.T) {
	const key = "FL_TEST_LOG_OUTPUT_DIR"
	if dir := os.Getenv(key); dir != "" {
		z, err := New(Config{Level: "info", Format: "json", OutputDir: dir})
		if err != nil {
			t.Fatal(err)
		}
		z.Warn("credential leak",
			zap.String("token", "abc123"),
			zap.Error(errors.New("连接失败: postgres://user:topsecret@db:5432/x")),
		)
		if err := z.Sync(); err != nil {
			t.Fatal(err)
		}
		return
	}

	// Sync 不关闭轮转文件，Windows 下须等写入进程退出后才能清理临时目录。
	dir := t.TempDir()
	cmd := exec.CommandContext(t.Context(), os.Args[0], "-test.run=^TestNew_RedactedJSONFile$")
	cmd.Env = append(os.Environ(), key+"="+dir)
	if output, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("写日志失败: %v, %s", err, output)
	}
	data, err := os.ReadFile(filepath.Join(dir, "app.log"))
	if err != nil {
		t.Fatal(err)
	}
	var entry struct{ Token, Error, Msg string }
	if err := json.Unmarshal(data, &entry); err != nil {
		t.Fatal(err)
	}
	if entry.Msg != "credential leak" || entry.Token != "***" || !strings.Contains(entry.Error, "***") {
		t.Errorf("日志正文或脱敏字段不符合预期: %s", data)
	}
	if strings.Contains(string(data), "abc123") || strings.Contains(string(data), "topsecret") {
		t.Error("日志中残留原始凭证")
	}
}
