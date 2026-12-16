
$ErrorActionPreference = 'Stop'

$path = "prisma\schema.prisma"

if (!(Test-Path $path)) {
    throw "Schema file not found."
}

$content = Get-Content $path -Raw

# Prevent duplicate changes
if ($content -match 'enum\s+JobApplicationStatus' -or
    $content -match 'model\s+JobApplication') {
    throw "Job application schema already exists. No changes made."
}

# Find JobStatus enum, allowing Windows or Unix line endings
$enumPattern = '(?s)enum\s+JobStatus\s*\{\s*DRAFT\s+PUBLISHED\s+PAUSED\s+CLOSED\s+ARCHIVED\s*\}'

$enumMatches = [regex]::Matches($content, $enumPattern)

if ($enumMatches.Count -ne 1) {
    throw "Expected exactly one JobStatus enum. Found $($enumMatches.Count). No changes made."
}

# Find User relation
$userPattern = '(?m)^\s*jobBookmarks\s+JobBookmark\[\]\s*$'
$userMatches = [regex]::Matches($content, $userPattern)

if ($userMatches.Count -ne 1) {
    throw "Expected exactly one User jobBookmarks relation. No changes made."
}

# Find Job relation
$jobPattern = '(?m)^\s*bookmarks\s+JobBookmark\[\]\s*$'
$jobMatches = [regex]::Matches($content, $jobPattern)

if ($jobMatches.Count -ne 1) {
    throw "Expected exactly one Job bookmarks relation. No changes made."
}

# Add enum
$applicationEnum = @'

enum JobApplicationStatus {
  PENDING
  UNDER_REVIEW
  SHORTLISTED
  INTERVIEW
  ACCEPTED
  REJECTED
  WITHDRAWN
}
'@

$enumMatch = $enumMatches[0]
$content = $content.Insert(
    $enumMatch.Index + $enumMatch.Length,
    $applicationEnum
)

# Add User relation
$userMatch = $userMatches[0]
$content = $content.Insert(
    $userMatch.Index + $userMatch.Length,
    "`r`n  jobApplications   JobApplication[]"
)

# Add Job relation
$jobMatch = $jobMatches[0]
$content = $content.Insert(
    $jobMatch.Index + $jobMatch.Length,
    "`r`n  applications   JobApplication[]"
)

# Add JobApplication model
$applicationModel = @'

model JobApplication {
  id     String @id @default(uuid()) @db.Uuid
  userId String @db.Uuid
  jobId  String @db.Uuid

  coverLetter    String?  @db.Text
  proposedBudget Decimal? @db.Decimal(12, 2)
  currency       String?  @db.VarChar(3)

  status JobApplicationStatus @default(PENDING)

  submittedAt DateTime @default(now())
  updatedAt   DateTime @updatedAt
  withdrawnAt DateTime?

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  job  Job  @relation(fields: [jobId], references: [id], onDelete: Cascade)

  @@unique([userId, jobId])
  @@index([jobId, status, submittedAt])
  @@index([userId, submittedAt])
  @@map("job_applications")
}
'@

$content += $applicationModel

# Back up original schema
$backup = "$path.backup-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
Copy-Item $path $backup

# Save changes
Set-Content -Path $path -Value $content -Encoding UTF8

Write-Host ""
Write-Host "SUCCESS: All four schema changes applied." -ForegroundColor Green
Write-Host "Backup: $backup" -ForegroundColor Cyan
