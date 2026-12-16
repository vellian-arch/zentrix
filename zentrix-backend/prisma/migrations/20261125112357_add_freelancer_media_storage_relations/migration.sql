/*
  Warnings:

  - A unique constraint covering the columns `[coverImageFileId]` on the table `freelancer_portfolio_items` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[profilePhotoFileId]` on the table `freelancer_profiles` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[coverImageFileId]` on the table `freelancer_profiles` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "freelancer_portfolio_items" ADD COLUMN     "coverImageFileId" UUID;

-- AlterTable
ALTER TABLE "freelancer_profiles" ADD COLUMN     "coverImageFileId" UUID,
ADD COLUMN     "profilePhotoFileId" UUID;

-- CreateTable
CREATE TABLE "freelancer_portfolio_media" (
    "id" UUID NOT NULL,
    "portfolioItemId" UUID NOT NULL,
    "fileId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "freelancer_portfolio_media_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "freelancer_portfolio_media_fileId_key" ON "freelancer_portfolio_media"("fileId");

-- CreateIndex
CREATE INDEX "freelancer_portfolio_media_portfolioItemId_sortOrder_idx" ON "freelancer_portfolio_media"("portfolioItemId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "freelancer_portfolio_items_coverImageFileId_key" ON "freelancer_portfolio_items"("coverImageFileId");

-- CreateIndex
CREATE UNIQUE INDEX "freelancer_profiles_profilePhotoFileId_key" ON "freelancer_profiles"("profilePhotoFileId");

-- CreateIndex
CREATE UNIQUE INDEX "freelancer_profiles_coverImageFileId_key" ON "freelancer_profiles"("coverImageFileId");

-- AddForeignKey
ALTER TABLE "freelancer_profiles" ADD CONSTRAINT "freelancer_profiles_profilePhotoFileId_fkey" FOREIGN KEY ("profilePhotoFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_profiles" ADD CONSTRAINT "freelancer_profiles_coverImageFileId_fkey" FOREIGN KEY ("coverImageFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_portfolio_items" ADD CONSTRAINT "freelancer_portfolio_items_coverImageFileId_fkey" FOREIGN KEY ("coverImageFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_portfolio_media" ADD CONSTRAINT "freelancer_portfolio_media_portfolioItemId_fkey" FOREIGN KEY ("portfolioItemId") REFERENCES "freelancer_portfolio_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_portfolio_media" ADD CONSTRAINT "freelancer_portfolio_media_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
