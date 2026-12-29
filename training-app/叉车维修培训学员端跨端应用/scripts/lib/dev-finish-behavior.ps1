<#
.SYNOPSIS
    跑③门行为腿：**逐套件**驱动 jest，带套件级 stall 看门狗、腿级总超时与断点续跑（#1994）。

.DESCRIPTION
    为什么按套件起进程（而不是一条 `npm run test:behavior` 跑到底）：「卡住的套件终止后继续下一套件」
    与「从第 i 个套件继续」这两件事，在**单个** jest 进程内都做不到 —— jest 没有「杀掉一个套件、
    接着跑下一个」的接口。逐套件起进程后：
      · 每个套件自己一个进程树 ⇒ 卡住时只 kill 这一棵树，下一套件照常起；
      · 套件序 = `jest --listTests` 的顺序（与 `-i` 串行执行序同源）⇒ 第 i 个套件是稳定起点；
      · 每个进程直接运行 package.json 的 **test:behavior** 所指向的本地 Jest 入口，原样展开那条
        命令的参数，再追加 `--runTestsByPath`；保留 -i 串行、独立进程树、看门狗和断点续跑。

    看门狗口径（一行一个事实，写进日志原文）：
      · 套件级 stall：某套件自**上次输出**（reporter 的 JEST_SUITE 心跳行 / 任何 stdout/stderr）
        起超过 `-StallSeconds` ⇒ kill 该套件进程树，记 `JEST_SUITE i=k/N status=STALL secs=…`，
        继续下一套件；已完成的套件读数照常累加。
      · 腿级总超时：从第一个套件起超过 `-TotalTimeoutSeconds` ⇒ 停止整腿，记 `stalled=<suite>`
        （reason=leg-timeout），退出码非零 —— **不给「卡住算绿」**。
      · 断点续跑：`-ResumeFrom k` ⇒ 跳过 1..k-1，只跑 k..N；输出里写 `JEST_SUITE_RESUME` 行，
        机检行写 `resumedFrom=k`，拼接读数如实标注（没跑的前缀不装成跑过）。
      · 子集：`-OnlySuites <相对路径…>` ⇒ 只跑 `--listTests` 里真有的那些（#2034，ADR-0046 步骤 3）；
        交给我的名字里有任何一个不在清单里 ⇒ 非绿收口并逐个点名 `JEST_SUITE_SUBSET_MISSING`。
        套件清单的真源不变（还是 `--listTests`），这里只做「从它里面挑」。

    汇总行：逐套件跑完时 jest 只会给「这一套」的 `Test Suites:/Tests:/Time:`；本函数把**本次腿内**
    的套件数/用例数累加，并在输出末尾拼一份与 jest 同形的汇总行（`Write-UnitGateArtifacts` 取最后
    一条 ⇒ 机检行语义与拆分前一致）。某个套件被 kill、拿不到它的 `Tests:` 时，**不补 0**：
    不拼 `Tests:` 行 ⇒ 机检行 `tests=?` + `missing=tests`（与既有 `missing=` 同一口径）。

    纯函数边界：只读套件清单、只写临时输出文件；不改判据、不重试、不吞失败。返回对象的 ExitCode
    是**本腿**的结论（任一失败/STALL/超时 ⇒ 非零）。
