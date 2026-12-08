# Runs a .sql file on the VALVIYAZH database on your VPS.
# A backup is taken first, and the script stops at the first error.
#
# Usage (VS Code terminal):
#   .\scripts\run-sql.ps1 supabase\migrations\009_my_change.sql

param([Parameter(Mandatory = $true)][string]$File)

$Vps = "root@179.197.242.209"
$Key = "$env:USERPROFILE\.ssh\valviyazh_home"

if (-not (Test-Path $File)) { Write-Host "File not found: $File" -ForegroundColor Red; exit 1 }
$name = Split-Path $File -Leaf

Write-Host "1/3 Backing up the database first..." -ForegroundColor DarkYellow
ssh -i $Key -o BatchMode=yes $Vps "/root/backup-valviyazh.sh && ls -t /root/backups/*.dump | head -1"

Write-Host "2/3 Uploading $name..." -ForegroundColor DarkYellow
scp -i $Key -o BatchMode=yes -q $File "${Vps}:/tmp/$name"

Write-Host "3/3 Running $name..." -ForegroundColor DarkYellow
ssh -i $Key -o BatchMode=yes $Vps "docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -X < /tmp/$name; rc=`$?; rm -f /tmp/$name; exit `$rc"
if ($LASTEXITCODE -eq 0) { Write-Host "Done - $name ran successfully." -ForegroundColor Green }
else { Write-Host "Stopped with an error (nothing after the error was run). The backup above can restore the database." -ForegroundColor Red; exit 1 }
