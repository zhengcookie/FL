package aiassistant

import (
	"context"
	"errors"
)

// AgentModelAvailability 智能体入口所需的模型服务配置状态。
type AgentModelAvailability struct {
	Key             string `json:"key"`
	ModelConfigured bool   `json:"model_configured"`
}

// ListAgentModelAvailability 按 agents 注册表顺序返回每个智能体的模型服务是否已配置。
// diagnosisConfigured 由调用方从诊断服务静态配置投影，不做网络探测。
// 暂无判定规则的智能体不返回，避免被前端误报为未配置。
func (s *Service) ListAgentModelAvailability(ctx context.Context, diagnosisConfigured bool) ([]AgentModelAvailability, error) {
	out := make([]AgentModelAvailability, 0, len(agents))
	for _, agent := range agents {
		configured, known, err := s.agentModelConfigured(ctx, agent.Key, diagnosisConfigured)
		if err != nil {
			return nil, err
		}
		if !known {
			continue
		}
		out = append(out, AgentModelAvailability{Key: agent.Key, ModelConfigured: configured})
	}
	return out, nil
}

func (s *Service) agentModelConfigured(ctx context.Context, key string, diagnosisConfigured bool) (configured, known bool, err error) {
	switch key {
	case "general":
		normal, expert, err := s.aiConfigSvc.ResolveAssistantPair(ctx)
		if err != nil {
			return false, false, err
		}
		return normal != nil || expert != nil, true, nil
	case "valuation":
		_, err := s.aiConfigSvc.ResolveFeatureSettings(ctx, FeatureValuationDraftSuggest)
		if err == nil {
			return true, true, nil
		}
		if errors.Is(err, ErrFeatureModelUnbound) {
			return false, true, nil
		}
		return false, false, err
	case "diagnosis":
		return diagnosisConfigured, true, nil
	default:
		return false, false, nil
	}
}
