-- CreateEnum
CREATE TYPE "OrganizationReviewStatus" AS ENUM ('PENDING', 'PUBLISHED', 'REJECTED', 'HIDDEN');

-- CreateTable
CREATE TABLE "organization_reviews" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "title" VARCHAR(150),
    "comment" VARCHAR(3000) NOT NULL,
    "status" "OrganizationReviewStatus" NOT NULL DEFAULT 'PENDING',
    "moderationNotes" VARCHAR(2000),
    "moderatedById" UUID,
    "moderatedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "organization_reviews_organizationId_status_createdAt_idx" ON "organization_reviews"("organizationId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "organization_reviews_reviewerId_createdAt_idx" ON "organization_reviews"("reviewerId", "createdAt");

-- CreateIndex
CREATE INDEX "organization_reviews_status_moderatedAt_idx" ON "organization_reviews"("status", "moderatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "organization_reviews_organizationId_reviewerId_key" ON "organization_reviews"("organizationId", "reviewerId");

-- AddForeignKey
ALTER TABLE "organization_reviews" ADD CONSTRAINT "organization_reviews_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_reviews" ADD CONSTRAINT "organization_reviews_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_reviews" ADD CONSTRAINT "organization_reviews_moderatedById_fkey" FOREIGN KEY ("moderatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
