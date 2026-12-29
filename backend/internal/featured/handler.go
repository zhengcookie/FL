package featured

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"

	"forklift-training/pkg/httpx"
	"forklift-training/pkg/response"
)

type handler struct{ svc *Service }

func RegisterRoutes(rg *gin.RouterGroup, svc *Service) {
	h := handler{svc}
	rg.GET("/featured-contents", h.GetPublicList)
	rg.GET("/featured-content/:id", h.GetPublicDetail)
	rg.POST("/featured-content/:id/view", h.IncrementViewCount)
}

// GetPublicList 精选内容列表
// @Summary 精选内容列表（公开）
// @Description 仅已发布内容，支持按语言、分类与排序（latest 按时间/hot 按浏览量）过滤；默认 language=zh，英文内容使用 language=en，俄文内容使用 language=ru
// @Tags 学员端-精选内容
// @Accept json
// @Produce json
// @Param page query int false "页码" default(1)
// @Param page_size query int false "每页条数" default(10)
// @Param category query string false "分类 company|industry|product|news|exam|notice|english（省略=该语言全部分类）"
// @Param language query string false "语言 zh|en|ru（默认 zh）"
// @Param sort query string false "排序 latest|hot" default(latest)
// @Success 200 {object} response.R{data=featured.FeaturedContentPageResult} "success"
// @Router /featured-contents [get]
func (h *handler) GetPublicList(c *gin.Context) {
	httpx.Endpoint[featuredListReq, FeaturedContentPageResult]{
		Parse: func(c *gin.Context) (*featuredListReq, error) {
			return &featuredListReq{
				Page:     httpx.QueryIntDefault(c, "page", 1),
				PageSize: httpx.QueryIntDefault(c, "page_size", 10),
				Category: c.Query("category"),
				Language: c.Query("language"),
				Sort:     c.Query("sort"),
			}, nil
		},
		Invoke: func(ctx context.Context, req *featuredListReq) (*FeaturedContentPageResult, error) {
			result, err := h.svc.GetPublicList(ctx, req)
			if err != nil {
				return nil, err
			}
			return &result, nil
		},
	}.WithSuccess(httpx.OkMsg("success"), http.StatusInternalServerError).
		WithSentinel(ErrFeaturedLanguageInvalid, http.StatusBadRequest).Handle(c)
}

// GetPublicDetail 精选内容详情
// @Summary 精选内容详情（公开）
// @Description 含相关资讯与上下篇；no_view=1 时不计 view_count
// @Tags 学员端-精选内容
// @Accept json
// @Produce json
// @Param id path int true "内容ID"
// @Param no_view query string false "1 不计数"
// @Success 200 {object} response.R{data=featured.FeaturedContentDetailDTO} "success"
// @Failure 404 {object} response.R "不存在"
// @Router /featured-content/{id} [get]
func (h *handler) GetPublicDetail(c *gin.Context) {
	httpx.Endpoint[featuredDetailReq, FeaturedContentDetailDTO]{
		Parse: func(c *gin.Context) (*featuredDetailReq, error) {
			id, err := httpx.PathInt(c, "id", "内容ID无效")
			if err != nil {
				return nil, err
			}
			return &featuredDetailReq{ID: id, CountView: c.Query("no_view") != "1"}, nil
		},
		Invoke: func(ctx context.Context, req *featuredDetailReq) (*FeaturedContentDetailDTO, error) {
			return h.svc.GetPublicDetail(ctx, req.ID, req.CountView)
		},
	}.WithSuccess(httpx.OkMsg("success"), http.StatusInternalServerError).
		WithSentinel(ErrFeaturedContentNotFound, http.StatusNotFound).Handle(c)
}

// IncrementViewCount 精选阅读量
// @Summary 增加精选阅读量
// @Description 客户端 hydration 后计数
// @Tags 学员端-精选内容
// @Accept json
// @Produce json
// @Param id path int true "内容ID"
// @Success 200 {object} response.R "success"
// @Failure 404 {object} response.R "不存在"
// @Router /featured-content/{id}/view [post]
func (h *handler) IncrementViewCount(c *gin.Context) {
	httpx.Endpoint[int, viewCountResp]{
		Parse: httpx.ParseParam(httpx.PathInt, "id", "内容ID无效"),
		Invoke: func(ctx context.Context, req *int) (*viewCountResp, error) {
			count, err := h.svc.IncrementViewCount(ctx, *req)
			if err != nil {
				return nil, err
			}
			return &viewCountResp{ID: *req, Count: count}, nil
		},
		ErrStatus: &httpx.ErrStatusTable{Entries: []httpx.ErrStatusEntry{
			{Sentinel: ErrFeaturedContentNotFound, Status: http.StatusNotFound},
			{Sentinel: nil, Status: http.StatusInternalServerError},
		}},
		Render: func(c *gin.Context, _ *int, resp *viewCountResp) {
			response.Success(c, gin.H{"content_id": resp.ID, "view_count": resp.Count})
		},
	}.Handle(c)
}

// featuredListReq 公开内容精选列表查询参数。
type featuredListReq struct {
	Page     int
	PageSize int
	Category string
	Language string
	Sort     string
}

type featuredDetailReq struct {
	ID        int
	CountView bool
}
type viewCountResp struct {
	ID    int `json:"content_id"`
	Count int `json:"view_count"`
}
