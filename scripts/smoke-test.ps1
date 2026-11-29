# End-to-end smoke test: light theme + Neon services.
# Usage: powershell -File scripts/smoke-test.ps1 [-BaseUrl http://localhost:9002]
param(
  [string]$BaseUrl = "http://localhost:9002"
)

$ErrorActionPreference = "Continue"
$results = @()

function Record($name, $ok, $detail) {
  $script:results += [pscustomobject]@{ Check = $name; Result = if ($ok) { "PASS" } else { "FAIL" }; Detail = $detail }
  Write-Output ("[{0}] {1} :: {2}" -f ($(if ($ok) { "PASS" } else { "FAIL" })), $name, $detail)
}

function Wait-Server {
  for ($i = 0; $i -lt 60; $i++) {
    try {
      $r = Invoke-WebRequest -Uri "$BaseUrl/api/health/db" -UseBasicParsing -TimeoutSec 5
      if ($r.StatusCode -eq 200) { return $true }
    } catch { Start-Sleep -Seconds 2 }
  }
  return $false
}

function Get-Status($url, $method = "GET", $body = $null, $headers = @{}) {
  try {
    if ($method -eq "GET") {
      $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 30 -Headers $headers
    } else {
      $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 30 -Method $method -Body $body -Headers $headers -ContentType "application/json"
    }
    return @{ Code = $r.StatusCode; Body = $r.Content }
  } catch {
    $resp = $_.Exception.Response
    if ($resp -and $resp.StatusCode) {
      return @{ Code = [int]$resp.StatusCode; Body = "" }
    }
    return @{ Code = 0; Body = $_.Exception.Message }
  }
}

Write-Output "=== Waiting for server at $BaseUrl ==="
if (-not (Wait-Server)) { Write-Output "SERVER_NOT_READY"; exit 1 }
Write-Output "Server is up."

# --- 1. Light theme first (server-rendered HTML) ---
$homeResp = Get-Status "$BaseUrl/"
$html = [string]$homeResp.Body
$isLight = $html -match '<html[^>]*class="[^"]*\blight\b[^"]*"'
$hasDarkClass = $html -match '<html[^>]*class="[^"]*\bdark\b'
Record "Light theme in server HTML" ($isLight -and -not $hasDarkClass) ("html class=light: " + $isLight + "; html has dark: " + $hasDarkClass)

$ghanaRegions = @("Ahafo", "Ashanti", "Bono", "Bono East", "Central", "Eastern", "Greater Accra", "North East", "Northern", "Oti", "Savannah", "Upper East", "Upper West", "Volta", "Western", "Western North")
$missingRegions = @($ghanaRegions | Where-Object { $html -notmatch [regex]::Escape($_) })
Record "All 16 Ghana regions on homepage" ($missingRegions.Count -eq 0) ("missing: " + ($missingRegions -join ", "))

$unwantedTiles = @()
if ($html -match '>Remote</h3>') { $unwantedTiles += 'Remote' }
if ($html -match '>All locations</h3>') { $unwantedTiles += 'All locations' }
if ($html -match 'Explore everywhere') { $unwantedTiles += 'Explore everywhere' }
Record "No Remote or summary location tiles" ($unwantedTiles.Count -eq 0) ("found: " + ($unwantedTiles -join ", "))

try {
  $cspResp = Invoke-WebRequest -Uri "$BaseUrl/" -UseBasicParsing -TimeoutSec 30
  $csp = [string]$cspResp.Headers['Content-Security-Policy']
} catch {
  $csp = ""
}
Record "Production CSP has no unsafe-eval" ($csp -and $csp -notmatch "'unsafe-eval'") "script-src stays strict in production"

Record "Why Chapel Hill graduation background" ($html -match 'celebration-education-graduation') "graduation image present"
Record "Events & community section background" ($html -match 'hands-young-african-american-male-applicant') "events image present"
Record "Live now logo marquee" ($html -match 'live-rail-track' -and $html -match 'mPharma logo') "animated logo rail present"
Record "Compact company logos in marquee" ($html -match 'c_thumb,w_96,h_96') "square optimized logos present"

$sliderSource = Get-Content -Raw (Join-Path $PSScriptRoot "..\src\components\premium-hero-slider.tsx")
Record "Hero slider auto-advances every 3 seconds" ($sliderSource -match 'SLIDE_DURATION\s*=\s*3000') "SLIDE_DURATION=3000 configured"

