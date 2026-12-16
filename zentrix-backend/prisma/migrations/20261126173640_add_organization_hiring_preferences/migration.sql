-- CreateTable
CREATE TABLE "organization_hiring_preferences" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "employmentTypes" "FreelancerEmploymentType"[] DEFAULT ARRAY[]::"FreelancerEmploymentType"[],
    "workArrangements" "FreelancerWorkArrangement"[] DEFAULT ARRAY[]::"FreelancerWorkArrangement"[],
    "experienceLevels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "requiredSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredCountries" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredCities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "minimumSalary" DECIMAL(12,2),
    "maximumSalary" DECIMAL(12,2),
    "salaryCurrency" VARCHAR(3),
    "salaryPeriod" VARCHAR(20),
    "requirePortfolio" BOOLEAN NOT NULL DEFAULT false,
    "requireVerifiedFreelancer" BOOLEAN NOT NULL DEFAULT false,
    "hiringNotes" VARCHAR(3000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_hiring_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organization_hiring_preferences_organizationId_key" ON "organization_hiring_preferences"("organizationId");

-- CreateIndex
CREATE INDEX "organization_hiring_preferences_organizationId_idx" ON "organization_hiring_preferences"("organizationId");

-- AddForeignKey
ALTER TABLE "organization_hiring_preferences" ADD CONSTRAINT "organization_hiring_preferences_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
