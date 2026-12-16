
$ErrorActionPreference = 'Stop'

$path = "prisma\schema.prisma"

$content = [System.IO.File]::ReadAllText(
    (Resolve-Path $path).Path
)

# Remove UTF-8 BOM if present
$content = $content.TrimStart([char]0xFEFF)

# 1. Repair the corrupted User relation
$badUserPattern = '(?m)^\s*jobApplications\s+JobApplication\[\]\s*Review\[\]\s+@relation\("OrganizationReviewModerator"\)\s*$'

if ([regex]::Matches($content, $badUserPattern).Count -ne 1) {
    throw "Could not identify the corrupted User relation safely. No changes made."
}

$content = [regex]::Replace(
    $content,
    $badUserPattern,
    '  moderatedOrganizationReviews OrganizationReview[] @relation("OrganizationReviewModerator")'
)

# 2. Add the correct User application relation
if ([regex]::Matches($content, '(?m)^\s*jobBookmarks\s+JobBookmark\[\]\s*$').Count -ne 1) {
    throw "Could not find User jobBookmarks relation. No changes made."
}

$content = [regex]::Replace(
    $content,
    '(?m)^(\s*jobBookmarks\s+JobBookmark\[\]\s*)$',
    '$1' + "`r`n  jobApplications   JobApplication[]"
)

# 3. Repair the corrupted Job createdBy relation
$badJobPattern = '(?s)createdBy\s*\r?\n\s*applications\s+JobApplication\[\]\s+User\s+@relation\("JobCreator",\s*fields:\s*\[createdById\],\s*references:\s*\[id\],\s*onDelete:\s*Restrict\)'

if ([regex]::Matches($content, $badJobPattern).Count -ne 1) {
    throw "Could not identify the corrupted Job createdBy relation safely. No changes made."
}

$content = [regex]::Replace(
    $content,
    $badJobPattern,
    'createdBy User @relation("JobCreator", fields: [createdById], references: [id], onDelete: Restrict)'
)

# 4. Add the correct Job applications relation
if ([regex]::Matches($content, '(?m)^\s*bookmarks\s+JobBookmark\[\]\s*$').Count -ne 1) {
    throw "Could not find Job bookmarks relation. No changes made."
}

$content = [regex]::Replace(
    $content,
    '(?m)^(\s*bookmarks\s+JobBookmark\[\]\s*)$',
    '$1' + "`r`n  applications   JobApplication[]"
)

# Verify expected relations and model
if ($content -notmatch '(?m)^\s*jobApplications\s+JobApplication\[\]') {
    throw "User application relation verification failed."
}

if ($content -notmatch '(?m)^\s*applications\s+JobApplication\[\]') {
    throw "Job application relation verification failed."
}

if ($content -notmatch '(?m)^model JobApplication\s*\{') {
    throw "JobApplication model is missing."
}

# Backup the current schema before repair
$backup = "$path.repair-backup-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
Copy-Item $path $backup

# Save without BOM
$encoding = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText(
    (Resolve-Path $path).Path,
    $content,
    $encoding
)

Write-Host ""
Write-Host "SUCCESS: Schema repair completed." -ForegroundColor Green
Write-Host "Backup: $backup" -ForegroundColor Cyan
