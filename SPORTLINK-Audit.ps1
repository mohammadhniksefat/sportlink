[CmdletBinding()]
param(
    [string]$ProjectPath = (Get-Location).Path,
    [switch]$BuildFrontend
)

$ErrorActionPreference = "Continue"
$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
$Timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$ReportPath = Join-Path $env:TEMP "SPORTLINK-Audit-$Timestamp.txt"
$Results = New-Object System.Collections.Generic.List[object]

function Add-Result {
    param([string]$Name, [string]$Status, [string]$Details)
    $script:Results.Add([pscustomobject]@{
        Check = $Name
        Status = $Status
        Details = ($Details -replace "`r?`n", " | ").Trim()
    })
}

function Invoke-Check {
    param(
        [string]$Name,
        [string]$File,
        [string[]]$Arguments,
        [string]$WorkingDirectory
    )

    if (-not (Get-Command $File -ErrorAction SilentlyContinue)) {
        Add-Result $Name "SKIP" "$File is not available in PATH."
        return
    }

    try {
        $output = & $File @Arguments 2>&1
        $exitCode = $LASTEXITCODE
        $details = ($output | Out-String).Trim()
        if ($exitCode -eq 0) {
            Add-Result $Name "PASS" $details
        } else {
            Add-Result $Name "FAIL" "Exit code: $exitCode. $details"
        }
    } catch {
        Add-Result $Name "ERROR" $_.Exception.Message
    }
}

Push-Location $ProjectPath
try {
    "SPORTLINK READ-ONLY AUDIT" | Set-Content -LiteralPath $ReportPath -Encoding UTF8
    "Project: $ProjectPath" | Add-Content -LiteralPath $ReportPath -Encoding UTF8
    "Date: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" | Add-Content -LiteralPath $ReportPath -Encoding UTF8
    "No database migrations, seeds, commits, pushes, or source edits are performed." |
        Add-Content -LiteralPath $ReportPath -Encoding UTF8

    Write-Host "`nSPORTLINK audit started..." -ForegroundColor Cyan

    # Python regression test supplied with the AI Studio ZIP.
    if (Test-Path ".\backend\tests\test_production_infra_stdlib.py") {
        Invoke-Check "Production infrastructure unit tests" "python" `
            @("-m", "unittest", "backend.tests.test_production_infra_stdlib", "-v") $ProjectPath
    } else {
        Add-Result "Production infrastructure unit tests" "SKIP" "Test file not found."
    }

    # Django system checks: no migrations or seed commands are run.
    if ((Test-Path ".\backend\manage.py") -and (Test-Path ".\backend\.venv\Scripts\python.exe")) {
        Invoke-Check "Django system check" ".\backend\.venv\Scripts\python.exe" `
            @(".\backend\manage.py", "check") $ProjectPath
    } elseif (Test-Path ".\backend\manage.py") {
        Invoke-Check "Django system check" "python" `
            @(".\backend\manage.py", "check") $ProjectPath
    } else {
        Add-Result "Django system check" "SKIP" "backend/manage.py not found."
    }

    # Shell syntax checks, each file separately.
    $bashCandidates = @(
        "C:\Program Files\Git\bin\bash.exe",
        "C:\Program Files\Git\usr\bin\bash.exe"
    )
    $bash = $bashCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if (-not $bash) {
        $cmd = Get-Command bash -ErrorAction SilentlyContinue
        if ($cmd) { $bash = $cmd.Source }
    }

    foreach ($shellFile in @(
        ".\deploy\backup-postgres.sh.example",
        ".\deploy\cleanup-expired-sessions.sh.example"
    )) {
        if (-not (Test-Path $shellFile)) {
            Add-Result "Bash syntax: $shellFile" "SKIP" "File not found."
        } elseif (-not $bash) {
            Add-Result "Bash syntax: $shellFile" "SKIP" "Bash not found. Install Git for Windows or add bash to PATH."
        } else {
            Invoke-Check "Bash syntax: $shellFile" $bash @("-n", $shellFile) $ProjectPath
        }
    }

    # Optional frontend production build. It may create/update dist; off by default.
    if ($BuildFrontend) {
        if (-not (Test-Path ".\package.json")) {
            Add-Result "Frontend build" "SKIP" "package.json not found."
        } elseif (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
            Add-Result "Frontend build" "SKIP" "npm.cmd not found."
        } else {
            Invoke-Check "Frontend production build" "npm.cmd" @("run", "build") $ProjectPath
        }
    } else {
        Add-Result "Frontend production build" "SKIP" "Not run by default. Re-run with -BuildFrontend to build; this writes dist/."
    }

    # Report repository state without changing it.
    if (Test-Path ".\.git") {
        Invoke-Check "Git working tree status" "git" @("status", "--short", "--branch") $ProjectPath
    } else {
        Add-Result "Git working tree status" "SKIP" "This folder has no .git directory (expected for an exported ZIP)."
    }

    "`nRESULTS" | Add-Content -LiteralPath $ReportPath -Encoding UTF8
    $Results | Format-Table -AutoSize | Out-String -Width 240 |
        Add-Content -LiteralPath $ReportPath -Encoding UTF8

    $pass = @($Results | Where-Object Status -eq "PASS").Count
    $fail = @($Results | Where-Object Status -eq "FAIL").Count
    $errorCount = @($Results | Where-Object Status -eq "ERROR").Count
    $skip = @($Results | Where-Object Status -eq "SKIP").Count

    "`nSUMMARY: PASS=$pass FAIL=$fail ERROR=$errorCount SKIP=$skip" |
        Add-Content -LiteralPath $ReportPath -Encoding UTF8

    Write-Host "`nAudit summary: PASS=$pass FAIL=$fail ERROR=$errorCount SKIP=$skip" -ForegroundColor Cyan
    Write-Host "Report saved to: $ReportPath" -ForegroundColor Green
    Write-Host "`nImportant: this is an automated preliminary audit, not a production-readiness certification."
    Get-Content -LiteralPath $ReportPath
}
finally {
    Pop-Location
}
