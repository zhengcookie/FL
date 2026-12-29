package featured

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

var (
	ErrFeaturedContentNotFound = errors.New("内容不存在")
	ErrFeaturedLanguageInvalid = errors.New("语言无效")
	errUnavailable             = errors.New("门户内容服务不可用")
)

type Service struct{ base string }

func NewService() *Service {
	base := strings.TrimRight(os.Getenv("PORTAL_API_URL"), "/")
	if base == "" {
		base = "https://api.gdyidao.cn/api"
	}
	return &Service{base}
}

var client = &http.Client{Timeout: 5 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

func request[T any](ctx context.Context, s *Service, method, path string, q url.Values) (*T, error) {
	req, err := http.NewRequestWithContext(ctx, method, s.base+path, nil)
	if err != nil {
		return nil, errUnavailable
	}
	req.URL.RawQuery = q.Encode()
	res, err := client.Do(req)
	if err != nil {
		return nil, errUnavailable
	}
	defer res.Body.Close()
	if res.StatusCode == 404 && path != "/featured-content/lookup" {
		return nil, ErrFeaturedContentNotFound
	}
	if res.StatusCode == 400 && path == "/featured-contents" {
		return nil, ErrFeaturedLanguageInvalid
	}
	var envelope struct {
		Code int
		Data *T
	}
	if res.StatusCode != 200 || json.NewDecoder(res.Body).Decode(&envelope) != nil || envelope.Code != 200 || envelope.Data == nil {
		return nil, errUnavailable
	}
	return envelope.Data, nil
}

func (s *Service) GetPublicList(ctx context.Context, r *featuredListReq) (FeaturedContentPageResult, error) {
	p, err := request[FeaturedContentPageResult](ctx, s, "GET", "/featured-contents", url.Values{"page": {strconv.Itoa(r.Page)}, "page_size": {strconv.Itoa(r.PageSize)}, "language": {r.Language}, "category": {r.Category}, "sort": {r.Sort}})
	if err != nil {
		return FeaturedContentPageResult{}, err
	}
	if p.Items == nil {
		p.Items = []FeaturedContentDTO{}
	}
	return *p, nil
}

func (s *Service) GetPublicDetail(ctx context.Context, id int, count bool) (*FeaturedContentDetailDTO, error) {
	q := url.Values{}
	if !count {
		q.Set("no_view", "1")
	}
	d, err := request[FeaturedContentDetailDTO](ctx, s, "GET", "/featured-content/"+strconv.Itoa(id), q)
	if err != nil {
		return nil, err
	}
	if d.Related == nil {
		d.Related = []FeaturedContentDTO{}
	}
	return d, nil
}

func (s *Service) IncrementViewCount(ctx context.Context, id int) (int, error) {
	d, err := request[viewCountResp](ctx, s, "POST", "/featured-content/"+strconv.Itoa(id)+"/view", nil)
	if err != nil {
		return 0, err
	}
	return d.Count, nil
}

type Item struct {
	ID                      int    `json:"content_id"`
	Cover                   string `json:"cover_image"`
	Title, Summary, Snippet string
	HitField                string `json:"hit_field"`
}
type Results struct {
	Items []Item
	Total int64
}

func (s *Service) Search(ctx context.Context, keyword string, page, size int) (*Results, error) {
	return request[Results](ctx, s, "GET", "/featured-content/lookup", url.Values{"keyword": {keyword}, "page": {strconv.Itoa(page)}, "page_size": {strconv.Itoa(size)}})
}

func (s *Service) ByIDs(ctx context.Context, ids []int) ([]Item, error) {
	if len(ids) == 0 {
		return nil, nil
	}
	ctx, cancel := context.WithTimeout(ctx, client.Timeout)
	defer cancel()
	var items []Item
	for len(ids) > 0 {
		n := min(100, len(ids))
		batch := make([]string, n)
		for i, id := range ids[:n] {
			batch[i] = strconv.Itoa(id)
		}
		p, err := request[Results](ctx, s, "GET", "/featured-content/lookup", url.Values{"ids": {strings.Join(batch, ",")}})
		if err != nil {
			return nil, err
		}
		items = append(items, p.Items...)
		ids = ids[n:]
	}
	return items, nil
}
