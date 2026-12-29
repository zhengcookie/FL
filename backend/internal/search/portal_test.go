package search

import (
	"forklift-training/internal/model"
	"forklift-training/internal/testutil"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
)

func TestMain(m *testing.M) { os.Exit(testutil.RunWithPortal(m)) }

func TestSearchPortalFailure(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(503) }))
	defer server.Close()
	t.Setenv("PORTAL_API_URL", server.URL)
	db := testutil.NewMemoryDB(t)
	svc := NewService(db, nil)
	got, err := svc.Search("液压", "", 1, 20, nil)
	if err != nil || got.(*SearchAllDTO).Contents.Items == nil {
		t.Fatalf("aggregate: %+v %v", got, err)
	}
	var n int64
	if err := db.Model(&model.SearchFact{}).Count(&n).Error; err != nil || n != 0 {
		t.Fatalf("partial search recorded: %d %v", n, err)
	}
	if _, err := svc.Search("液压", SearchTypeContent, 1, 20, nil); err == nil {
		t.Fatal("expected portal error")
	}
}
