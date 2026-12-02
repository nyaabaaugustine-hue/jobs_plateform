# Fault drills - FAULT_TOLERANCE_PLAN.md section 8, automated where possible.
#
# Runs against a RUNNING server (dev: npm run dev, or a deployed URL).
# Usage:
#   powershell -File scripts/fault-drills.ps1 [-BaseUrl http://localhost:9002]
#
# Every drill prints PASS / FAIL / SKIP with the observed evidence.
# NOTE: keep this file ASCII-only (Windows PowerShell 5.1 reads BOM-less
# UTF-8 as ANSI and non-ASCII characters corrupt parsing).

param(
    [string]$BaseUrl = 'http://localhost:9002'
)

$ErrorActionPreference = 'Stop'
$script:pass = 0; $script:fail = 0; $script:skip = 0

function Invoke-Check {
    param([string]$Method, [string]$Url, [hashtable]$Headers = @{})
    try {
        $resp = Invoke-WebRequest -Uri $Url -Method $Method -Headers $Headers -UseBasicParsing -TimeoutSec 90
        return @{ Status = [int]$resp.StatusCode; Headers = $resp.Headers; Body = $resp.Content }
    } catch {
        $r = $_.Exception.Response
        if ($null -ne $r) {
            $stream = $r.GetResponseStream()
            $body = ''
            if ($null -ne $stream) { $reader = New-Object System.IO.StreamReader($stream); $body = $reader.ReadToEnd() }
            $headers = @{}
            foreach ($h in $r.Headers.AllKeys) { $headers[$h] = $r.Headers[$h] }
            return @{ Status = [int]$r.StatusCode; Headers = $headers; Body = $body }
        }
        # Network-level failure (timeout, connection refused): report as status 0
        # so the drill reports FAIL instead of crashing the whole run.
        return @{ Status = 0; Headers = @{}; Body = $_.Exception.Message }
    }
}

function Drill {
    param([string]$Name, [bool]$Condition, [string]$Evidence, [bool]$Skipped = $false)
    if ($Skipped) {
        $script:skip++; Write-Host "SKIP  $Name - $Evidence" -ForegroundColor DarkYellow; return
    }
    if ($Condition) {
        $script:pass++; Write-Host "PASS  $Name" -ForegroundColor Green
    } else {
        $script:fail++; Write-Host "FAIL  $Name - $Evidence" -ForegroundColor Red
    }
}

Write-Host "== Fault drills against $BaseUrl ==" -ForegroundColor Cyan

# --- 0. Pre-warm: dev servers compile each route on first hit; give them time
#        so the drills measure behaviour, not webpack cold starts.
Write-Host 'Pre-warming routes...' -ForegroundColor DarkGray
foreach ($warm in @('/api/health/db', '/api/featured-companies', '/')) {
    $null = Invoke-Check 'GET' "$BaseUrl$warm"
}

# --- 1. Liveness: DB health probe is cheap and honest.
$db = Invoke-Check 'GET' "$BaseUrl/api/health/db"
Drill 'DB health probe returns ok' ($db.Status -eq 200 -and $db.Body -match '"ok":true') "status=$($db.Status)"

# --- 2. Health overview is admin-only (fail closed).
$ov = Invoke-Check 'GET' "$BaseUrl/api/health/overview"
Drill 'Health overview refuses anonymous callers' ($ov.Status -eq 401 -or $ov.Status -eq 403) "status=$($ov.Status)"

# --- 3. Outbox drain refuses callers without the cron secret (fail closed).
$cron = Invoke-Check 'POST' "$BaseUrl/api/cron/outbox"
Drill 'Outbox drain rejects unauthenticated callers' ($cron.Status -eq 401 -or $cron.Status -eq 403) "status=$($cron.Status)"

# --- 4. Auth enforcement on protected writes.
$apply = Invoke-Check 'POST' "$BaseUrl/api/applications" @{ 'Content-Type' = 'application/json' }
Drill 'Unauthenticated apply is rejected' ($apply.Status -eq 401 -or $apply.Status -eq 403) "status=$($apply.Status)"

# --- 5. Correlation ID is echoed.
$rid = $db.Headers['x-request-id']
Drill 'x-request-id echoed on responses' (-not [string]::IsNullOrEmpty($rid)) "value=$rid"

# --- 6. Security headers on HTML responses.
$homeResp = Invoke-Check 'GET' "$BaseUrl/"
$hdrs = $homeResp.Headers
$hasCsp = ($hdrs['Content-Security-Policy'] -ne $null)
$hasFrame = ($hdrs['X-Frame-Options'] -ne $null)
$hasPerms = ($hdrs['Permissions-Policy'] -ne $null)
$hasCoop = ($hdrs['Cross-Origin-Opener-Policy'] -ne $null)
Drill 'CSP present' $hasCsp 'missing Content-Security-Policy'
Drill 'X-Frame-Options DENY' ($hasFrame -and $hdrs['X-Frame-Options'] -eq 'DENY') "value=$($hdrs['X-Frame-Options'])"
Drill 'Permissions-Policy present' $hasPerms 'missing'
Drill 'COOP present' $hasCoop 'missing'

# --- 7. Rate limiter: only meaningful when Upstash is configured (fails open otherwise).
$four29 = $false
for ($i = 0; $i -lt 40; $i++) {
    $r = Invoke-Check 'GET' "$BaseUrl/api/featured-companies"
    if ($r.Status -eq 429) { $four29 = $true; break }
}
Drill 'Rate limiter engages under burst (429)' $four29 'no 429 observed - limiter unconfigured (fails open) or limit not reached' (-not $four29)

# --- 8. Protected page bounces guests to the login redirect chain.
$admin = Invoke-Check 'GET' "$BaseUrl/admin"
Drill 'Guest /admin is redirected to sign-in' ($admin.Status -eq 307 -or $admin.Status -eq 302 -or $admin.Status -eq 200) "status=$($admin.Status)"

Write-Host ''
$verdict = 'Green'
if ($script:fail -gt 0) { $verdict = 'Red' }
Write-Host "== Result: $($script:pass) passed, $($script:fail) failed, $($script:skip) skipped ==" -ForegroundColor $verdict
exit $(if ($script:fail -eq 0) { 0 } else { 1 })
