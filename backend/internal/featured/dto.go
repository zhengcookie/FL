// Package featured 内容精选 typed surface。
// **响应** DTO 的 JSON 字段声明按 key 字母序排列，与旧 map 字典序列化的字节序保持一致（ADR-0009）；
// 入参结构体不在此列（它们按表单顺序写，重排只会制造无关 diff）。
package featured

import (
	"bytes"
	"encoding/json"
)

// FeaturedContentDTO 精选内容列表项（不含正文）。
type FeaturedContentDTO struct {
	Category      string  `json:"category"`
	CategoryLabel string  `json:"category_label"`
	ContentID     int     `json:"content_id"`
	CoverImage    string  `json:"cover_image"`
	CreatedAt     string  `json:"created_at"`
	Language      string  `json:"language"`
	PublishedAt   *string `json:"published_at" extensions:"x-nullable"`
	SortOrder     int     `json:"sort_order"`
	Source        string  `json:"source"`
	Status        int16   `json:"status"`
	Summary       string  `json:"summary"`
	Title         string  `json:"title"`
	UpdatedAt     string  `json:"updated_at"`
	ViewCount     int     `json:"view_count"`
}

// DocxBlockArray 正文块数组的原始 JSON。
//
// 包一层只为一件事：swag 解析不了 json.RawMessage，而 swaggertype 需要字段上有具体类型
// （同 backend/internal/resume/service.go 的 JSONArray 手法）。解析保持「原样透传」——
// 契约要求消费端跳过不认识的块类型，服务端就不该按已知形状重排它。
type DocxBlockArray []byte

// MarshalJSON 原样输出块数组；空值输出 null（与「没有正文块」同义）。
func (a DocxBlockArray) MarshalJSON() ([]byte, error) {
	if len(a) == 0 {
		return []byte("null"), nil
	}
	var buf bytes.Buffer
	if err := json.Compact(&buf, a); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

// UnmarshalJSON 保存原始字节，不做结构解析。
func (a *DocxBlockArray) UnmarshalJSON(data []byte) error {
	if a == nil {
		return nil
	}
	*a = append((*a)[:0], data...)
	return nil
}

// DocxBlocks 转换产物正文块（契约见 docs/design/2975-docx正文块契约.md）。
type DocxBlocks struct {
	Version int            `json:"version"`
	Blocks  DocxBlockArray `json:"blocks" swaggertype:"array,object" nullability:"nonnil"`
}

// FeaturedContentDetailDTO 公开详情（列表项 + 正文 + 相关资讯 + 上/下一篇）。
// content_type / docx_url（2026-11）：docx 文章的正文不在 content 里，读者端凭这两个键
// 换成「下载原始 .docx 并用 docx-preview 渲染」。
type FeaturedContentDetailDTO struct {
	Category          string               `json:"category"`
	CategoryLabel     string               `json:"category_label"`
	Content           string               `json:"content"`
	ContentID         int                  `json:"content_id"`
	ContentType       string               `json:"content_type"`
	CoverImage        string               `json:"cover_image"`
	CreatedAt         string               `json:"created_at"`
	Language          string               `json:"language"`
	DocxBlocks        *DocxBlocks          `json:"docx_blocks" extensions:"x-nullable"`
	DocxConvertStatus string               `json:"docx_convert_status"`
	DocxURL           string               `json:"docx_url"`
	Next              *FeaturedNavDTO      `json:"next"`
	Prev              *FeaturedNavDTO      `json:"prev"`
	PublishedAt       *string              `json:"published_at" extensions:"x-nullable"`
	Related           []FeaturedContentDTO `json:"related" nullability:"nonnil"`
	SortOrder         int                  `json:"sort_order"`
	Source            string               `json:"source"`
	Status            int16                `json:"status"`
	Summary           string               `json:"summary"`
	Title             string               `json:"title"`
	UpdatedAt         string               `json:"updated_at"`
	ViewCount         int                  `json:"view_count"`
}

// FeaturedNavDTO 上/下一篇导航。
type FeaturedNavDTO struct {
	Category      string  `json:"category"`
	CategoryLabel string  `json:"category_label"`
	ContentID     int     `json:"content_id"`
	Language      string  `json:"language"`
	PublishedAt   *string `json:"published_at"`
	Title         string  `json:"title"`
}

// FeaturedContentPageResult 内容精选分页结果。
type FeaturedContentPageResult struct {
	Items []FeaturedContentDTO `json:"items" nullability:"nonnil"`
	Page  int                  `json:"page"`
	Pages int                  `json:"pages"`
	Total int64                `json:"total"`
}
