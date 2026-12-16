
$ErrorActionPreference = "Stop"

$path = "prisma\schema.prisma"

if (!(Test-Path $path)) {
    throw "Prisma schema not found."
}

$content = Get-Content $path -Raw

if ($content -match 'enum JobStatus' -or $content -match 'model Job\s*\{') {
    throw "Job schema additions already exist. Stopping to prevent duplicates."
}

Copy-Item $path "$path.phase3-backup" -Force

# 1. Extend OrganizationActivityAction
$activityPattern = '(?s)enum OrganizationActivityAction\s*\{.*?\}'
$activityMatch = [regex]::Match($content, $activityPattern)

if (!$activityMatch.Success) {
    throw "OrganizationActivityAction enum not found."
}

$activity = $activityMatch.Value

$activityAddition = @'
  JOB_CREATED
  JOB_UPDATED
  JOB_PUBLISHED
  JOB_PAUSED
  JOB_CLOSED
  JOB_REOPENED
  JOB_ARCHIVED
  JOB_DELETED
'@

$activity = $activity -replace '\s*\}$', "`r`n$activityAddition}"
$content = $content.Replace($activityMatch.Value, $activity)

# 2. Add job enums after OrganizationPortfolioStatus
$portfolioPattern = '(?s)enum OrganizationPortfolioStatus\s*\{.*?\}'
$portfolioMatch = [regex]::Match($content, $portfolioPattern)

if (!$portfolioMatch.Success) {
    throw "OrganizationPortfolioStatus enum not found."
}

$jobEnums = @'

enum JobStatus {
  DRAFT
  PUBLISHED
  PAUSED
  CLOSED
  ARCHIVED
}

enum JobExperienceLevel {
  ENTRY_LEVEL
  JUNIOR
  INTERMEDIATE
  SENIOR
  EXPERT
}

enum JobCompensationType {
  FIXED
  HOURLY
  RANGE
  NEGOTIABLE
}
'@

$content = $content.Replace(
    $portfolioMatch.Value,
    $portfolioMatch.Value + $jobEnums
)

# 3. Add User relationship
$userPattern = 'createdOrganizations\s+Organization\[\]\s+@relation\("OrganizationCreator"\)'
$userMatch = [regex]::Match($content, $userPattern)

if (!$userMatch.Success) {
    throw "User createdOrganizations relationship not found."
}

$content = $content.Replace(
    $userMatch.Value,
    $userMatch.Value + "`r`n  createdJobs             Job[]                     @relation(`"JobCreator`")"
)

# 4. Add Organization relationship
$orgPattern = 'portfolioItems\s+OrganizationPortfolioItem\[\]'
$orgMatch = [regex]::Match($content, $orgPattern)

if (!$orgMatch.Success) {
    throw "Organization portfolioItems relationship not found."
}

$content = $content.Replace(
    $orgMatch.Value,
    $orgMatch.Value + "`r`n  jobs              Job[]"
)

# 5. Add Job models
$jobModels = @'

model Job {
  id             String @id @default(uuid()) @db.Uuid
  organizationId String @db.Uuid
  createdById    String @db.Uuid

  title       String  @db.VarChar(180)
  slug        String  @db.VarChar(200)
  summary     String? @db.VarChar(500)
  description String  @db.Text

  status JobStatus @default(DRAFT)

  employmentType  FreelancerEmploymentType
  workArrangement FreelancerWorkArrangement
  experienceLevel JobExperienceLevel

  countryCode String? @db.VarChar(2)
  city        String? @db.VarChar(100)
  location    String? @db.VarChar(255)
  isRemote    Boolean @default(false)

  compensationType JobCompensationType @default(NEGOTIABLE)
  minimumBudget   Decimal? @db.Decimal(12, 2)
  maximumBudget   Decimal? @db.Decimal(12, 2)
  currency        String?  @db.VarChar(3)
  salaryPeriod    String?  @db.VarChar(20)

  applicationDeadline DateTime?
  publishedAt         DateTime?
  closedAt            DateTime?

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  createdBy    User         @relation("JobCreator", fields: [createdById], references: [id], onDelete: Restrict)

  requiredSkills JobSkill[]

  @@unique([organizationId, slug])
  @@index([organizationId, status])
  @@index([status, publishedAt])
  @@index([employmentType])
  @@index([workArrangement])
  @@index([experienceLevel])
  @@index([countryCode, city])
  @@index([applicationDeadline])
  @@index([createdById])
  @@map("jobs")
}

model JobSkill {
  id     String @id @default(uuid()) @db.Uuid
  jobId  String @db.Uuid
  name   String @db.VarChar(100)

  requiredProficiency SkillProficiency?

  createdAt DateTime @default(now())

  job Job @relation(fields: [jobId], references: [id], onDelete: Cascade)

  @@unique([jobId, name])
  @@index([name])
  @@map("job_skills")
}
'@

$content = $content.TrimEnd() + $jobModels + "`r`n"

# 6. Save
Set-Content -Path $path -Value $content -Encoding UTF8

Write-Host ""
Write-Host "Phase 3 job schema additions completed." -ForegroundColor Green
Write-Host "Backup: prisma\schema.prisma.phase3-backup" -ForegroundColor Yellow
