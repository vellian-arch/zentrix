/*
  Warnings:

  - A unique constraint covering the columns `[individualClientId,slug]` on the table `jobs` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "individualClientId" UUID,
ALTER COLUMN "organizationId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "payment_agreements" ADD COLUMN     "individualClientId" UUID,
ALTER COLUMN "organizationId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "jobs_individualClientId_status_idx" ON "jobs"("individualClientId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "jobs_individualClientId_slug_key" ON "jobs"("individualClientId", "slug");

-- CreateIndex
CREATE INDEX "payment_agreements_individualClientId_status_idx" ON "payment_agreements"("individualClientId", "status");

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_individualClientId_fkey" FOREIGN KEY ("individualClientId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_agreements" ADD CONSTRAINT "payment_agreements_individualClientId_fkey" FOREIGN KEY ("individualClientId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Ensure every job belongs to exactly one client type.
ALTER TABLE "jobs"
ADD CONSTRAINT "jobs_exactly_one_client_owner_check"
CHECK (
  ("organizationId" IS NOT NULL AND "individualClientId" IS NULL)
  OR
  ("organizationId" IS NULL AND "individualClientId" IS NOT NULL)
);

-- Ensure every payment agreement belongs to exactly one client type.
ALTER TABLE "payment_agreements"
ADD CONSTRAINT "payment_agreements_exactly_one_client_owner_check"
CHECK (
  ("organizationId" IS NOT NULL AND "individualClientId" IS NULL)
  OR
  ("organizationId" IS NULL AND "individualClientId" IS NOT NULL)
);