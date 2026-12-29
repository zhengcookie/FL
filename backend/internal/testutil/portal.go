package testutil

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func RunWithPortal(m *testing.M) int {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/featured-contents" {
			fmt.Fprint(w, `{"code":200,"data":{"items":[],"page":1}}`)
			return
		}
		if r.URL.Path != "/featured-content/lookup" {
			http.NotFound(w, r)
			return
		}
		q := r.URL.Query()
		if q.Get("keyword") == "液压" || strings.Contains(","+q.Get("ids")+",", ",1,") {
			fmt.Fprint(w, `{"code":200,"data":{"items":[{"content_id":1,"title":"液压维保资讯","hit_field":"body","snippet":"液压系统"}],"total":1}}`)
		} else {
			fmt.Fprint(w, `{"code":200,"data":{"items":[],"total":0}}`)
		}
	}))
	defer server.Close()
	if err := os.Setenv("PORTAL_API_URL", server.URL); err != nil {
		panic(err)
	}
	return m.Run()
}
