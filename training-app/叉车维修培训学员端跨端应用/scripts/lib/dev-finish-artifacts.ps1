<#
.SYNOPSIS
    把一次**全量单测门**的运行落盘成两件产物（完整日志 + 红跑的人读摘要），并组出一行可复算的机检行
    （#1546，2026-10-05）。

.DESCRIPTION
    存在理由：#1526 只把「单元测试（契约子集）」那一步的失败详情留住了；全量那一条（`npm run test:unit`）
    **至今没有落盘脚本** —— 终端滚过去就没了，调用方拿到的只有 exit code。于是「刚才哪个红了」只能
    **再跑几分钟**（票 #1546 打的正是 #1545 读数里的 C1 那一档：为重看失败原因而重跑）。

    六条硬口径，逐条都是可断言的：
      · **日志恒定落盘，且落的是原文** —— 绿跑也要有日志：它是「这道门真的跑过、结论确实是 0」的唯一物证
        （④ 的两条门脚本同形：先写 `.ci-verify/kotlin-all.log`，再打结论行）。
      · **摘要只随红跑产生** —— 复用 `New-TestFailureSummary`，它自己保证 `ExitCode=0` 直接返回、不碰文件系统。
        一份「长得像证据」的绿跑镜像文件正是本仓防的形态。
      · **陈旧摘要要指名** —— 摘要路径是固定的，所以**下一次绿跑不会覆盖上一跑留下的那份红摘要**；而本票回答的
        是「**刚才**哪个红了」，「刚才」完全可能是这一次绿跑（什么都没红）。既不删（`.ci-verify/` 里的东西在本仓
        是判据输入，删了不可复算）也不装看不见 ⇒ 绿跑遇到磁盘上还有摘要时，机检行写 `staleSummary=<那份的 mtime>`。
      · **日志本体不被按内容 hash 折叠** —— 机检行引用的是**路径**，不是内容的摘要值：结论行可以被 sha 绑定，
        但事后复核靠的是日志文件本体（#1522 那条「同 sha 只留一份日志」的候选已撤销并在册）。
      · processExit 保留原始退出码；失败或证据不完整时，零退出码不能作为整腿通过。
      · **机检行要能指着「哪一棵树的哪一个状态」跑出来的**（#1556）—— 尾部两枚 `head=<sha>` / `dirty=clean|dirty`。
        没有它们，「引用上一次落盘的机检行」就退化成「引用一段会话记忆」：#1545 §8.3 的 C2 四档判据要靠这一行
        回答「上一次那行结论覆盖的是不是当前这份内容」，而当时那一行既不记 sha 也不记工作树脏净
        （sha 只出现在 `-PostToPr` 那条评论正文的 `- commit:` 行里）。两枚**只是可见性**：取不到写 `?`，
        既不省略字段也不补空串（与 `missing=` 同口径），也不参与任何判红路径。

      · **腿要写进首 token**（#1702）—— ③ 门拆成两跑：接线腿（`npm run test:unit`，纯逻辑 / 接线守护）与
        行为腿（`npm run test:behavior`，现场执行被测面的行为守护）。两腿的结论行必须能按首 token 分流
        （`TEST_UNIT_*` / `TEST_BEHAVIOR_*`），否则「哪一腿绿了」只能靠日志顺序猜；它与 `mode=` 正交，
        四个组合各有其名，同一个 token 不答两个问题。

    机检行的数字全部取自本次输出**自己的**汇总行（`Test Suites:` / `Tests:` / `Time:`），所以拿着日志
    就能重算出同一串 —— 这是票面「机检行可复算」的落点。抓不到的字段**点名**写进 `missing=`，
    不静默补 0（补 0 是把「读不出」伪装成「没红」）。

    纯函数边界：唯一**写**副作用是写 `$LogPath` 与（仅红跑）`$SummaryPath` 两个文件；除此之外只读
    `$SummaryPath` 自己的 mtime（只为指名陈旧摘要，不删不改）；不跑 jest、不读工作树源码、
    不取锁、不碰设备 ⇒ 可被 `utils/devFinishContract.test.js` 用 AST 抽函数定义后**真执行**并断言产物。
