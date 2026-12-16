-- CreateTable
CREATE TABLE "job_bookmarks" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_bookmarks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "job_bookmarks_userId_createdAt_idx" ON "job_bookmarks"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "job_bookmarks_jobId_idx" ON "job_bookmarks"("jobId");

-- CreateIndex
CREATE UNIQUE INDEX "job_bookmarks_userId_jobId_key" ON "job_bookmarks"("userId", "jobId");

-- AddForeignKey
ALTER TABLE "job_bookmarks" ADD CONSTRAINT "job_bookmarks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_bookmarks" ADD CONSTRAINT "job_bookmarks_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
