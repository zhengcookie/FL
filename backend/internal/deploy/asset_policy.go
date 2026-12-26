package deploy

import (
	"encoding/json"
	"errors"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"forklift-training/internal/codegen"
	"forklift-training/internal/filestore"
)

// extPattern 生成物里允许的扩展名形态：小写字母数字（正则交替项直接拼进去，
// 出现别的字符就拒绝生成，绝不把元字符原样塞进正则）。
var extPattern = regexp.MustCompile(`^[a-z0-9]+$`)

// classLiteral AST 里 class 字段写法 → 运行期分档值。空串 = 源码省了 class 字段，
// Go 零值即 FileTypeUnknown，与运行期同解。
var classLiteral = map[string]filestore.FileTypeClass{
	"":                filestore.FileTypeUnknown,
	"FileTypeUnknown": filestore.FileTypeUnknown,
	"FileTypeSafe":    filestore.FileTypeSafe,
	"FileTypeUnsafe":  filestore.FileTypeUnsafe,
}

// deliveryRow 类型表一行：扩展名 + 分档。
type deliveryRow struct {
	ext   string
	class filestore.FileTypeClass
}

type assetPolicy struct {
	Inline   []string
	Unsafe   []string
	Unknown  []string
	Prefixes []string
}

var AssetPolicyGen = codegen.Spec{
	Name: "gen-deploy",
	Hint: "deploy/asset-policy.json",
	Locate: func(dir string) (string, bool) {
		_, err := os.Stat(filepath.Join(dir, "deploy", "docker-compose.prod.yml"))
		return filepath.Join(dir, "deploy", "asset-policy.json"), err == nil
	},
	NotFound: NotFoundRepoRoot,
	Render:   renderAssetPolicy,
}

func renderAssetPolicy() (string, error) {
	rows, err := fileTypeTableRows()
	if err != nil {
		return "", err
	}
	policy := assetPolicy{Prefixes: slices.Clone(filestore.CDNServedPrefixes)}
	slices.Sort(policy.Prefixes)
	for _, r := range rows {
		if !extPattern.MatchString(r.ext) {
			return "", fmt.Errorf("非法扩展名 %q", r.ext)
		}
		switch r.class {
		case filestore.FileTypeSafe:
			policy.Inline = append(policy.Inline, r.ext)
		case filestore.FileTypeUnsafe:
			policy.Unsafe = append(policy.Unsafe, r.ext)
		default:
			policy.Unknown = append(policy.Unknown, r.ext)
		}
	}
	if len(policy.Inline) == 0 || len(policy.Prefixes) == 0 {
		return "", errors.New("资源策略为空")
	}
	raw, err := json.MarshalIndent(policy, "", "  ")
	return string(raw) + "\n", err
}

// fileTypeTableRows 取类型表的**全集**与分档：扩展名键从源码 AST 读，分档值以运行期
// filestore.FileTypeClassOf 为准，并与 AST 字面量逐行对账。
//
// 为什么必须去解析另一个包的源码：`fileTypeTable` 是包内私有，导出面里没有任何「列出全部
// 扩展名」的函数——而「拼不出全集」正是要防的那件事：漏一行就等于让那个扩展名静默落到
// 兜底档，看上去生成了、其实表里新增的类型没人管。
//
// 两侧对账不过 ⇒ 直接报错拒绝生成（fail closed）：解析失配时宁可红，不要产出一份缺档的规则。
func fileTypeTableRows() ([]deliveryRow, error) {
	root, err := repoRoot()
	if err != nil {
		return nil, err
	}
	src := filepath.Join(root, "backend", "internal", "filestore", "file_type_table.go")
	rows, err := parseFileTypeTable(src)
	if err != nil {
		return nil, err
	}
	slices.SortFunc(rows, func(a, b deliveryRow) int { return strings.Compare(a.ext, b.ext) })
	for _, r := range rows {
		if got := filestore.FileTypeClassOf(r.ext); got != r.class {
			return nil, fmt.Errorf("类型表解析失配: %s 在源码声明为 %v、filestore.FileTypeClassOf 返回 %v（生成器与表已不同形，请检查本文件的解析）",
				r.ext, r.class, got)
		}
	}
	return rows, nil
}