$pageSource = Get-Content -Raw (Join-Path $PSScriptRoot "..\src\app\page.tsx")
Record "Salary transparency contact wired into hero" (
  $pageSource -match 'getSiteContact\(SALARY_CONTACT_KEY\)' -and
  $pageSource -match 'salaryContact=\{salaryContact\}'
) "admin-managed contacts passed to the salary slide"

$iconFiles = @(
  "..\src\components\premium-hero-slider.tsx",
  "..\src\components\events-showcase.tsx",
  "..\src\components\hired-notification.tsx",
  "..\src\components\ai-support-widget.tsx",
  "..\src\components\why-choose-us.tsx",
  "..\src\app\blog\page.tsx"
)
$aiGlyphs = @()
foreach ($file in $iconFiles) {
  $source = Get-Content -Raw (Join-Path $PSScriptRoot $file)
  if ($source -match 'Sparkles|Wand2|BrainCircuit') { $aiGlyphs += $file }
}
Record "Professional icons replace AI glyphs" ($aiGlyphs.Count -eq 0) ("AI-glyph files: " + ($aiGlyphs -join ", "))

$companiesResp = Get-Status "$BaseUrl/companies"
$companiesHtml = [string]$companiesResp.Body
$companyIds = @([regex]::Matches($companiesHtml, '/companies/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})') | ForEach-Object { $_.Groups[1].Value } | Select-Object -Unique)
$stanbicHtml = ""
foreach ($companyId in $companyIds) {
  $candidate = Get-Status "$BaseUrl/companies/$companyId"
  if ([string]$candidate.Body -match 'Stanbic Bank') {
    $stanbicHtml = [string]$candidate.Body
    break
  }
}
Record "Stanbic company section visible in light theme" (
  $stanbicHtml -match '<html[^>]*class="[^"]*\blight\b[^"]*"' -and
  $stanbicHtml -match 'Verified employer' -and
  $stanbicHtml -match 'Banking' -and
  $stanbicHtml -match 'Accra, Ghana' -and
  $stanbicHtml -match 'stanbicbank\.com'
) "company header, verified badge and meta rendered in light theme"
Record "Company contact buttons managed in admin" (
  $stanbicHtml -match 'Contact this employer' -and
  $stanbicHtml -match 'mailto:' -and
  $stanbicHtml -match 'wa\.me/'
) "Email and WhatsApp buttons present on company profile"

$loginResp = Get-Status "$BaseUrl/login"
Record "Login graduate showcase image" ($loginResp.Code -eq 200 -and [string]$loginResp.Body -match "celebration-education-graduation") ("HTTP " + $loginResp.Code)
$registerResp = Get-Status "$BaseUrl/register"
Record "Register applicant showcase image" ($registerResp.Code -eq 200 -and [string]$registerResp.Body -match "hands-young-african-american-male-applicant") ("HTTP " + $registerResp.Code)
$waIcon = Get-Status "$BaseUrl/whatsapp-channel-icon.png"
Record "WhatsApp notice icon asset" ($waIcon.Code -eq 200) ("HTTP " + $waIcon.Code)

# Theme provider defaults to light; manual theme switching stays available.
$forced = $html -match 'forcedTheme' -or (Get-Content -Raw (Join-Path $PSScriptRoot "..\src\app\providers.tsx")) -match 'defaultTheme="light"'
Record "defaultTheme=light configured" ([bool]$forced) ("defaultTheme light found: " + [bool]$forced)

# --- 2. Neon Postgres ---
$h = Get-Status "$BaseUrl/api/health/db"
$hBody = [string]$h.Body
Record "GET /api/health/db" ($h.Code -eq 200 -and $hBody -match '"driver":"postgres"') ("HTTP " + $h.Code + " " + $hBody.Substring(0, [Math]::Min(160, $hBody.Length)))

# --- 3. Services status ---
$s = Get-Status "$BaseUrl/api/services/status"
$sBody = [string]$s.Body
Record "GET /api/services/status" ($s.Code -eq 200) ("HTTP " + $s.Code + " " + $sBody.Substring(0, [Math]::Min(300, $sBody.Length)))

# --- 4. Jobs feed ---
$j = Get-Status "$BaseUrl/api/jobs?limit=2"
Record "GET /api/jobs?limit=2" ($j.Code -eq 200) ("HTTP " + $j.Code)

# --- 5. Neon Functions ---
$f = Get-Status "$BaseUrl/api/neon/functions/hello"
$fBody = [string]$f.Body
Record "GET /api/neon/functions/hello" ($f.Code -eq 200 -and $fBody -match "Hello") ("HTTP " + $f.Code + " " + $fBody.Substring(0, [Math]::Min(120, $fBody.Length)))

