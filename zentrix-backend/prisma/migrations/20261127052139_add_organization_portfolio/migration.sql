-- CreateEnum
CREATE TYPE "OrganizationPortfolioStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- AlterEnum
ALTER TYPE "StoredFilePurpose" ADD VALUE 'ORGANIZATION_PORTFOLIO_MEDIA';

-- CreateTable
CREATE TABLE "organization_portfolio_items" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "slug" VARCHAR(200) NOT NULL,
    "summary" VARCHAR(500),
    "description" TEXT NOT NULL,
    "clientName" VARCHAR(180),
    "industry" VARCHAR(100),
    "organizationRole" VARCHAR(180),
    "technologies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "outcomes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "projectUrl" VARCHAR(500),
    "githubUrl" VARCHAR(500),
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "status" "OrganizationPortfolioStatus" NOT NULL DEFAULT 'DRAFT',
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_portfolio_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_portfolio_media" (
    "id" UUID NOT NULL,
    "portfolioItemId" UUID NOT NULL,
    "fileId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_portfolio_media_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "organization_portfolio_items_organizationId_status_sortOrde_idx" ON "organization_portfolio_items"("organizationId", "status", "sortOrder");

-- CreateIndex
CREATE INDEX "organization_portfolio_items_organizationId_isFeatured_idx" ON "organization_portfolio_items"("organizationId", "isFeatured");

-- CreateIndex
CREATE INDEX "organization_portfolio_items_publishedAt_idx" ON "organization_portfolio_items"("publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "organization_portfolio_items_organizationId_slug_key" ON "organization_portfolio_items"("organizationId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "organization_portfolio_media_fileId_key" ON "organization_portfolio_media"("fileId");

-- CreateIndex
CREATE INDEX "organization_portfolio_media_portfolioItemId_sortOrder_idx" ON "organization_portfolio_media"("portfolioItemId", "sortOrder");

-- AddForeignKey
ALTER TABLE "organization_portfolio_items" ADD CONSTRAINT "organization_portfolio_items_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_portfolio_media" ADD CONSTRAINT "organization_portfolio_media_portfolioItemId_fkey" FOREIGN KEY ("portfolioItemId") REFERENCES "organization_portfolio_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_portfolio_media" ADD CONSTRAINT "organization_portfolio_media_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
