-- DropIndex
DROP INDEX "security_events_type_createdAt_idx";

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "facebookUrl" VARCHAR(255),
ADD COLUMN     "githubUrl" VARCHAR(255),
ADD COLUMN     "instagramUrl" VARCHAR(255),
ADD COLUMN     "linkedInUrl" VARCHAR(255),
ADD COLUMN     "xUrl" VARCHAR(255),
ADD COLUMN     "youtubeUrl" VARCHAR(255);
