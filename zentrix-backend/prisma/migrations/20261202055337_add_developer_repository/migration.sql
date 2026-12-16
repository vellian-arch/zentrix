-- CreateEnum
CREATE TYPE "RepositoryVisibility" AS ENUM ('PUBLIC', 'PRIVATE', 'UNLISTED');

-- CreateEnum
CREATE TYPE "RepositoryProjectStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RepositoryLinkType" AS ENUM ('GITHUB', 'GITLAB', 'BITBUCKET', 'DEMO', 'DOCUMENTATION', 'OTHER');

-- CreateTable
CREATE TABLE "developer_repositories" (
    "id" UUID NOT NULL,
    "freelancerProfileId" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "slug" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "readme" TEXT,
    "visibility" "RepositoryVisibility" NOT NULL DEFAULT 'PUBLIC',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "developer_repositories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repository_projects" (
    "id" UUID NOT NULL,
    "repositoryId" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "slug" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "readme" TEXT,
    "primaryLanguage" VARCHAR(100),
    "license" VARCHAR(100),
    "status" "RepositoryProjectStatus" NOT NULL DEFAULT 'DRAFT',
    "visibility" "RepositoryVisibility" NOT NULL DEFAULT 'PUBLIC',
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "repository_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repository_technologies" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "repository_technologies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_technologies" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "technologyId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_technologies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repository_project_links" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "type" "RepositoryLinkType" NOT NULL,
    "label" VARCHAR(100),
    "url" VARCHAR(1000) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "repository_project_links_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "developer_repositories_freelancerProfileId_key" ON "developer_repositories"("freelancerProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "developer_repositories_slug_key" ON "developer_repositories"("slug");

-- CreateIndex
CREATE INDEX "developer_repositories_visibility_idx" ON "developer_repositories"("visibility");

-- CreateIndex
CREATE INDEX "repository_projects_repositoryId_status_idx" ON "repository_projects"("repositoryId", "status");

-- CreateIndex
CREATE INDEX "repository_projects_visibility_idx" ON "repository_projects"("visibility");

-- CreateIndex
CREATE INDEX "repository_projects_primaryLanguage_idx" ON "repository_projects"("primaryLanguage");

-- CreateIndex
CREATE UNIQUE INDEX "repository_projects_repositoryId_slug_key" ON "repository_projects"("repositoryId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "repository_technologies_name_key" ON "repository_technologies"("name");

-- CreateIndex
CREATE UNIQUE INDEX "repository_technologies_slug_key" ON "repository_technologies"("slug");

-- CreateIndex
CREATE INDEX "project_technologies_technologyId_idx" ON "project_technologies"("technologyId");

-- CreateIndex
CREATE UNIQUE INDEX "project_technologies_projectId_technologyId_key" ON "project_technologies"("projectId", "technologyId");

-- CreateIndex
CREATE INDEX "repository_project_links_projectId_idx" ON "repository_project_links"("projectId");

-- CreateIndex
CREATE INDEX "repository_project_links_type_idx" ON "repository_project_links"("type");

-- AddForeignKey
ALTER TABLE "developer_repositories" ADD CONSTRAINT "developer_repositories_freelancerProfileId_fkey" FOREIGN KEY ("freelancerProfileId") REFERENCES "freelancer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repository_projects" ADD CONSTRAINT "repository_projects_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "developer_repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_technologies" ADD CONSTRAINT "project_technologies_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "repository_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_technologies" ADD CONSTRAINT "project_technologies_technologyId_fkey" FOREIGN KEY ("technologyId") REFERENCES "repository_technologies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repository_project_links" ADD CONSTRAINT "repository_project_links_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "repository_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
