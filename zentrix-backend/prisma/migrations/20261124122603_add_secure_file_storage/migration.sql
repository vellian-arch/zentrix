-- CreateEnum
CREATE TYPE "StoredFilePurpose" AS ENUM ('VERIFICATION_EVIDENCE', 'PROFILE_PHOTO', 'PORTFOLIO_MEDIA', 'ORGANIZATION_DOCUMENT', 'PROJECT_ATTACHMENT', 'CONTRACT', 'OTHER');

-- CreateEnum
CREATE TYPE "StoredFileStatus" AS ENUM ('PENDING', 'AVAILABLE', 'QUARANTINED', 'DELETED', 'FAILED');

-- CreateEnum
CREATE TYPE "StorageProvider" AS ENUM ('CLOUDFLARE_R2');

-- CreateTable
CREATE TABLE "stored_files" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "provider" "StorageProvider" NOT NULL DEFAULT 'CLOUDFLARE_R2',
    "bucket" VARCHAR(100) NOT NULL,
    "objectKey" VARCHAR(500) NOT NULL,
    "originalName" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(150) NOT NULL,
    "extension" VARCHAR(20),
    "sizeBytes" INTEGER NOT NULL,
    "purpose" "StoredFilePurpose" NOT NULL,
    "status" "StoredFileStatus" NOT NULL DEFAULT 'PENDING',
    "checksumSha256" VARCHAR(64),
    "uploadedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stored_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "freelancer_verification_evidence" (
    "id" UUID NOT NULL,
    "verificationId" UUID NOT NULL,
    "fileId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "freelancer_verification_evidence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "stored_files_objectKey_key" ON "stored_files"("objectKey");

-- CreateIndex
CREATE INDEX "stored_files_ownerId_status_idx" ON "stored_files"("ownerId", "status");

-- CreateIndex
CREATE INDEX "stored_files_purpose_status_idx" ON "stored_files"("purpose", "status");

-- CreateIndex
CREATE INDEX "stored_files_createdAt_idx" ON "stored_files"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "freelancer_verification_evidence_fileId_key" ON "freelancer_verification_evidence"("fileId");

-- CreateIndex
CREATE INDEX "freelancer_verification_evidence_verificationId_idx" ON "freelancer_verification_evidence"("verificationId");

-- AddForeignKey
ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_verification_evidence" ADD CONSTRAINT "freelancer_verification_evidence_verificationId_fkey" FOREIGN KEY ("verificationId") REFERENCES "freelancer_verifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_verification_evidence" ADD CONSTRAINT "freelancer_verification_evidence_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
