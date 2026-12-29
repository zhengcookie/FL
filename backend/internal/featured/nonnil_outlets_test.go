package featured

import (
	"fmt"
	"forklift-training/internal/testutil"
	"net/http"
	"net/http/httptest"
	"testing"
)

func reader(t *testing.T) *Service {
	t.Helper()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Method + " " + r.URL.RequestURI() {
		case "GET /featured-contents?category=exam&language=zh&page=2&page_size=10&sort=hot":
			fmt.Fprint(w, `{"code":200,"data":{"items":[]}}`)
		case "GET /featured-content/7?no_view=1":
			fmt.Fprint(w, `{"code":200,"data":{"content_id":7,"docx_blocks":{"version":1,"blocks":[]},"related":[]}}`)
		case "POST /featured-content/7/view":
			fmt.Fprint(w, `{"code":200,"data":{"content_id":7,"view_count":11}}`)
		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(server.Close)
	return &Service{server.URL}
}
func detail(t *testing.T) *FeaturedContentDetailDTO {
	d, err := reader(t).GetPublicDetail(t.Context(), 7, false)
	if err != nil || d.ContentID != 7 || d.DocxBlocks == nil {
		t.Fatalf("detail: %+v %v", d, err)
	}
	return d
}

var nonnilOutletsFeatured = map[string]func(t *testing.T) any{
	"featured.DocxBlocks.blocks":                func(t *testing.T) any { return detail(t).DocxBlocks },
	"featured.FeaturedContentDetailDTO.related": func(t *testing.T) any { return detail(t) },
	"featured.FeaturedContentPageResult.items": func(t *testing.T) any {
		p, err := reader(t).GetPublicList(t.Context(), &featuredListReq{Page: 2, PageSize: 10, Category: "exam", Language: "zh", Sort: "hot"})
		if err != nil {
			t.Fatal(err)
		}
		return p
	},
}

func TestPortalReader(t *testing.T) {
	testutil.AssertNonNilOutlets(t, []map[string]func(t *testing.T) any{nonnilOutletsFeatured})
	svc := reader(t)
	if n, err := svc.IncrementViewCount(t.Context(), 7); err != nil || n != 11 {
		t.Fatalf("views: %d %v", n, err)
	}
	if _, err := svc.GetPublicDetail(t.Context(), 8, true); err != ErrFeaturedContentNotFound {
		t.Fatalf("missing: %v", err)
	}
}
