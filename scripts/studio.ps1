# Opens your private Supabase Studio (dashboard + SQL editor) for VALVIYAZH.
# It is NOT on the internet: this script creates a secure SSH tunnel to the VPS.
#
# Run in the VS Code terminal:
#   powershell -ExecutionPolicy Bypass -File .\scripts\studio.ps1
# Keep this window open while you use Studio; press Ctrl+C to close the tunnel.

$Vps = "root@179.197.242.209"
$Key = "$env:USERPROFILE\.ssh\valviyazh_home"

function Test-LocalPort([int]$Port) {
  $c = New-Object Net.Sockets.TcpClient
  try { $c.Connect("127.0.0.1", $Port); return $true } catch { return $false } finally { $c.Close() }
}

if (-not (Get-Command ssh -ErrorAction SilentlyContinue)) {
  Write-Host "The 'ssh' command was not found. Install 'OpenSSH Client' (Settings > Apps > Optional features)." -ForegroundColor Red
  exit 1
}
if (-not (Test-Path $Key)) { Write-Host "SSH key not found: $Key" -ForegroundColor Red; exit 1 }

# Pick a free local port (8000 might be used by another app)
$Port = 8000..8010 | Where-Object { -not (Test-LocalPort $_) } | Select-Object -First 1
if (-not $Port) { Write-Host "Ports 8000-8010 are all busy. Close another app and try again." -ForegroundColor Red; exit 1 }

Write-Host "Fetching your Studio login (shown only here, in your terminal)..." -ForegroundColor DarkYellow
$creds = ssh -i $Key -o BatchMode=yes -o ConnectTimeout=15 $Vps "grep -E '^DASHBOARD_(USERNAME|PASSWORD)=' /docker/valviyazh-supabase/.env"
if ($LASTEXITCODE -ne 0) { Write-Host "Could not connect to the VPS. Check your internet connection." -ForegroundColor Red; exit 1 }
$creds | ForEach-Object { Write-Host "  $_" -ForegroundColor Yellow }

Write-Host "Opening the secure tunnel on port $Port..." -ForegroundColor DarkYellow
$tunnel = Start-Process ssh -NoNewWindow -PassThru -ArgumentList @(
  "-i", $Key, "-N", "-o", "BatchMode=yes", "-o", "ExitOnForwardFailure=yes", "-o", "ServerAliveInterval=30",
  "-L", "${Port}:127.0.0.1:8000", $Vps
)

# Wait until the tunnel is really listening (up to 20 seconds)
$ready = $false
for ($i = 0; $i -lt 40; $i++) {
  Start-Sleep -Milliseconds 500
  if ($tunnel.HasExited) { break }
  if (Test-LocalPort $Port) { $ready = $true; break }
}
if (-not $ready) {
  Write-Host "The tunnel did not start. Please try again." -ForegroundColor Red
  if (-not $tunnel.HasExited) { Stop-Process -Id $tunnel.Id -Force }
  exit 1
}

$url = "http://localhost:$Port"
Write-Host ""
Write-Host "Studio is ready: $url  (log in with the username/password above)" -ForegroundColor Green
Write-Host "Use 'SQL Editor' in the left menu to run SQL. Press Ctrl+C here to close the tunnel." -ForegroundColor DarkGray
Start-Process $url

try { Wait-Process -Id $tunnel.Id }
finally { if (-not $tunnel.HasExited) { Stop-Process -Id $tunnel.Id -Force }; Write-Host "Tunnel closed." -ForegroundColor DarkGray }
