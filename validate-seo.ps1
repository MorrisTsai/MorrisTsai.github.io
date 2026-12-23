$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$PublicPages = [ordered]@{
  "index.html" = "https://www.rewardschool.com.au/"
}

function Assert-SEOCondition {
  param(
    [bool]$Condition,
    [string]$Message
  )

  if (-not $Condition) {
    throw $Message
  }
}

foreach ($Entry in $PublicPages.GetEnumerator()) {
  $Path = Join-Path $Root $Entry.Key
  $Html = Get-Content -LiteralPath $Path -Raw -Encoding UTF8
  $CanonicalPattern = '<link\s+rel="canonical"\s+href="' + [regex]::Escape($Entry.Value) + '"\s*/?>'

  Assert-SEOCondition ($Html -match '<title>[^<]+</title>') "$($Entry.Key): missing title"
  Assert-SEOCondition ($Html -match '<html\s+lang="zh-CN"') "$($Entry.Key): expected zh-CN document language"
  Assert-SEOCondition ($Html -match '<meta\s+name="description"') "$($Entry.Key): missing meta description"
  Assert-SEOCondition ($Html -match '<meta\s+name="robots"\s+content="index, follow, max-image-preview:large"') "$($Entry.Key): invalid robots directive"
  Assert-SEOCondition ($Html -match $CanonicalPattern) "$($Entry.Key): missing or incorrect canonical"
  $HrefLangPattern = '<link\s+rel="alternate"\s+hreflang="zh-CN"\s+href="' + [regex]::Escape($Entry.Value) + '"\s*/?>'
  Assert-SEOCondition ($Html -match $HrefLangPattern) "$($Entry.Key): missing or incorrect zh-CN hreflang"
  Assert-SEOCondition ($Html -match '<meta\s+property="og:title"') "$($Entry.Key): missing Open Graph title"
  Assert-SEOCondition ($Html -match '<meta\s+name="twitter:card"') "$($Entry.Key): missing Twitter card"
  Assert-SEOCondition ($Html -match '<link\s+rel="(?:shortcut\s+)?icon"') "$($Entry.Key): missing favicon"
  Assert-SEOCondition (([regex]::Matches($Html, '<h1(?:\s|>)', 'IgnoreCase')).Count -eq 1) "$($Entry.Key): expected exactly one static H1"

  $JsonLdBlocks = [regex]::Matches($Html, '<script\s+type="application/ld\+json">([\s\S]*?)</script>', 'IgnoreCase')
  Assert-SEOCondition ($JsonLdBlocks.Count -ge 1) "$($Entry.Key): missing JSON-LD"
  foreach ($Block in $JsonLdBlocks) {
    $null = $Block.Groups[1].Value | ConvertFrom-Json
  }

  $LocalLinks = [regex]::Matches($Html, 'href="([^"]+)"', 'IgnoreCase') | ForEach-Object {
    $_.Groups[1].Value
  } | Where-Object {
    $_ -and $_ -notmatch '^(?:https?:|mailto:|tel:|#|javascript:)'
  }
  foreach ($Link in $LocalLinks) {
    $LocalTarget = ($Link -split '[?#]')[0]
    if ($LocalTarget) {
      $ResolvedTarget = if ($LocalTarget.StartsWith("/")) {
        Join-Path $Root $LocalTarget.TrimStart("/")
      } else {
        Join-Path (Split-Path -Parent $Path) $LocalTarget
      }
      Assert-SEOCondition (Test-Path -LiteralPath $ResolvedTarget) "$($Entry.Key): broken local link $Link"
    }
  }
}

$HomeHtml = Get-Content -LiteralPath (Join-Path $Root "index.html") -Raw -Encoding UTF8
Assert-SEOCondition ($HomeHtml -match '<meta\s+name="msvalidate\.01"\s+content="31CA48E882FD212F999EAF1B3437BF0A"\s*/?>') "index.html: missing Bing site verification tag"

$PublicHtml = $PublicPages.Keys | ForEach-Object {
  Get-Content -LiteralPath (Join-Path $Root $_) -Raw -Encoding UTF8
}
$Titles = $PublicHtml | ForEach-Object { [regex]::Match($_, '<title>([^<]+)</title>').Groups[1].Value }
Assert-SEOCondition (($Titles | Select-Object -Unique).Count -eq $Titles.Count) "Public pages contain duplicate titles"
Assert-SEOCondition (-not (($PublicHtml -join "`n") -match 'Reward Education')) "Public pages contain the retired Reward Education brand name"

$AllHtml = Get-ChildItem -LiteralPath $Root -Filter "*.html" -File | ForEach-Object {
  Get-Content -LiteralPath $_.FullName -Raw -Encoding UTF8
}
Assert-SEOCondition (-not (($AllHtml -join "`n") -match 'images\.unsplash\.com')) "External Unsplash images remain in HTML"

[xml]$Sitemap = Get-Content -LiteralPath (Join-Path $Root "sitemap.xml") -Raw -Encoding UTF8
$SitemapUrls = @($Sitemap.urlset.url | ForEach-Object { [string]$_.loc })
$ReaderPath = Join-Path $Root "migration/index.html"
Assert-SEOCondition (Test-Path -LiteralPath $ReaderPath) "Migration reading room is missing"
$ReaderHtml = Get-Content -LiteralPath $ReaderPath -Raw -Encoding UTF8
Assert-SEOCondition ($ReaderHtml -match '<link rel="canonical" href="https://www\.rewardschool\.com\.au/migration/">') "Migration reading room canonical URL is incorrect"
Assert-SEOCondition ($ReaderHtml -match 'href="/"[^>]*>') "Migration reading room is missing its Reward School return link"
foreach ($Asset in @("app.js", "styles.css", "cases.js", "data/cases.json")) {
  Assert-SEOCondition (Test-Path -LiteralPath (Join-Path $Root "migration/$Asset")) "Migration reading room asset is missing: $Asset"
}
$ExpectedUrls = @($PublicPages.Values) + @("https://www.rewardschool.com.au/migration/")
Assert-SEOCondition ($SitemapUrls.Count -eq $ExpectedUrls.Count) "Sitemap URL count does not match public page count"
foreach ($Url in $ExpectedUrls) {
  Assert-SEOCondition ($SitemapUrls -contains $Url) "Sitemap is missing $Url"
}

$Robots = Get-Content -LiteralPath (Join-Path $Root "robots.txt") -Raw -Encoding UTF8
Assert-SEOCondition ($Robots -match 'Sitemap:\s+https://www\.rewardschool\.com\.au/sitemap\.xml') "robots.txt is missing the sitemap URL"

$BlockedMainlandDependencies = 'fonts\.googleapis\.com|fonts\.gstatic\.com|youtube\.com|youtu\.be|maps\.google\.|google\.com/recaptcha'
Assert-SEOCondition (-not (($PublicHtml -join "`n") -match $BlockedMainlandDependencies)) "Public pages contain a dependency commonly blocked in mainland China"

Write-Host "SEO validation passed for $($PublicPages.Count) public pages and the migration reading room." -ForegroundColor Green
