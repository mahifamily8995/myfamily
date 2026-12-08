# Publishes your latest code to https://app.valviyazh.tech
# (pushes to GitHub, then the VPS pulls, rebuilds and restarts the app).
#
# Usage (VS Code terminal, after committing your changes):
#   .\scripts\deploy.ps1

$Vps = "root@179.197.242.209"
$Key = "$env:USERPROFILE\.ssh\valviyazh_home"

Write-Host "1/2 Pushing to GitHub..." -ForegroundColor DarkYellow
git push origin main
if ($LASTEXITCODE -ne 0) { Write-Host "git push failed - fix that first." -ForegroundColor Red; exit 1 }

Write-Host "2/2 Building and restarting on the VPS (about 1 minute)..." -ForegroundColor DarkYellow
ssh -i $Key -o BatchMode=yes $Vps "/docker/valviyazh-app/deploy.sh"
if ($LASTEXITCODE -eq 0) { Write-Host "Live at https://app.valviyazh.tech" -ForegroundColor Green }
else { Write-Host "Deploy failed - the previous version is still running." -ForegroundColor Red; exit 1 }