# --- 6. Neon Realtime (sealed capability) ---
$rt = Get-Status "$BaseUrl/api/neon/realtime?limit=3"
$rtBody = [string]$rt.Body
Record "GET /api/neon/realtime" ($rt.Code -eq 200 -and $rtBody.Length -gt 50) ("HTTP " + $rt.Code + ", capability chars: " + $rtBody.Length)

# --- 7. Neon Object Storage: anonymous uploads must be rejected (401) ---
# The route requires an authenticated `storage:write` capability; anonymous
# upload/download/delete must never reach the bucket. The happy-path
# upload/presign/delete flow needs a real Neon Auth token and is not run here.
$boundary = [System.Guid]::NewGuid().ToString()
$payload = "smoke-test $([DateTime]::Now.ToString('o'))"
$lf = "`r`n"
$mp = "--$boundary$lf" +
      "Content-Disposition: form-data; name=`"file`"; filename=`"smoke.txt`"$lf" +
      "Content-Type: text/plain$lf$lf" +
      "$payload$lf" +
      "--$boundary--$lf"
$bytes = [System.Text.Encoding]::UTF8.GetBytes($mp)
try {
  $up = Invoke-WebRequest -Uri "$BaseUrl/api/neon/storage" -Method POST -Body $bytes -ContentType "multipart/form-data; boundary=$boundary" -UseBasicParsing -TimeoutSec 30
  $upCode = $up.StatusCode; $upBody = $up.Content
} catch {
  $resp = $_.Exception.Response
  $upCode = if ($resp) { [int]$resp.StatusCode } else { 0 }; $upBody = $_.Exception.Message
}
Record "POST /api/neon/storage (no token) -> 401" ($upCode -eq 401) ("HTTP " + $upCode)

# --- 8. Auth: missing / invalid tokens must 401 ---
$me = Get-Status "$BaseUrl/api/users/me"
Record "GET /api/users/me (no token) -> 401" ($me.Code -eq 401) ("HTTP " + $me.Code)

$sync = Get-Status "$BaseUrl/api/users/sync" -Method POST -Body (@{ email = "x@y.z" } | ConvertTo-Json)
Record "POST /api/users/sync (no token) -> 401" ($sync.Code -eq 401) ("HTTP " + $sync.Code)

$av = Get-Status "$BaseUrl/api/neon/auth/verify"
Record "GET /api/neon/auth/verify (no token) -> 401" ($av.Code -eq 401) ("HTTP " + $av.Code)

$av2 = Get-Status "$BaseUrl/api/neon/auth/verify" -Headers @{ Authorization = "Bearer not-a-real-jwt" }
Record "GET /api/neon/auth/verify (bad token) -> 401" ($av2.Code -eq 401) ("HTTP " + $av2.Code)

# --- 9. DUMMY migration: database-backed pages ---
foreach ($page in @("/", "/about", "/opportunities", "/browse-candidates", "/events")) {
  $pageResp = Get-Status "$BaseUrl$page"
  Record "GET $page (DB-backed page)" ($pageResp.Code -eq 200) ("HTTP " + $pageResp.Code)
}

$missingCandidate = [guid]::NewGuid().ToString()
$cp = Get-Status "$BaseUrl/candidate-profile/$missingCandidate"
Record "GET /candidate-profile/<missing-uuid> -> 404" ($cp.Code -eq 404) ("HTTP " + $cp.Code)

$fc = Get-Status "$BaseUrl/api/featured-companies"
Record "GET /api/featured-companies" ($fc.Code -eq 200 -and $fc.Body -match '"companies"') ("HTTP " + $fc.Code)

# --- 10. New protected APIs introduced by the DUMMY migration ---
$msg = Get-Status "$BaseUrl/api/messages"
Record "GET /api/messages (no token) -> 401" ($msg.Code -eq 401) ("HTTP " + $msg.Code)

$team = Get-Status "$BaseUrl/api/employer/team"
Record "GET /api/employer/team (no token) -> 401" ($team.Code -eq 401) ("HTTP " + $team.Code)

$mine = Get-Status "$BaseUrl/api/blog?scope=mine"
Record "GET /api/blog?scope=mine (no token) -> 401" ($mine.Code -eq 401) ("HTTP " + $mine.Code)

# --- Summary ---
$pass = @($results | Where-Object { $_.Result -eq "PASS" }).Count
$fail = @($results | Where-Object { $_.Result -eq "FAIL" }).Count
Write-Output ""
Write-Output ("=== SUMMARY: {0} passed, {1} failed ===" -f $pass, $fail)
$results | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
if ($fail -gt 0) { exit 1 } else { exit 0 }
