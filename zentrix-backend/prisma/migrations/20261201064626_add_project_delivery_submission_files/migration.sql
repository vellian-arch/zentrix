-- CreateTable
CREATE TABLE "project_delivery_submission_files" (
    "id" UUID NOT NULL,
    "submissionId" UUID NOT NULL,
    "fileId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" UUID,

    CONSTRAINT "project_delivery_submission_files_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "project_delivery_submission_files_fileId_key" ON "project_delivery_submission_files"("fileId");

-- CreateIndex
CREATE INDEX "project_delivery_submission_files_submissionId_sortOrder_idx" ON "project_delivery_submission_files"("submissionId", "sortOrder");

-- AddForeignKey
ALTER TABLE "project_delivery_submission_files" ADD CONSTRAINT "project_delivery_submission_files_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "project_delivery_submissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_delivery_submission_files" ADD CONSTRAINT "project_delivery_submission_files_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_delivery_submission_files" ADD CONSTRAINT "project_delivery_submission_files_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