.#>
function Invoke-BehaviorLeg {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory = $true)][string]$ProjectDir,
        [Parameter(Mandatory = $true)][string]$Runner,
        [int]$StallSeconds = 900,
        [int]$TotalTimeoutSeconds = 5400,
        [int]$ResumeFrom = 0,
        # ---- #2034：只跑交给我的那批套件（ADR-0046 步骤 3 的「受影响子集」）----
        # 空数组 = 不筛（既有调用点逐字节不变）。传了就必须**全部**在 `--listTests` 里出现：
        # 缺一个即 fail-closed —— 静默跳过会让「少跑了」长得像绿，而 0 套件在本仓正是假绿的经典形态。
        [string[]]$OnlySuites = @(),
        [int]$PollMilliseconds = 200
    )
    $utf8 = [System.Text.Encoding]::UTF8
    # #2139：增量解码函数住在采集层库里（该文件零副作用，只有函数定义）。纯字节方案 ⇒ 无需跨块状态。
    # 幂等加载（#2175）：本函数只用 Read-Utf8Chunk，而它运行时才调 Get-Utf8CompletePrefixLength（库 :138）
    # ⇒ 到位判据取这两个符号；只查一个会把「半加载」读成「已加载」。未到位才走原有的 $PSScriptRoot 加载
    # （真跑按文件执行 ⇒ 必有值 ⇒ 含「每次调用各自加载」的旧语义在内，生产行为一字不变）；已在当前会话
    # （守护 harness 在脚本作用域预 dot-source 真库）就跳过 —— 被 AST 抽取外置执行时函数体内 $PSScriptRoot
    # 是空串，Join-Path -Path '' 抛的匿名绑定错误会拖死整条 harness（#2139 把加载放进了函数体）。
    $captureMissing = @('Get-Utf8CompletePrefixLength', 'Read-Utf8Chunk') | Where-Object { -not (Get-Command $_ -ErrorAction SilentlyContinue) }
    if (@($captureMissing).Count -gt 0) {
        if (-not $PSScriptRoot) { throw ('Invoke-BehaviorLeg：采集层库未加载（缺 ' + (@($captureMissing) -join ' / ') + '）且 $PSScriptRoot 为空 ⇒ 调用方须先 dot-source lib/process-capture.ps1') }
        . (Join-Path $PSScriptRoot 'process-capture.ps1')
    }
    $legStarted = Get-Date
    $sb = [System.Text.StringBuilder]::new()
    $append = { param([string]$Text) if ($null -ne $Text -and $Text.Length -gt 0) { [void]$sb.Append($Text) } }

    # ---- 套件清单：同一个 Jest，`--listTests` 由 jest 兑现（不做第二份 testMatch 计算）----
    $listPsi = [System.Diagnostics.ProcessStartInfo]::new()
    $listPsi.FileName = $env:ComSpec
    $listPsi.Arguments = '/d /s /c "' + $Runner + ' --listTests"'
    $listPsi.UseShellExecute = $false
    $listPsi.RedirectStandardOutput = $true
    $listPsi.RedirectStandardError = $true
    $listPsi.CreateNoWindow = $true
    $listProc = [System.Diagnostics.Process]::Start($listPsi)
    $listOut = $listProc.StandardOutput.ReadToEnd()
    $listErr = $listProc.StandardError.ReadToEnd()
    $listProc.WaitForExit()
    $suites = @($listOut -split "\r?\n" | ForEach-Object { $_.Trim() } | Where-Object { $_ -and (Test-Path -LiteralPath $_) })

    # 波 3a 前置（#2179）：**发现数**取子集过滤前的清单长度 —— 过滤后那个数是「本跑计划跑几个」，
    # 两件事混用会让「映射算得为空」与「测试配置失效」长得一模一样。
    $discovered = $suites.Count

    # ---- 子集过滤（#2034）：只在显式传 -OnlySuites 时生效，默认路径逐字节不变 ----
    # 口径：套件集合的**真源仍是** `--listTests`（本腿到底有哪些套件），这里只做「从它里面挑」。
    # 于是「子集里的名字在真清单里不存在」能被发现并当场判非绿（清单漂移 / 路径拼错 / 改了腿）。
    $requested = @($OnlySuites | Where-Object { $_ -and "$_".Trim() })
    if ($requested.Count -gt 0) {
        $listed = [System.Collections.Generic.Dictionary[string, string]]::new([System.StringComparer]::OrdinalIgnoreCase)
        foreach ($s in $suites) {
            $relKey = $s
            try { $relKey = [System.IO.Path]::GetRelativePath($ProjectDir, $s).Replace('\', '/') } catch { $relKey = $s }
            $listed[$relKey] = $s
        }
        $kept = @()
        $missingSuites = @()
        foreach ($r in $requested) {
            $k = ("$r".Trim() -replace '\\', '/').TrimStart('.', '/')
            if ($listed.ContainsKey($k)) { $kept += $listed[$k] } else { $missingSuites += "$r" }
        }
        $subsetNote = "JEST_SUITE_SUBSET requested=$($requested.Count) listed=$($suites.Count) selected=$($kept.Count) missing=$($missingSuites.Count)"
        & $append ($subsetNote + "`r`n")
        Write-Host $subsetNote -ForegroundColor DarkCyan
        if ($missingSuites.Count -gt 0) {
            # 逐个点名，不缩写成「缺 3 个」：要能直接照着改调用点。
            foreach ($m in $missingSuites) {
                & $append "JEST_SUITE_SUBSET_MISSING file=$m`r`n"
                Write-Host "JEST_SUITE_SUBSET_MISSING file=$m" -ForegroundColor Red
            }
            return [pscustomobject]@{
                Output = $sb.ToString(); ExitCode = 1; StalledSuite = ''; StalledReason = '';
                Stalls = 0; Completed = 0; Planned = 0; ResumeFrom = $ResumeFrom; Discovered = $discovered;
                StallSeconds = $StallSeconds; TotalTimeoutSeconds = $TotalTimeoutSeconds;
                TestsKnown = $false; FailedSuites = 0; WallSeconds = 0
            }
        }
        $suites = @($kept)
    }

    $planned = $suites.Count
    if ($planned -eq 0) {
        & $append "JEST_SUITE_PLAN total=0 note=未列出任何行为套件（--listTests 为空或命令没起来）`r`n"
        & $append ($listErr + "`r`n")
        return [pscustomobject]@{
            Output = $sb.ToString(); ExitCode = 1; StalledSuite = ''; StalledReason = '';
            Stalls = 0; Completed = 0; Planned = 0; ResumeFrom = $ResumeFrom; Discovered = $discovered;
            StallSeconds = $StallSeconds; TotalTimeoutSeconds = $TotalTimeoutSeconds
        }
    }
    if ($ResumeFrom -gt $planned) { throw "-BehaviorResumeFrom $ResumeFrom 超出本次行为腿套件数 $planned" }
    $startIndex = $(if ($ResumeFrom -gt 0) { $ResumeFrom - 1 } else { 0 })
    if ($ResumeFrom -gt 0) {
        & $append "JEST_SUITE_RESUME from=$ResumeFrom total=$planned skipped=$($ResumeFrom - 1) note=只跑第 $ResumeFrom..$planned 个套件，前 $($ResumeFrom - 1) 个未在本跑执行`r`n"
        Write-Host "JEST_SUITE_RESUME from=$ResumeFrom total=$planned skipped=$($ResumeFrom - 1)" -ForegroundColor DarkYellow
    }

    # 增量读一个正在增长的文件（jest 的 stdout/stderr）。进程被 kill 时最后一段也要读出来。
    # #2139：旧写法每块各调一次无状态的 `UTF8.GetString`，块边界切在多字节序列中间就当场烤进
    # U+FFFD（实测 `test-behavior.log` 与 `2045-behavior.log` 各有 56 个、位置成簇 2376/2378/2379/2380），
    # 一旦烤进就**不可逆**。换成 `Read-Utf8Chunk`：只解码凑齐的前缀，半截尾字节留在文件里、不推进偏移，
    # 下次轮询连着新到的字节一起重读。收尾那次带 `-Flush`：真截断的尾巴宁可留替换字符也不丢字。
    # 行为守护：`utils/evidenceCaptureEncodingBehavior.test.js`。
    $readNew = {
        param([string]$Path, [ref]$Pos, [switch]$Flush)
        $chunk = Read-Utf8Chunk -Path $Path -Offset $Pos.Value -Flush:$Flush.IsPresent
        if ($chunk.BytesRead -gt 0) { $Pos.Value += $chunk.BytesRead }
        return $chunk.Text
    }

    $stalledSuite = ''
    $stalledReason = ''
    $stalls = 0
    $completed = 0
    $attempted = 0
    $failedSuites = 0
    $suitesKnown = $true
    $sums = [ordered]@{ failed = 0; skipped = 0; todo = 0; passed = 0; total = 0 }
    $skippedSuites = 0
    $testsKnown = $true
    $exitCode = 0
    $timer = [System.Diagnostics.Stopwatch]::StartNew()

    for ($idx = $startIndex; $idx -lt $planned; $idx++) {
        $i = $idx + 1
        $suite = $suites[$idx]
        $rel = $suite
        try { $rel = [System.IO.Path]::GetRelativePath($ProjectDir, $suite).Replace('\', '/') } catch { $rel = $suite }

        # 腿级总超时：到点就连下一个套件也不起，直接收口（stalled=当前该跑的套件）。
        if ($TotalTimeoutSeconds -gt 0 -and $timer.Elapsed.TotalSeconds -ge $TotalTimeoutSeconds) {
            $stalledSuite = $rel; $stalledReason = 'leg-timeout'
            & $append "JEST_SUITE i=$i/$planned status=STALL secs=0 reason=leg-timeout file=$rel`r`n"
            if ($exitCode -eq 0) { $exitCode = 1 }
            break
        }

        $suiteStarted = Get-Date
        Write-Host "JEST_SUITE_START i=$i/$planned file=$rel" -ForegroundColor DarkCyan
        $tmpBase = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), "fl-behavior-$PID-$i")
        $outFile = "$tmpBase.out.log"
        $errFile = "$tmpBase.err.log"
        Remove-Item -LiteralPath $outFile, $errFile -ErrorAction SilentlyContinue

        $psi = [System.Diagnostics.ProcessStartInfo]::new()
        $psi.FileName = $env:ComSpec
        $psi.Arguments = '/d /s /c "' + $Runner + ' --runTestsByPath "' + $suite + '" > "' + $outFile + '" 2> "' + $errFile + '"' + '"'
        $psi.UseShellExecute = $false
        $psi.CreateNoWindow = $true
        $psi.EnvironmentVariables['FL_BEHAVIOR_SUITE_OFFSET'] = "$($i - 1)"
        $psi.EnvironmentVariables['FL_BEHAVIOR_SUITE_TOTAL'] = "$planned"
        $proc = [System.Diagnostics.Process]::Start($psi)
        $outPos = [ref]0
        $errPos = [ref]0
        $lastBeat = Get-Date
        $killed = $false
        $killReason = ''
        while (-not $proc.HasExited) {
            $chunk = & $readNew $outFile $outPos
            if ($chunk) {
                & $append $chunk
                Write-Host -NoNewline $chunk
                $lastBeat = Get-Date
            }
            $errChunk = & $readNew $errFile $errPos
            if ($errChunk) {
                & $append $errChunk
                $lastBeat = Get-Date
            }
            $now = Get-Date
            if (($now - $lastBeat).TotalSeconds -ge $StallSeconds) { $killed = $true; $killReason = 'stall'; break }
            if ($TotalTimeoutSeconds -gt 0 -and $timer.Elapsed.TotalSeconds -ge $TotalTimeoutSeconds) { $killed = $true; $killReason = 'leg-timeout'; break }
            Start-Sleep -Milliseconds $PollMilliseconds
        }
        if ($killed -and -not $proc.HasExited) {
            # 只 kill 本套件的进程树（jest 子进程）；不碰 HBuilderX / 主程序 / 别的会话。
            try { $proc.Kill($true) } catch { try { $proc.Kill() } catch { } }
            try { [void]$proc.WaitForExit(5000) } catch { }
        } elseif (-not $proc.HasExited) {
            $proc.WaitForExit()
        }
        # 收尾再读一次：进程退出 / 被 kill 前最后写出的那段不能丢。
        $tail = & $readNew $outFile $outPos -Flush
        if ($tail) { & $append $tail; Write-Host -NoNewline $tail }
        $tailErr = & $readNew $errFile $errPos -Flush
        if ($tailErr) { & $append $tailErr }
        $suiteSecs = [Math]::Round(((Get-Date) - $suiteStarted).TotalSeconds, 1)
        $attempted += 1

        if ($killed) {
            $stalls += 1
            $stalledSuite = $rel
            $stalledReason = $killReason
            $failedSuites += 1
            $testsKnown = $false
            $reasonText = $(if ($killReason) { " reason=$killReason" } else { '' })
            $line = "JEST_SUITE i=$i/$planned status=STALL secs=$suiteSecs$reasonText file=$rel"
            & $append ($line + "`r`n")
            Write-Host $line -ForegroundColor Red
            if ($exitCode -eq 0) { $exitCode = 1 }
            if ($killReason -eq 'leg-timeout') { break }
            continue
        }

        $completed += 1
        $code = $proc.ExitCode
        if ($code -ne 0 -and $exitCode -eq 0) { $exitCode = $code }

        # 这一套自己的汇总行：`Tests:` 拿不到 ⇒ 整腿的 Tests 总数不可知（不补 0）。
        $suiteText = ''
        if (Test-Path -LiteralPath $outFile) { $suiteText = [System.IO.File]::ReadAllText($outFile, $utf8) }
        # 真 jest 把汇总行写 stderr（假 jest 的守护写 stdout）⇒ 两个流都要解析，否则 tests 恒为 ?。
        if (Test-Path -LiteralPath $errFile) { $suiteText += "`r`n" + [System.IO.File]::ReadAllText($errFile, $utf8) }
        $counts = Read-JestTotals $suiteText
        if (!$counts.suites -or $counts.suites.total -ne 1) {
            $suitesKnown = $false
        } else {
            $skippedSuites += $counts.suites.skipped
            $failedSuites += $counts.suites.failed
        }
        if (!$counts.tests -or !$counts.time -or !$suitesKnown -or
            ($counts.suites.passed -and !$counts.tests.total)) {
            $testsKnown = $false
        } else {
            foreach ($key in @($sums.Keys)) { $sums[$key] += $counts.tests[$key] }
        }
        Remove-Item -LiteralPath $outFile, $errFile -ErrorAction SilentlyContinue
    }

    # ---- 拼一份与 jest 同形的汇总（最后一个匹配者 = 本腿的总量，与拆分前的取数口径一致）----
    $wall = [Math]::Round($timer.Elapsed.TotalSeconds, 3)
    $passedSuites = $attempted - $failedSuites - $skippedSuites
    # 续跑汇总只覆盖本次实际执行的套件 —— 不标注会被人当成整腿证据。
    if ($ResumeFrom -gt 0) {
        & $append "Resumed: partial run (from suite $ResumeFrom of $planned, skipped $($ResumeFrom - 1)) - summary below covers only this run's suites`r`n"
    }
    $suiteParts = @(
        if ($failedSuites) { "$failedSuites failed" }
        if ($skippedSuites) { "$skippedSuites skipped" }
        if ($passedSuites) { "$passedSuites passed" }
        "$attempted total"
    )
    if (!$suitesKnown) { $suiteParts = @('?') }
    & $append "Test Suites: $($suiteParts -join ', ')`r`n"
    if ($testsKnown) {
        $testParts = foreach ($key in $sums.Keys) {
            if ($sums[$key] -or $key -eq 'total') { "$($sums[$key]) $key" }
        }
        & $append "Tests: $($testParts -join ', ')`r`n"
    } else {
        # `Tests: ?` 是**有意**的形态：`Write-UnitGateArtifacts` 取最后一条汇总行，若这里什么都不写，
        # 它会把「最后一个套件自己的 Tests 行」当成整腿总量（实测：3 套件里 1 个被 kill ⇒ tests=1）。
        # 写 `?` 后它能解析失败 ⇒ 机检行 tests=? + missing=tests，不补 0（与 missing= 同口径）。
        & $append "Tests: ?`r`n"
    }
    & $append "Time: $wall s`r`n"
    return [pscustomobject]@{
        Output = $sb.ToString()
        ExitCode = $exitCode
        StalledSuite = $stalledSuite
        StalledReason = $stalledReason
        Stalls = $stalls
        Completed = $completed
        Planned = $planned
        Discovered = $discovered
        ResumeFrom = $ResumeFrom
        StallSeconds = $StallSeconds
        TotalTimeoutSeconds = $TotalTimeoutSeconds
        TestsKnown = $testsKnown
        FailedSuites = $failedSuites
        WallSeconds = $wall
    }
}
