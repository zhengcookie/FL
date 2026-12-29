package logger

import (
	"testing"

	"go.uber.org/zap/zapcore"
)

func TestParseLevel(t *testing.T) {
	cases := map[string]zapcore.Level{
		"debug": zapcore.DebugLevel,
		"info":  zapcore.InfoLevel,
		"warn":  zapcore.WarnLevel,
		"error": zapcore.ErrorLevel,
		"INFO":  zapcore.InfoLevel,
	}
	for in, want := range cases {
		got, err := parseLevel(in)
		if err != nil {
			t.Fatalf("parseLevel(%q) 不应报错: %v", in, err)
		}
		if got != want {
			t.Errorf("parseLevel(%q) = %v, want %v", in, got, want)
		}
	}
	if _, err := parseLevel("verbose"); err == nil {
		t.Error("未知级别应报错")
	}
}

func TestNew_Stdout(t *testing.T) {
	z, err := New(Config{Level: "info", Format: "console"})
	if err != nil {
		t.Fatalf("New 失败: %v", err)
	}
	defer func() { _ = z.Sync() }()
	z.Info("hello")
}

func TestNew_UnknownFormat(t *testing.T) {
	if _, err := buildEncoder("yaml"); err == nil {
		t.Error("未知格式应报错")
	}
}

func TestNew_UnknownLevel_Error(t *testing.T) {
	if _, err := New(Config{Level: "verbose"}); err == nil {
		t.Error("未知级别应报错")
	}
}
