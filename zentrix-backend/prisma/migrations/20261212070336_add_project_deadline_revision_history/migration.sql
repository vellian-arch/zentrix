-- CreateTable
CREATE TABLE "project_deadline_revisions" (
    "id" UUID NOT NULL,
    "deliveryId" UUID NOT NULL,
    "previousDeadline" TIMESTAMP(3),
    "proposedDeadline" TIMESTAMP(3) NOT NULL,
    "proposedById" UUID NOT NULL,
    "companyConfirmedAt" TIMESTAMP(3),
    "freelancerConfirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_deadline_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "project_deadline_revisions_deliveryId_createdAt_idx" ON "project_deadline_revisions"("deliveryId", "createdAt");

-- AddForeignKey
ALTER TABLE "project_deadline_revisions" ADD CONSTRAINT "project_deadline_revisions_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "project_deliveries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
