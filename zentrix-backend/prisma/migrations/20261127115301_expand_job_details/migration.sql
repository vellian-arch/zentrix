-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "applicationInstructions" TEXT,
ADD COLUMN     "applicationMethod" VARCHAR(100),
ADD COLUMN     "benefits" TEXT,
ADD COLUMN     "openings" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "qualifications" TEXT,
ADD COLUMN     "responsibilities" TEXT;
