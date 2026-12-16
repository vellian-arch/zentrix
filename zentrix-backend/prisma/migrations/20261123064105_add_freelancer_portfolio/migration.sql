-- CreateTable
CREATE TABLE "freelancer_portfolio_items" (
    "id" UUID NOT NULL,
    "freelancerProfileId" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "description" TEXT NOT NULL,
    "role" VARCHAR(150),
    "technologies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "projectUrl" VARCHAR(500),
    "githubUrl" VARCHAR(500),
    "coverImageUrl" VARCHAR(500),
    "mediaUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "freelancer_portfolio_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "freelancer_portfolio_items_freelancerProfileId_idx" ON "freelancer_portfolio_items"("freelancerProfileId");

-- CreateIndex
CREATE INDEX "freelancer_portfolio_items_isPublished_idx" ON "freelancer_portfolio_items"("isPublished");

-- CreateIndex
CREATE INDEX "freelancer_portfolio_items_isFeatured_idx" ON "freelancer_portfolio_items"("isFeatured");

-- AddForeignKey
ALTER TABLE "freelancer_portfolio_items" ADD CONSTRAINT "freelancer_portfolio_items_freelancerProfileId_fkey" FOREIGN KEY ("freelancerProfileId") REFERENCES "freelancer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
