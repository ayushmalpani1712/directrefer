param(
  [string]$OutDir = (Join-Path $HOME "Documents\DirectRefer-backups\$(Get-Date -Format 'yyyy-MM-dd-HHmm')")
)

$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

Write-Host "Backing up the linked Supabase project to $OutDir"
npx --no-install supabase db dump --linked --role-only -f (Join-Path $OutDir 'roles.sql')
if (-not $?) { throw 'Role dump failed' }
npx --no-install supabase db dump --linked -f (Join-Path $OutDir 'schema.sql')
if (-not $?) { throw 'Schema dump failed' }
npx --no-install supabase db dump --linked --data-only --use-copy -f (Join-Path $OutDir 'data.sql')
if (-not $?) { throw 'Data dump failed' }

Get-ChildItem $OutDir | Select-Object Name, Length
Write-Host 'Done. Keep this folder private: data.sql contains user emails and profiles.'
Write-Host 'Storage files (resumes, avatars, ID cards) are not included; download them from the Supabase dashboard if needed.'
