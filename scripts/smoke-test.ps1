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

# Theme provider forces light (client-side guard)
$forced = $html -match 'forcedTheme' -or (Get-Content -Raw (Join-Path $PSScriptRoot "..\src\app\providers.tsx")) -match 'forcedTheme="light"'
Record "forcedTheme=light configured" ([bool]$forced) ("forcedTheme found: " + [bool]$forced)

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

# --- 7. Neon Object Storage upload / download / delete ---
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
$upOk = $upCode -eq 200
Record "POST /api/neon/storage (upload)" $upOk ("HTTP " + $upCode)

if ($upOk) {
  $key = $null
  try { $key = ([regex]::Match($upBody, '"key"\s*:\s*"([^"]+)"')).Groups[1].Value } catch {}
  if (-not $key) {
    try { $key = ([regex]::Match($upBody, '"url"\s*:\s*"([^"]+)"')).Groups[1].Value } catch {}
  }
  if ($key) {
    $dlUrl = $BaseUrl + "/api/neon/storage?key=" + [uri]::EscapeDataString($key)
    $dl = Get-Status $dlUrl
    Record "GET /api/neon/storage?key=... (presign)" ($dl.Code -eq 200) ("HTTP " + $dl.Code)
    $del = Get-Status $dlUrl -Method DELETE
    Record "DELETE /api/neon/storage?key=..." ($del.Code -eq 200) ("HTTP " + $del.Code)
  } else {
    Record "Storage key parsed" $false ("could not parse key from: " + $upBody.Substring(0, [Math]::Min(160, $upBody.Length)))
  }
}

# --- 8. Auth: missing / invalid tokens must 401 ---
$me = Get-Status "$BaseUrl/api/users/me"
Record "GET /api/users/me (no token) -> 401" ($me.Code -eq 401) ("HTTP " + $me.Code)

$sync = Get-Status "$BaseUrl/api/users/sync" -Method POST -Body (@{ email = "x@y.z" } | ConvertTo-Json)
Record "POST /api/users/sync (no token) -> 401" ($sync.Code -eq 401) ("HTTP " + $sync.Code)

$av = Get-Status "$BaseUrl/api/neon/auth/verify"
Record "GET /api/neon/auth/verify (no token) -> 401" ($av.Code -eq 401) ("HTTP " + $av.Code)

$av2 = Get-Status "$BaseUrl/api/neon/auth/verify" -Headers @{ Authorization = "Bearer not-a-real-jwt" }
Record "GET /api/neon/auth/verify (bad token) -> 401" ($av2.Code -eq 401) ("HTTP " + $av2.Code)

# --- Summary ---
$pass = @($results | Where-Object { $_.Result -eq "PASS" }).Count
$fail = @($results | Where-Object { $_.Result -eq "FAIL" }).Count
Write-Output ""
Write-Output ("=== SUMMARY: {0} passed, {1} failed ===" -f $pass, $fail)
$results | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
if ($fail -gt 0) { exit 1 } else { exit 0 }
