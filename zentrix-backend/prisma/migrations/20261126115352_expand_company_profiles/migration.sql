-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "businessAddress" VARCHAR(255),
ADD COLUMN     "city" VARCHAR(100),
ADD COLUMN     "companySize" VARCHAR(30),
ADD COLUMN     "contactEmail" VARCHAR(255),
ADD COLUMN     "contactPhone" VARCHAR(30),
ADD COLUMN     "industry" VARCHAR(100),
ADD COLUMN     "isHiring" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isPublic" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "tagline" VARCHAR(160);

-- CreateIndex
CREATE INDEX "organizations_industry_idx" ON "organizations"("industry");

-- CreateIndex
CREATE INDEX "organizations_countryCode_city_idx" ON "organizations"("countryCode", "city");

-- CreateIndex
CREATE INDEX "organizations_isPublic_isHiring_idx" ON "organizations"("isPublic", "isHiring");
