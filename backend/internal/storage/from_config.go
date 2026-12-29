package storage

import (
	"context"
	"time"

	"forklift-training/internal/config"
)

// NewStorageFromConfig 按配置装配存储实例：driver=r2 走对象存储，其余走本地磁盘。
func NewStorageFromConfig(cfg *config.Config) (Storage, error) {
	if cfg.Storage.Driver == "r2" {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		return NewR2Storage(ctx,
			cfg.Storage.R2Endpoint,
			cfg.Storage.R2AccountID,
			cfg.Storage.R2AccessKeyID,
			cfg.Storage.R2SecretAccessKey,
			cfg.Storage.R2Bucket,
			cfg.Storage.R2PublicDomain,
		)
	}
	// 默认本地磁盘
	return NewLocalStorage(cfg.UploadFolder), nil
}
