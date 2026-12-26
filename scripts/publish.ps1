#Requires -Version 7.4
[CmdletBinding()]
param([switch]$Apply)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$target = 'pve-02'
$root = '/opt/forklift-training'
$sshOptions = @('-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15')
Push-Location (Join-Path $PSScriptRoot '..')
try {
    $sha = git rev-parse HEAD
    $parts = [ordered]@{backend='backend'; frontend='frontend'}
    $tags = @()
    Write-Host "FL production -> ${target}:$root | HEAD $sha (committed files only)"
    foreach ($part in $parts.Keys) {
        $tree = git rev-parse "${sha}:$($parts[$part])"
        $tags += $tree
        Write-Host "forklift-${part}:$tree"
    }
    if (!$Apply) {
        Write-Host 'Preview only. Use -Apply to publish the current origin/master commit.'
        return
    }
    function Assert-ReleaseHead {
        git fetch origin master
        if ((git rev-parse FETCH_HEAD) -ne $sha) { throw 'HEAD must match origin/master.' }
    }
    Assert-ReleaseHead
    ssh @sshOptions $target "cd $root && test -s production.env.sh && docker info >/dev/null && docker compose version && command -v flock"
    $i = 0
    foreach ($part in $parts.Keys) {
        $path = $parts[$part]
        $image = "forklift-${part}:$($tags[$i++])"
        $inspect = "docker image inspect --format '{{.Id}}' $image"
        $loaded = ssh @sshOptions $target "$inspect 2>/dev/null || true"
        if ($loaded -match '^sha256:[0-9a-f]{64}$') {
            Write-Host "Already on server: $image"
            continue
        }
        $build = 'set -eu; tmp=$(mktemp -d); trap ''rm -rf "$tmp"'' EXIT; tar -xf - -C "$tmp"; docker build --platform linux/amd64 -t "$1" "$tmp/$2"'
        git archive $sha $path | wsl.exe --exec bash -c $build -- $image $path
        $id = wsl.exe --exec docker image inspect --format '{{.Id}}' $image
        wsl.exe --exec bash -o pipefail -c 'docker save "$1" | gzip -1' -- $image |
            ssh @sshOptions $target 'docker load'
        $loaded = ssh @sshOptions $target $inspect
        if (!$id -or $loaded -ne $id) { throw "Image mismatch for $image" }
    }
    Assert-ReleaseHead
    $files = @('deploy/*.py','deploy/docker-compose.*.yml','deploy/env.defaults',
               'deploy/systemd','deploy/forklift-watchdog.sh','deploy/production.sh')
    $remote = "cd $root && flock -n .publish.lock bash -ec 'tar -xf - && bash deploy/production.sh $sha $tags'"
    git archive $sha -- @files ':(exclude)deploy/tests' | ssh @sshOptions $target $remote
} finally {
    Pop-Location
}
