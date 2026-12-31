# Windows-only. Store a per-user DPAPI credential outside the repository.
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:USERPROFILE '.noora-studio'
$override = Join-Path $PSScriptRoot '..\..\Noora-Gmail.local'
if (Test-Path -LiteralPath $override) {
    $root = (Get-Content -LiteralPath $override -Raw -Encoding UTF8).Trim()
}
if (!(Test-Path -LiteralPath (Join-Path $root 'lab.json'))) {
    throw 'Start the local Noora lab first.'
}
$root = (Resolve-Path -LiteralPath $root).Path
if (!$root.StartsWith($env:USERPROFILE + '\', [StringComparison]::OrdinalIgnoreCase)) {
    throw 'The lab must be under your Windows profile.'
}
Write-Host "Local Noora gallery: $root"
$email = (Read-Host 'Sending Gmail address').Trim()
if ($email -notmatch '^[a-zA-Z0-9._+-]+@gmail\.com$') { throw 'Enter a Gmail address.' }
$secret = Read-Host '16-letter Google App Password (hidden, NOT the account password)' -AsSecureString
$credential = New-Object System.Management.Automation.PSCredential($email, $secret)
$plain = $credential.GetNetworkCredential().Password.Replace(' ', '')
if ($plain -notmatch '^[a-zA-Z0-9]{16}$') { throw 'Expected a 16-character app password.' }
$secure = ConvertTo-SecureString -AsPlainText -Force -String $plain
$plain = $null
$credential = New-Object System.Management.Automation.PSCredential($email, $secure)
$credential | Export-Clixml -LiteralPath (Join-Path $root 'gmail.xml') -Force
[IO.File]::WriteAllText((Join-Path $root 'gmail-required'), '')
Write-Host 'Saved for this Windows user. No email was sent by setup.'
