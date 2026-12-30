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
        Details = ($Details -replace "`r?`n", "`n").Trim()
    })
}

function Invoke-Check {
    param(
        [string]$Name,
        [string]$File,
        [string[]]$Arguments
    )
    try {
        $output = & $File @Arguments 2>&1
        $exitCode = $LASTEXITCODE
        $details = ($output | Out-String).Trim()
        if ($exitCode -eq 0) {
            Add-Result $Name "PASS" $details
        } else {
            Add-Result $Name "FAIL" "Exit code: $exitCode`n$details"
        }
    } catch {
        Add-Result $Name "ERROR" $_.Exception.ToString()
    }
}

Push-Location $ProjectPath
try {
    # Make Git Bash discoverable by Python subprocesses in this PowerShell process.
    $bashCandidates = @(
        "C:\Program Files\Git\bin\bash.exe",
        "C:\Program Files\Git\usr\bin\bash.exe"
    )
    $bash = $bashCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if ($bash) {
        $gitBin = Split-Path -Parent $bash
        if (($env:PATH -split ';') -notcontains $gitBin) {
            $env:PATH = "$gitBin;$env:PATH"
        }
    } else {
        $bashCommand = Get-Command bash -ErrorAction SilentlyContinue
        if ($bashCommand) { $bash = $bashCommand.Source }
    }

    "SPORTLINK READ-ONLY AUDIT (v2)" | Set-Content -LiteralPath $ReportPath -Encoding UTF8
    "Project: $ProjectPath" | Add-Content -LiteralPath $ReportPath -Encoding UTF8
    "Date: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" | Add-Content -LiteralPath $ReportPath -Encoding UTF8
    "No database migrations, seeds, commits, pushes, or source edits are performed." |
        Add-Content -LiteralPath $ReportPath -Encoding UTF8

    Write-Host "`nSPORTLINK audit v2 started..." -ForegroundColor Cyan

    # Stdlib tests; Git Bash is added to PATH above so their bash -n subprocess can run.
    if (Test-Path ".\backend\tests\test_production_infra_stdlib.py") {
        Invoke-Check "Production infrastructure unit tests" "python" `
            @("-m", "unittest", "backend.tests.test_production_infra_stdlib", "-v")
    } else {
        Add-Result "Production infrastructure unit tests" "SKIP" "Test file not found."
    }

    # Django check only when Django is installed in the selected Python environment.
    $djangoPython = $null
    $venvPython = Join-Path $ProjectPath "backend\.venv\Scripts\python.exe"
    if (Test-Path -LiteralPath $venvPython) {
        $djangoPython = $venvPython
    } else {
        $probe = & python -c "import django; print(django.get_version())" 2>&1
        if ($LASTEXITCODE -eq 0) { $djangoPython = (Get-Command python).Source }
    }

    if ($djangoPython) {
        Invoke-Check "Django system check" $djangoPython @(".\backend\manage.py", "check")
    } else {
        Add-Result "Django system check" "SKIP" "Django is not installed in the ZIP folder's Python environment. No packages were installed."
    }

    foreach ($shellFile in @(
        ".\deploy\backup-postgres.sh.example",
        ".\deploy\cleanup-expired-sessions.sh.example"
    )) {
        if (-not (Test-Path $shellFile)) {
            Add-Result "Bash syntax: $shellFile" "SKIP" "File not found."
        } elseif (-not $bash) {
            Add-Result "Bash syntax: $shellFile" "SKIP" "Bash not found."
        } else {
            Invoke-Check "Bash syntax: $shellFile" $bash @("-n", $shellFile)
        }
    }

    if ($BuildFrontend) {
        if (-not (Test-Path ".\package.json")) {
            Add-Result "Frontend build" "SKIP" "package.json not found."
        } elseif (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
            Add-Result "Frontend build" "SKIP" "npm.cmd not found."
        } else {
            Invoke-Check "Frontend production build" "npm.cmd" @("run", "build")
        }
    } else {
        Add-Result "Frontend production build" "SKIP" "Not run by default; use -BuildFrontend to build (writes dist/)."
    }

    if (Test-Path ".\.git") {
        Invoke-Check "Git working tree status" "git" @("status", "--short", "--branch")
    } else {
        Add-Result "Git working tree status" "SKIP" "No .git directory; expected for an exported ZIP."
    }

    "`nDETAILED RESULTS" | Add-Content -LiteralPath $ReportPath -Encoding UTF8
    foreach ($result in $Results) {
        "`n[$($result.Status)] $($result.Check)" | Add-Content -LiteralPath $ReportPath -Encoding UTF8
        if ($result.Details) {
            $result.Details | Add-Content -LiteralPath $ReportPath -Encoding UTF8
        }
    }

    $pass = @($Results | Where-Object Status -eq "PASS").Count
    $fail = @($Results | Where-Object Status -eq "FAIL").Count
    $errorCount = @($Results | Where-Object Status -eq "ERROR").Count
    $skip = @($Results | Where-Object Status -eq "SKIP").Count
    "`nSUMMARY: PASS=$pass FAIL=$fail ERROR=$errorCount SKIP=$skip" |
        Add-Content -LiteralPath $ReportPath -Encoding UTF8

    Write-Host "`nAudit summary: PASS=$pass FAIL=$fail ERROR=$errorCount SKIP=$skip" -ForegroundColor Cyan
    Write-Host "Full report: $ReportPath" -ForegroundColor Green
    Get-Content -LiteralPath $ReportPath
}
finally {
    Pop-Location
}
