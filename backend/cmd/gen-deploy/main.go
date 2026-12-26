// Command gen-deploy 生成部署默认值和对象存储资源策略。
package main

import (
	"flag"
	"fmt"
	"os"

	"forklift-training/internal/codegen"
	"forklift-training/internal/deploy"
)

// target 一个产物：命令行名字 + 生成器声明。
type target struct {
	name string
	spec codegen.Spec
}

// targets 本命令负责的全部产物（顺序即执行顺序）。
var targets = []target{
	{"env", deploy.EnvDefaultsGen},
	{"assets", deploy.AssetPolicyGen},
}

// generate 落盘一个产物（测试注入假的 generate 以断言「选了谁、选了几个」）。
func generate(spec codegen.Spec, explicitOut string) error { return codegen.Run(spec, explicitOut) }

func main() {
	if err := run(os.Args[1:], generate); err != nil {
		codegen.Fatal("gen-deploy", err)
	}
}

// run 解析命令行并执行选中的产物生成。
func run(args []string, gen func(codegen.Spec, string) error) error {
	fs := flag.NewFlagSet("gen-deploy", flag.ContinueOnError)
	out := fs.String("out", "", fmt.Sprintf("只生成 env.defaults 到指定路径（默认从当前目录向上定位 %s）", deploy.EnvDefaultsGen.Hint))
	only := fs.String("only", "", "只生成指定产物（env | assets），默认全部")
	if err := fs.Parse(args); err != nil {
		return err
	}

	if *out != "" {
		if *only != "" {
			return fmt.Errorf("-out 与 -only 互斥：-out 已经只生成 env.defaults")
		}
		return gen(deploy.EnvDefaultsGen, *out)
	}

	// 先验名字再执行：写错 -only 取值时绝不出现「什么都没生成、退出码 0」的静默通过。
	if *only != "" {
		t, ok := findTarget(*only)
		if !ok {
			return fmt.Errorf("-only 取值 %q 不是产物名（env | assets）", *only)
		}
		return gen(t.spec, "")
	}

	for _, t := range targets {
		if err := gen(t.spec, ""); err != nil {
			return err
		}
	}
	return nil
}

// findTarget 按名字取产物声明。
func findTarget(name string) (target, bool) {
	for _, t := range targets {
		if t.name == name {
			return t, true
		}
	}
	return target{}, false
}
