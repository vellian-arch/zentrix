-- CreateTable
CREATE TABLE "repository_stars" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "repositoryId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "repository_stars_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "repository_stars_repositoryId_createdAt_idx" ON "repository_stars"("repositoryId", "createdAt");

-- CreateIndex
CREATE INDEX "repository_stars_userId_createdAt_idx" ON "repository_stars"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "repository_stars_userId_repositoryId_key" ON "repository_stars"("userId", "repositoryId");

-- AddForeignKey
ALTER TABLE "repository_stars" ADD CONSTRAINT "repository_stars_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repository_stars" ADD CONSTRAINT "repository_stars_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "developer_repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