#>
function Write-UnitGateArtifacts {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory = $true)][AllowNull()][AllowEmptyString()][string]$Output,
        [Parameter(Mandatory = $true)][string]$LogPath,
        [Parameter(Mandatory = $true)][string]$SummaryPath,
        [int]$ExitCode = 0,
        [int]$MaxBytes = 2048,
        [int]$DurationSeconds = 0,
        # 机检行里显示的引用（默认用绝对路径）。调用点传仓内相对形（`.ci-verify/test-unit.log`），
        # 于是**终端打的那一行**与**贴进 PR 评论的那一行**逐字相同 —— 评论里的绝对本地路径没有读者能打开。
        [string]$LogRef = '',
        [string]$SummaryRef = '',
        # 引用性两枚（#1556）：由**调用点**喂进来 —— 函数本体不去跑 git，那是上面「纯函数边界」那条承诺，
        # 也是这套守护能把值种成任意固定串再断言产物的前提（`utils/devFinishContract.test.js` U11–U14）。
        # sha 的取法只有一份：调用方用 `lib/gate-common.ps1` 的 `Get-HeadSha`，本文件不自定义。
        # 取不到就传空串 ⇒ 机检行写 `head=?` / `dirty=?`；`$WorktreeState` 只认 `clean` / `dirty` 两个字面值，
        # 其余（含带空格的串）一律归一为 `?` —— 机检行是一行 `key=value`，不能被输入撑成两行。
        [string]$HeadSha = '',
        [string]$WorktreeState = '',
        # #1996：脏树关联（只作可见性，不作判据）。与 HeadSha / WorktreeState 同一条边界 ——
        # `git status --porcelain` 的原文由**调用点**喂进来，本函数不跑 git；原样转交摘要件，
        # **不进机检行**（机检行字段语义零变化）。
        [string[]]$DirtyFiles = @(),
        [string]$ProjectDir = '',
        # 机检行身份（#1654）：'gate' = 全量门（`npm run test:unit`，-i 串行）发 `TEST_UNIT_RESULT`；
        # 'local' = 本地快路径（`npm run test:unit:local`，并行）发 `TEST_UNIT_LOCAL_RESULT` 且多带
        # 一枚 `mode=local`。两行**必须可判读地区分**（票面验收①）：Select-String 按首 token 就能分流，
        # 不会把快路径的绿算到全量门头上。默认 'gate' ⇒ 既有调用点（-UnitGate 分支）逐字节不变。
        # 'changed'（#2034）= 本地收口的行为腿**受影响子集**：发 `TEST_UNIT_CHANGED_RESULT` /
        # `TEST_BEHAVIOR_CHANGED_RESULT` + `mode=changed`。它跑的套件比全量少 ⇒ **绝不能**与 gate 同 token，
        # 否则一次子集绿会被读成「③ 门全量绿」（这正是本仓反复出现的假绿形态）。
        [ValidateSet('gate', 'local', 'changed')]
        [string]$Mode = 'gate',
        # 腿（#1702，2026-10-18）：'unit' = 接线腿（`npm run test:unit`）；'behavior' = 行为腿
        # （`npm run test:behavior`）。首 token 由「腿 × 模式」共同决定，默认 'unit' ⇒ 既有调用点逐字节不变。
        [ValidateSet('unit', 'behavior')]
        [string]$Leg = 'unit',
        # ---- #1994：行为腿看门狗的读数（**只增不改**：默认分支/默认腿的机检行逐字节不变）----
        # 这些字段只在 `-Leg behavior` 时出现在行里；取不到就写 `?`（与 `missing=` 同口径），
        # 逐套件模式还要核对计划、完成数与停滞状态。
        [string]$StalledSuite = '',
        [string]$StalledReason = '',
        [int]$ResumeFrom = 0,
        [int]$PlannedSuites = -1,
        [int]$CompletedSuites = -1,
        # ---- #2179（ADR-0052 决策 6 / 波 3a 前置）：这一腿**发现**了多少套件 ----
        # 口径 = 该腿 config 现测 `--listTests` 的计数，**子集过滤之前**（见 Invoke-BehaviorLeg）。
        # 只在 `-Mode changed` 的读数行里出现 —— 门 / 本地两档的行逐字节不变。
        # 取不到写 `?`（与 planned= / missing= 同口径），不补 0：`discovered=0` 在校验器里判红
        # （测试配置失效 / 发现异常），补 0 等于把「不知道」说成「零条」。
        [int]$DiscoveredSuites = -1,
        [int]$Stalls = 0,
        [int]$StallLimitSeconds = 0,
        [int]$LegTimeoutSeconds = -1
    )
    $utf8 = [System.Text.Encoding]::UTF8
    $counts = Read-JestTotals $Output
    $suitesFailed = if ($counts.suites) { $counts.suites.failed }
    $suitesTotal = if ($counts.suites) { $counts.suites.total }
    $testsFailed = if ($counts.tests) { $counts.tests.failed }
    $testsTotal = if ($counts.tests) { $counts.tests.total }
    $testsPassed = if ($counts.tests) { $counts.tests.passed }
    $testsSkipped = if ($counts.tests) { $counts.tests.skipped }
    $testsTodo = if ($counts.tests) { $counts.tests.todo }
    $timeText = $counts.time

    $missing = [System.Collections.Generic.List[string]]::new()
    if ($null -eq $suitesTotal) { $missing.Add('suites') }
    if ($null -eq $testsTotal) { $missing.Add('tests') }
    if ([string]::IsNullOrWhiteSpace($timeText)) { $missing.Add('time') }

    $processExit = $ExitCode
    $suitesSkipped = if ($counts.suites) { $counts.suites.skipped }
    if ($Mode -eq 'changed' -and $DiscoveredSuites -lt 1) { $missing.Add('discovered') }
    if ($Leg -eq 'unit' -and $Mode -eq 'changed' -and $suitesTotal -ne $DiscoveredSuites) { $missing.Add('coverage') }
    if ($Leg -eq 'behavior' -and ($PlannedSuites -ge 0 -or $Mode -eq 'changed')) {
        if ($PlannedSuites -lt 1 -or $CompletedSuites -ne $PlannedSuites -or $suitesTotal -ne $PlannedSuites -or
            ($DiscoveredSuites -ge 0 -and $PlannedSuites -gt $DiscoveredSuites)) { $missing.Add('coverage') }
    }
    $outcome = Get-JestOutcome $counts $processExit ($missing.Count -gt 0) ($Stalls -or $StalledSuite)
    $status = $outcome.Status
    $ExitCode = $outcome.ExitCode

    # ---- 2) 摘要：绿跑不落（由 `New-TestFailureSummary` 自身保证），红跑落 ----
    # 摘要落盘**失败不能改变门的结果**：判据仍是调用方手里的那个退出码，所以这里 catch 而不是让它外抛；
    # 但也不能静默 —— 外抛或 catch 都要在机检行里留名（`summaryError=`）。
    $summary = $null
    $summaryError = ''
    try {
        $summary = New-TestFailureSummary -Output $Output -Path $SummaryPath -ExitCode $ExitCode -MaxBytes $MaxBytes -DirtyFiles $DirtyFiles -ProjectDir $ProjectDir
    }
    catch {
        $summaryError = "$($_.Exception.Message)" -replace '\s+', ' '
        if ($summaryError.Length -gt 120) { $summaryError = $summaryError.Substring(0, 120) }
    }
    # **陈旧摘要要指名**：摘要是「那一次红跑」的产物，路径固定 ⇒ 下一次绿跑不会覆盖它，它会留在原处。
    # 本票要回答的是「**刚才**哪个红了」，而「刚才」可能是这一次绿跑（什么都没红）—— 拿上一跑的摘要回答
    # 这一跑，比不落盘更坏。所以绿跑遇到磁盘上还留着摘要时：**不删**（`.ci-verify/` 里的东西在本仓是判据输入，
    # 删了不可复算），而是在机检行里把它的时间戳点出来，让读的人知道那不是本次的产物。
    $staleSummary = ''
    if ($null -eq $summary -and -not $summaryError -and (Test-Path -LiteralPath $SummaryPath -PathType Leaf)) {
        # 只认**文件**：写失败时那一条路径可能是别的形态（守护 U6 就故意把它种成一个目录），
        # 报「陈旧摘要」会把「写不进去」说成「上次红过」—— 两件事必须分开有名。
        # 时间戳取**无空格**形态：机检行是 `key=value` 空格分隔的一行，值里不能夹空格
        $staleSummary = ([System.IO.File]::GetLastWriteTime($SummaryPath)).ToString('yyyyMMdd-HHmmss')
    }

    $logRef = $(if ($LogRef) { $LogRef } else { $LogPath })
    $summaryRef = $(if ($null -eq $summary) { 'none' } elseif ($SummaryRef) { $SummaryRef } else { $SummaryPath })

    # ---- 3) 机检行 ----
    # 身份首 token（#1654）：'local' 发独立 token `TEST_UNIT_LOCAL_RESULT` 并多带一枚 `mode=local`；
    # 'gate' 维持 `TEST_UNIT_RESULT` 原样（既有读者 / 守护按旧形态读到的行逐字节不变）。
    # 首 token = 腿 × 模式（#1702）：接线腿逐字节沿用 `TEST_UNIT_*`（既有读者 / 守护按旧形态读到的行不变），
    # 行为腿换成 `TEST_BEHAVIOR_*` —— 「哪一腿」与「门还是本地」是两问，一个 token 只答一问。
    $isLocal = ($Mode -eq 'local')
    $isChanged = ($Mode -eq 'changed')
    $legToken = $(if ($Leg -eq 'behavior') { 'BEHAVIOR' } else { 'UNIT' })
    $headToken = "TEST_${legToken}_" + $(if ($isLocal) { 'LOCAL_RESULT' } elseif ($isChanged) { 'CHANGED_RESULT' } else { 'RESULT' })
    $show = { param($v) $(if ($null -eq $v) { '?' } else { "$v" }) }
    # 引用性两枚的归一（#1556）：`head=` 只收「非空且不含空白」的串，`dirty=` 只收 `clean` / `dirty` 两个字面值，
    # 其余一律 `?`。取不到时**保留字段**写 `?` —— 省略字段或补空串都会让「上一次那行」变得不可比，
    # 那正是本件要消灭的形态（取舍与 `missing=` 同一条）。两枚都不参与任何判红路径。
    # ⚠️ 枚举比较用 `-ccontains`（**区分大小写**）：PowerShell 的 `-contains` 对 `'CLEAN'` 也返回真，
    #    于是同一枚字段可能出现两种写法 —— 而按 `dirty=clean` 收窄读的人（脚本、grep、下一个会话）
    #    会把它当成「没有这一腿」。枚举的含义就是**只有这一种写法**。
    $headText = $(if ($HeadSha) { "$HeadSha".Trim() } else { '' })
    if (-not $headText -or $headText -match '\s') { $headText = '?' }
    $dirtyText = $(if (@('clean', 'dirty') -ccontains $WorktreeState) { $WorktreeState } else { '?' })
    $parts = @(
        $headToken
        "exit=$ExitCode"
        "suites=$(& $show $suitesTotal)"
        "suitesFailed=$(& $show $suitesFailed)"
        "tests=$(& $show $testsTotal)"
        "testsFailed=$(& $show $testsFailed)"
        "time=$(if ($timeText) { $timeText } else { '?' })"
        "wall=${DurationSeconds}s"
        "log=$logRef"
        "summary=$summaryRef"
        "head=$headText"
        "dirty=$dirtyText"
    )
    if ($isLocal) { $parts += 'mode=local' }
    # `mode=changed` 同理：子集跑法自报身份，读的人不必去「套件数对不对」里反推它是哪一档。
    if ($isChanged) {
        $parts += 'mode=changed'
        # 波 3a 前置（#2179）：`planned=0` 只有同一行还带 `discovered=N`（N>0）时才合法
        # （ADR-0052 决策 6）—— 两枚合起来才说明「映射算得为空」+「发现过程本身健康」。
        # 接线腿在 changed 档跑的是**全量**、没有「计划子集」这回事 ⇒ 它的 planned 就是发现数，两枚同值。
        if ($Leg -ne 'behavior') {
            $discoveredText = $(if ($DiscoveredSuites -ge 0) { "$DiscoveredSuites" } else { '?' })
            $parts += "planned=$discoveredText"
            $parts += "discovered=$discoveredText"
        }
    }
    # #1994：行为腿的五枚看门狗读数。字段**恒在**（取不到写 `?`）—— 「这一腿有没有卡过」必须能
    # 从一行机检行回答，不能靠「字段缺席」表达。unit 腿不追加任何字段 ⇒ 既有行逐字节不变。
    if ($Leg -eq 'behavior') {
        $parts += "planned=$(if ($PlannedSuites -ge 0) { $PlannedSuites } else { '?' })"
        $parts += "completed=$(if ($CompletedSuites -ge 0) { $CompletedSuites } else { '?' })"
        $parts += "resumedFrom=$ResumeFrom"
        $parts += "stalls=$Stalls"
        $stallText = $(if ([string]::IsNullOrWhiteSpace($StalledSuite)) { 'none' } else { "$StalledSuite" })
        # 套件名会进 `key=value` 单行 ⇒ 非法值（带空白）归一为 `?`，绝不把一行撑成两截。
        if ($stallText -match '\s') { $stallText = '?' }
        $parts += "stalled=$stallText"
        if ($StalledReason) { $parts += "stalledReason=$StalledReason" }
        $parts += "stallLimit=$(if ($StallLimitSeconds -gt 0) { "${StallLimitSeconds}s" } else { '?' })"
        $parts += "legTimeout=$(if ($LegTimeoutSeconds -gt 0) { "${LegTimeoutSeconds}s" } elseif ($LegTimeoutSeconds -eq 0) { 'off' } else { '?' })"
        # 波 3a 前置（#2179）：发现数。只在 changed 行出现 ⇒ 行为腿的门 / 本地两形逐字节不变。
        if ($isChanged) { $parts += "discovered=$(if ($DiscoveredSuites -ge 0) { $DiscoveredSuites } else { '?' })" }
    }
    $parts += "testsPassed=$(& $show $testsPassed) testsSkipped=$(& $show $testsSkipped) testsTodo=$(& $show $testsTodo)"
    $parts += "suitesSkipped=$(& $show $suitesSkipped) processExit=$processExit status=$status"
    if ($staleSummary) { $parts += "staleSummary=$staleSummary" }
    if ($missing.Count -gt 0) { $parts += "missing=$(@($missing) -join '|')" }
    if ($summaryError) { $parts += "summaryError=$summaryError" }
    $resultLine = $parts -join ' '

    # ---- 4) 日志：原文 + 机检行 ----
    # 机检行**追加在日志尾部**（④c 同形：`Write-Log "\n$summary"`）⇒ 只拿这一份文件就能既读到
    # 完整输出、又读到结论行，复算不需要第三个东西。
    $dir = Split-Path -Parent $LogPath
    if ($dir) { $null = New-Item -ItemType Directory -Force -Path $dir }
    [System.IO.File]::WriteAllText($LogPath, ($Output + "`r`n" + $resultLine + "`r`n"), [System.Text.UTF8Encoding]::new($false))

    return [pscustomobject]@{
        ResultLine   = $resultLine
        LogPath      = $LogPath
        LogBytes     = ([System.IO.File]::ReadAllBytes($LogPath)).Length
        ExitCode     = $ExitCode
        ProcessExit  = $processExit
        Status       = $status
        SuitesTotal  = $suitesTotal
        SuitesFailed = $suitesFailed
        TestsTotal   = $testsTotal
        TestsFailed  = $testsFailed
        TestsPassed   = $testsPassed
        TestsSkipped  = $testsSkipped
        TestsTodo     = $testsTodo
        Time         = $timeText
        Missing      = @($missing)
        HeadSha      = $headText
        WorktreeState = $dirtyText
        SummaryPath  = $(if ($null -ne $summary) { $summary.Path } else { '' })
        SummaryBytes = $(if ($null -ne $summary) { $summary.Bytes } else { 0 })
        SummaryError = $summaryError
        StaleSummary = $staleSummary
        Mode         = $Mode
        DiscoveredSuites = $DiscoveredSuites
        StalledSuite = $StalledSuite
        StalledReason = $StalledReason
        ResumeFrom   = $ResumeFrom
        PlannedSuites = $PlannedSuites
        CompletedSuites = $CompletedSuites
        Stalls       = $Stalls
    }
}
