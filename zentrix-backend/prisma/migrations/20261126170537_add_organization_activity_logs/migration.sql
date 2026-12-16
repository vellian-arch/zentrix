-- CreateEnum
CREATE TYPE "OrganizationActivityAction" AS ENUM ('ORGANIZATION_CREATED', 'ORGANIZATION_UPDATED', 'SETTINGS_UPDATED', 'MEMBER_INVITED', 'INVITATION_REVOKED', 'MEMBER_JOINED', 'MEMBER_ROLE_UPDATED', 'MEMBER_SUSPENDED', 'MEMBER_REACTIVATED', 'MEMBER_REMOVED');

-- CreateTable
CREATE TABLE "organization_activity_logs" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "actorId" UUID,
    "actorName" VARCHAR(200),
    "actorEmail" VARCHAR(255),
    "action" "OrganizationActivityAction" NOT NULL,
    "description" VARCHAR(1000) NOT NULL,
    "entityType" VARCHAR(100),
    "entityId" VARCHAR(100),
    "metadata" JSONB,
    "ipAddress" VARCHAR(64),
    "userAgent" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "organization_activity_logs_organizationId_createdAt_idx" ON "organization_activity_logs"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "organization_activity_logs_organizationId_action_createdAt_idx" ON "organization_activity_logs"("organizationId", "action", "createdAt");

-- CreateIndex
CREATE INDEX "organization_activity_logs_actorId_createdAt_idx" ON "organization_activity_logs"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "organization_activity_logs_entityType_entityId_idx" ON "organization_activity_logs"("entityType", "entityId");

-- AddForeignKey
ALTER TABLE "organization_activity_logs" ADD CONSTRAINT "organization_activity_logs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_activity_logs" ADD CONSTRAINT "organization_activity_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
