package aiassistant

import (
	"context"

	"github.com/gin-gonic/gin"

	"forklift-training/pkg/httpx"
)

// ListAgentModelAvailability 智能体模型服务配置状态（公开）
// @Summary 智能体模型服务配置状态（公开）
// @Description 按智能体大厅顺序返回模型服务是否已配置；只含布尔状态，不探测上游、不返回模型名称或凭证
// @Tags 学员端-AI助手
// @Produce json
// @Success 200 {object} response.R{data=[]aiassistant.AgentModelAvailability} "success"
// @Router /ai-assistant/agents/availability [get]
func (h *handler) ListAgentModelAvailability(c *gin.Context, catalog *DiagnosisCatalogService) {
	diagnosisConfigured := catalog.Configured()
	httpx.Endpoint[struct{}, []AgentModelAvailability]{
		Invoke: func(ctx context.Context, _ *struct{}) (*[]AgentModelAvailability, error) {
			items, err := h.svc.ListAgentModelAvailability(ctx, diagnosisConfigured)
			if err != nil {
				return nil, err
			}
			return &items, nil
		},
	}.Handle(c)
}
