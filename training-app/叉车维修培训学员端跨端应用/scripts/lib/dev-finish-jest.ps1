function Get-BehaviorJestRunner {
    <#
      把 package.json 的 test:behavior 转成逐套件行为腿的执行器（不经过 npm 启动包装器）：
      直接以当前 Node 入口运行本树本地 Jest，参数仍从 package.json 原样取，再追加
      `--runTestsByPath`。只在腿开始前解析一次，仍由既有 Invoke-BehaviorLeg 逐套件起进程。
      入口路径与初始化脚本同源（scripts/lib/wt-bootstrap.ps1，按工程目录定位）；
      依赖缺失时抛出，绝不能以空套件或零退出假装通过。
    #>
    [OutputType([string])]
    param([Parameter(Mandatory = $true)][string]$ProjectDir)
    $pkgPath = Join-Path $ProjectDir 'package.json'
    if (-not (Test-Path -LiteralPath $pkgPath -PathType Leaf)) { throw "test:behavior 找不到 package.json：$pkgPath" }
    $pkg = [System.IO.File]::ReadAllText($pkgPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    $behaviorScript = "$($pkg.scripts.'test:behavior')"
    # 这里只承载已有的单一命令；不模拟 shell 的管道 / 串接 / 重定向 / 变量展开。
    if ($behaviorScript -notmatch '^\s*jest(?:\s+([^&|<>^%()\r\n]*))?$') {
        throw "package.json test:behavior 须是单条 jest 命令，不能含 shell 管道、串接、重定向或变量：$behaviorScript"
    }
    $jestArgs = "$($Matches[1])".Trim()
    if (-not (Get-Command 'Get-WtJestEntryPath' -CommandType Function -ErrorAction SilentlyContinue)) {
        $initLib = Join-Path $ProjectDir 'scripts\lib\wt-bootstrap.ps1'
        if (-not (Test-Path -LiteralPath $initLib -PathType Leaf)) { throw "找不到 Jest 入口真源：$initLib" }
        . $initLib
    }
    $nodeModules = Join-Path $ProjectDir 'node_modules'
    $jestEntry = Get-WtJestEntryPath -NodeModules $nodeModules
    if (-not (Test-Path -LiteralPath $jestEntry -PathType Leaf)) {
        throw "test:behavior 需要本树本地 Jest 入口：$jestEntry（依赖未安装或树未初始化）"
    }
    $node = @(Get-Command node -CommandType Application -ErrorAction SilentlyContinue) | Select-Object -First 1
    if ($null -eq $node -or -not $node.Source) { throw 'test:behavior 找不到 Node 可执行程序' }
    $runner = '"' + $node.Source + '" "' + $jestEntry + '"'
    if ($jestArgs) { $runner += ' ' + $jestArgs }
    return $runner
}

function Test-HeadDriftedSince {
    <# P0：验收开始和结束 SHA 不一致 ⇒ 读数行绑定的不是结束时的树，不能当完成证据。
       返回 $true = HEAD 已变 / 无法确认未变（调用方判未过）。
       2026-12-15：开始或结束任一侧取不到 SHA ⇒ 无法证明读数绑定到同一棵树 ⇒ 判红（原先是不判红，空 SHA 会让 P0 静默失效）。 #>
    param([string]$ProjectDir, [string]$HeadSha)
    $now = Get-HeadSha -ProjectDir $ProjectDir
    if (-not $now -or -not $HeadSha) {
        Write-Host ''
        Write-Host "  ❌ 取不到 HEAD（开始 '$HeadSha' → 现在 '$now'）：无法证明读数行绑定到同一棵树，按未过处理。" -ForegroundColor Red
        return $true
    }
    if ($now -ne $HeadSha) {
        Write-Host ''
        Write-Host "  ❌ HEAD 在验收期间变了（开始 $($HeadSha.Substring(0, 7)) → 现在 $($now.Substring(0, 7))）：这次读数行不能绑定到结束时的树。" -ForegroundColor Red
        return $true
    }
    return $false
}

function Get-JestOutcome {
    param($Counts, [int]$ProcessExit, [bool]$Incomplete = $false, [bool]$Stalled = $false)
    $tests = $Counts.tests; $suites = $Counts.suites
    $status = if ($ProcessExit -or $Stalled -or ($tests -and $tests.failed) -or ($suites -and $suites.failed)) {
        'failed'
    } elseif ($Incomplete -or !$tests -or !$suites -or !$Counts.time -or !$tests.passed -or !$suites.passed) {
        'incomplete'
    } elseif ($tests.skipped -or $tests.todo -or $suites.skipped) {
        'partial'
    } else { 'passed' }
    $exitCode = if ($ProcessExit) { $ProcessExit } elseif ($status -in 'failed', 'incomplete') { 1 } else { 0 }
    return [pscustomobject]@{ Status = $status; ExitCode = $exitCode }
}

function Read-JestTotals {
    param([string]$Text)
    $counts = @{ suites = $null; tests = $null; time = '' }
    $testLine = $null
    foreach ($line in ($Text -split "\r?\n")) {
        if ($line -match '^\s*Test Suites?:') {
            $key = 'suites'
            $testLine = $null
            $counts.tests = $null; $counts.time = ''
        } elseif ($line -match '^\s*Tests:') {
            $key = 'tests'
            if ($null -ne $testLine) {
                if ($testLine -cne $line.Trim()) { $counts.tests = $null }
                continue
            }
            $testLine = $line.Trim()
            $counts.time = ''
        } elseif ($line -match '^\s*Time:') {
            $counts.time = ''
            if ($line -match '^\s*Time:\s*(\d+(?:[.,]\d+)?)\s*s(?:\s*,.*)?\s*$') { $counts.time = $Matches[1] + 's' }
            continue
        } else { continue }

        $counts[$key] = $null
        $body = ($line -split ':', 2)[1].Trim()
        if ($body -notmatch '^((?:[0-9]{1,9}\s+(?:passed|failed|skipped|pending|todo),\s*)*)(?:([0-9]{1,9}) of )?([0-9]{1,9}) total$') { continue }
        $run = $Matches[2]
        $row = @{ passed = 0; failed = 0; skipped = 0; todo = 0; total = [long]$Matches[3] }
        $seen = @{}
        foreach ($part in [regex]::Matches($Matches[1], '(\d+)\s+(\w+)')) {
            $name = $part.Groups[2].Value
            if ($name -eq 'pending') { $name = 'skipped' }
            if ($seen[$name]) { $row = $null; break }
            $seen[$name] = $true
            $row[$name] = [long]$part.Groups[1].Value
        }
        if (!$row -or $row.passed + $row.failed + $row.skipped + $row.todo -ne $row.total) { continue }
        if ($key -eq 'suites') {
            if ($row.todo -or ($null -ne $run -and [long]$run -ne $row.passed + $row.failed)) { continue }
        } elseif ($null -ne $run) { continue }
        $counts[$key] = $row
    }
    if ($counts.suites -and $counts.tests -and $counts.suites.passed -gt ($counts.tests.passed + $counts.tests.todo)) {
        $counts.tests = $null
    }
    return $counts
}
