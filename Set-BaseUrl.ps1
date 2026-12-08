<#
  Creates manifest.prod.xml with the production hosting address.
  Example:  .\Set-BaseUrl.ps1 -BaseUrl "https://linkcleaner.example.com"
#>
param([Parameter(Mandatory = $true)][string]$BaseUrl)

$BaseUrl = $BaseUrl.TrimEnd('/')
if ($BaseUrl -notmatch '^https://') { throw 'BaseUrl must start with https://' }

$source = Join-Path $PSScriptRoot 'manifest.xml'
$target = Join-Path $PSScriptRoot 'manifest.prod.xml'
(Get-Content $source -Raw -Encoding UTF8).Replace('https://localhost:3000', $BaseUrl) |
  Set-Content $target -Encoding UTF8
Write-Host "Created $target with base URL $BaseUrl"
