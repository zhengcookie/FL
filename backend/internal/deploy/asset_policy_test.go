package deploy

import (
	"encoding/json"
	"slices"
	"testing"

	"forklift-training/internal/codegen"
	"forklift-training/internal/filestore"
)

func TestAssetPolicy(t *testing.T) {
	codegen.AssertInSync(t, AssetPolicyGen)
	raw, err := renderAssetPolicy()
	if err != nil {
		t.Fatal(err)
	}
	var got assetPolicy
	if err := json.Unmarshal([]byte(raw), &got); err != nil {
		t.Fatal(err)
	}
	rows, err := fileTypeTableRows()
	if err != nil {
		t.Fatal(err)
	}
	if len(rows) != len(got.Unsafe)+len(got.Unknown)+len(got.Inline) {
		t.Fatal("扩展名数量不匹配")
	}
	groups := map[filestore.FileTypeClass][]string{
		filestore.FileTypeSafe: got.Inline, filestore.FileTypeUnsafe: got.Unsafe, filestore.FileTypeUnknown: got.Unknown,
	}
	for _, r := range rows {
		if !slices.Contains(groups[r.class], r.ext) {
			t.Errorf("扩展名分档错误 %s", r.ext)
		}
	}
	if !slices.Equal(got.Prefixes, slices.Sorted(slices.Values(filestore.CDNServedPrefixes))) {
		t.Fatal("附件路径清单不匹配")
	}
}
