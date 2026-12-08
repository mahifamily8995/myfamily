# Opens your private Supabase Studio (dashboard + SQL editor) for VALVIYAZH.
# It is NOT on the internet: this script creates a secure SSH tunnel to the VPS.
#
# Run in the VS Code terminal:   .\scripts\studio.ps1
# Then open http://localhost:8000 in your browser.
# Keep this window open while you use Studio; press Ctrl+C to close the tunnel.

$Vps = "root@179.197.242.209"
$Key = "$env:USERPROFILE\.ssh\valviyazh_vps"

Write-Host "Fetching your Studio login (shown only here, in your terminal)..." -ForegroundColor DarkYellow
$creds = ssh -i $Key -o BatchMode=yes $Vps "grep -E '^DASHBOARD_(USERNAME|PASSWORD)=' /docker/valviyazh-supabase/.env"
$creds | ForEach-Object { Write-Host "  $_" -ForegroundColor Yellow }

Write-Host ""
Write-Host "Studio: open http://localhost:8000 and log in with the details above." -ForegroundColor Green
Write-Host "SQL:    in Studio, use 'SQL Editor' (left menu) to run scripts."
Write-Host "Press Ctrl+C here to close the tunnel when you are done." -ForegroundColor DarkGray
Start-Process "http://localhost:8000"
ssh -i $Key -N -L 8000:127.0.0.1:8000 $Vps