// parseFileTypeTable 解析 `var fileTypeTable = map[string]fileTypeEntry{ … }` 的字面量，
// 返回每行的扩展名与 class 字面量对应的分档。
func parseFileTypeTable(path string) ([]deliveryRow, error) {
	fset := token.NewFileSet()
	file, err := parser.ParseFile(fset, path, nil, 0)
	if err != nil {
		return nil, fmt.Errorf("解析 %s 失败: %w", path, err)
	}
	var rows []deliveryRow
	var found bool
	for _, decl := range file.Decls {
		gd, ok := decl.(*ast.GenDecl)
		if !ok || gd.Tok != token.VAR {
			continue
		}
		for _, spec := range gd.Specs {
			vs, ok := spec.(*ast.ValueSpec)
			if !ok || len(vs.Values) != 1 || len(vs.Names) != 1 || vs.Names[0].Name != "fileTypeTable" {
				continue
			}
			lit, ok := vs.Values[0].(*ast.CompositeLit)
			if !ok {
				return nil, fmt.Errorf("%s: fileTypeTable 不是复合字面量，本解析器需要跟着改", filepath.Base(path))
			}
			found = true
			for _, el := range lit.Elts {
				kv, ok := el.(*ast.KeyValueExpr)
				if !ok {
					continue
				}
				keyLit, ok := kv.Key.(*ast.BasicLit)
				if !ok || keyLit.Kind != token.STRING {
					return nil, fmt.Errorf("%s: fileTypeTable 的键不是字符串字面量", filepath.Base(path))
				}
				ext, err := strconv.Unquote(keyLit.Value)
				if err != nil {
					return nil, fmt.Errorf("%s: 扩展名 %s 解不开引号: %w", filepath.Base(path), keyLit.Value, err)
				}
				if !extPattern.MatchString(ext) {
					return nil, fmt.Errorf("扩展名 %q 不是小写字母数字（匹配器拼不出来，拒绝生成）", ext)
				}
				entry, ok := kv.Value.(*ast.CompositeLit)
				if !ok {
					return nil, fmt.Errorf("%s: %s 的行值不是 fileTypeEntry 复合字面量", filepath.Base(path), ext)
				}
				class, err := classOfEntry(entry)
				if err != nil {
					return nil, fmt.Errorf("%s: %s — %w", filepath.Base(path), ext, err)
				}
				rows = append(rows, deliveryRow{ext: ext, class: class})
			}
		}
	}
	if !found {
		return nil, fmt.Errorf("%s: 没找到 var fileTypeTable = map[…]fileTypeEntry{…}（表的声明形态变了？）", filepath.Base(path))
	}
	if len(rows) == 0 {
		return nil, fmt.Errorf("%s: fileTypeTable 为空", filepath.Base(path))
	}
	// 键唯一性：map 类型本身保证，但重复行会产成同一交替项两次。
	seen := map[string]bool{}
	for _, r := range rows {
		if seen[r.ext] {
			return nil, fmt.Errorf("%s: 扩展名 %s 在表里出现两次", filepath.Base(path), r.ext)
		}
		seen[r.ext] = true
	}
	return rows, nil
}

// classOfEntry 读一行里的 `class:` 字段；省了该字段就是 Go 零值 FileTypeUnknown。
//
// 取值形态两种都要认：表内写的是同包裸标识符（`class: FileTypeSafe`），
// 但把常量引用改成限定式（`filestore.FileTypeSafe`）不该让生成器失配 ——
// 名字对上 classLiteral 即可，两侧的差别由下面的运行期对账兜住。
func classOfEntry(entry *ast.CompositeLit) (filestore.FileTypeClass, error) {
	for _, f := range entry.Elts {
		kv, ok := f.(*ast.KeyValueExpr)
		if !ok {
			continue
		}
		id, ok := kv.Key.(*ast.Ident)
		if !ok || id.Name != "class" {
			continue
		}
		name := ""
		switch v := kv.Value.(type) {
		case *ast.Ident:
			name = v.Name
		case *ast.SelectorExpr:
			name = v.Sel.Name
		default:
			return filestore.FileTypeUnknown, errors.New("class 字段不是标识符形态（FileTypeSafe / FileTypeUnsafe / FileTypeUnknown）")
		}
		cls, ok := classLiteral[name]
		if !ok {
			return filestore.FileTypeUnknown, fmt.Errorf("class 字段 %s 不在已知三档里", name)
		}
		return cls, nil
	}
	return filestore.FileTypeUnknown, nil
}

// repoRoot 从当前目录逐级向上找仓库根（判据同 EnvDefaultsGen：deploy/docker-compose.prod.yml）。
func repoRoot() (string, error) {
	dir, err := os.Getwd()
	if err != nil {
		return "", err
	}
	for {
		if st, err := os.Stat(filepath.Join(dir, "deploy", "docker-compose.prod.yml")); err == nil && !st.IsDir() {
			return dir, nil
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return "", errors.New(NotFoundRepoRoot)
		}
		dir = parent
	}
}
