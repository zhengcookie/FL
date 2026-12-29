package aiassistant

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"forklift-training/internal/model"
	"forklift-training/internal/security"
	"forklift-training/internal/testutil"
)

func availabilityByKey(t *testing.T, svc *Service, diagnosisConfigured bool) map[string]bool {
	t.Helper()
	items, err := svc.ListAgentModelAvailability(context.Background(), diagnosisConfigured)
	if err != nil {
		t.Fatalf("ListAgentModelAvailability 失败: %v", err)
	}
	if items == nil {
		t.Fatal("可用性列表应始终为非 nil 切片")
	}
	if len(items) != len(agents) {
		t.Fatalf("可用性条目数 = %d, want %d", len(items), len(agents))
	}
	out := make(map[string]bool, len(items))
	for i, item := range items {
		if item.Key != agents[i].Key {
			t.Fatalf("第 %d 项 key = %q, want %q（应沿用大厅顺序）", i, item.Key, agents[i].Key)
		}
		out[item.Key] = item.ModelConfigured
	}
	return out
}

func seedAvailabilityConfig(t *testing.T, ctx context.Context, cfgSvc *ConfigService, db *gorm.DB, name string) int {
	t.Helper()
	if err := cfgSvc.CreateConfig(ctx, name, "sk-secret-"+name, "https://models.internal.example/v1", "model-"+name, "", ReasoningDefault, nil); err != nil {
		t.Fatalf("CreateConfig 失败: %v", err)
	}
	var cfg model.AIConfig
	if err := db.Where("name = ?", name).First(&cfg).Error; err != nil {
		t.Fatalf("读取新建配置失败: %v", err)
	}
	return cfg.ID
}

func TestAgentModelAvailabilityGeneralBindings(t *testing.T) {
	ctx := context.Background()

	t.Run("无绑定", func(t *testing.T) {
		_, svc, _, _ := newAIStack(t)
		if got := availabilityByKey(t, svc, false); got["general"] {
			t.Fatal("普通/专家与遗留绑定都为空时 general 应为未配置")
		}
	})

	for _, featureKey := range []string{FeatureAIAssistantNormal, FeatureAIAssistantExpert, FeatureAIAssistant} {
		t.Run("仅绑定 "+featureKey, func(t *testing.T) {
			cfgSvc, svc, _, db := newAIStack(t)
			id := seedAvailabilityConfig(t, ctx, cfgSvc, db, "bind-"+featureKey)
			if err := cfgSvc.SetBinding(ctx, featureKey, id); err != nil {
				t.Fatalf("SetBinding(%s) 失败: %v", featureKey, err)
			}
			if got := availabilityByKey(t, svc, false); !got["general"] {
				t.Fatalf("仅绑定 %s 时 general 应为已配置", featureKey)
			}
		})
	}
}

func TestAgentModelAvailabilityValuationBinding(t *testing.T) {
	ctx := context.Background()
	cfgSvc, svc, _, db := newAIStack(t)

	if got := availabilityByKey(t, svc, false); got["valuation"] {
		t.Fatal("未绑定 valuation_draft_suggest 时 valuation 应为未配置")
	}

	id := seedAvailabilityConfig(t, ctx, cfgSvc, db, "valuation")
	if err := cfgSvc.SetBinding(ctx, FeatureValuationDraftSuggest, id); err != nil {
		t.Fatalf("SetBinding(valuation) 失败: %v", err)
	}
	if got := availabilityByKey(t, svc, false); !got["valuation"] {
		t.Fatal("绑定启用配置后 valuation 应为已配置")
	}

	if err := db.Model(&model.AIConfig{}).Where("id = ?", id).Update("is_active", false).Error; err != nil {
		t.Fatalf("停用配置失败: %v", err)
	}
	cfgSvc.invalidateBindings(ctx)
	if got := availabilityByKey(t, svc, false); got["valuation"] {
		t.Fatal("绑定指向停用配置时 valuation 应为未配置")
	}
}

func TestAgentModelAvailabilityDiagnosisConfigured(t *testing.T) {
	tests := []struct {
		name   string
		base   string
		key    string
		wantOK bool
	}{
		{"两字段皆空", "", "", false},
		{"仅 Base URL", "https://diagnosis.internal.example", "", false},
		{"仅 API Key", "", "diag-key", false},
		{"齐全", "https://diagnosis.internal.example", "diag-key", true},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			catalog := NewDiagnosisCatalogService(tc.base, tc.key, nil)
			if got := catalog.Configured(); got != tc.wantOK {
				t.Fatalf("Configured() = %v, want %v", got, tc.wantOK)
			}
		})
	}
	var nilCatalog *DiagnosisCatalogService
	if nilCatalog.Configured() {
		t.Fatal("nil 诊断服务应按未配置处理")
	}
}

func TestAgentModelAvailabilityPropagatesResolutionError(t *testing.T) {
	_, svc, _, db := newAIStack(t)
	if err := db.Migrator().DropTable(&model.AIFeatureBinding{}); err != nil {
		t.Fatalf("删除绑定表失败: %v", err)
	}
	items, err := svc.ListAgentModelAvailability(context.Background(), false)
	if err == nil {
		t.Fatalf("解析查询失败应返回错误，不能降级成未配置: %+v", items)
	}
	if items != nil {
		t.Fatalf("失败时不应返回半截可用性列表: %+v", items)
	}
}

func TestAgentModelAvailabilityHTTP(t *testing.T) {
	testutil.SetTestGinMode()
	ctx := context.Background()
	cfgSvc, svc, _, db := newAIStack(t)
	id := seedAvailabilityConfig(t, ctx, cfgSvc, db, "http")
	if err := cfgSvc.SetBinding(ctx, FeatureValuationDraftSuggest, id); err != nil {
		t.Fatalf("SetBinding(valuation) 失败: %v", err)
	}
	catalog := NewDiagnosisCatalogService("https://diagnosis.internal.example", "diag-secret-key", nil)
	r := gin.New()
	session := security.NewSession("test-agent-availability", time.Hour, security.CookieConfig{})
	RegisterRoutes(r.Group("/api"), session, svc, nil, catalog)

	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/ai-assistant/agents/availability", nil))
	if w.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200, body=%s", w.Code, w.Body.String())
	}
	var env struct {
		Code int                      `json:"code"`
		Data []AgentModelAvailability `json:"data"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &env); err != nil {
		t.Fatalf("解析响应失败: %v", err)
	}
	if env.Code != http.StatusOK || len(env.Data) != len(agents) {
		t.Fatalf("信封异常: %+v", env)
	}
	want := []AgentModelAvailability{
		{Key: "valuation", ModelConfigured: true},
		{Key: "general", ModelConfigured: false},
		{Key: "diagnosis", ModelConfigured: true},
	}
	for i := range want {
		if env.Data[i] != want[i] {
			t.Fatalf("第 %d 项 = %+v, want %+v", i, env.Data[i], want[i])
		}
	}
	body := w.Body.String()
	for _, secret := range []string{"sk-secret-http", "models.internal.example", "diagnosis.internal.example", "diag-secret-key"} {
		if strings.Contains(body, secret) {
			t.Fatalf("公开响应不应泄漏配置详情 %q: %s", secret, body)
		}
	}
}
