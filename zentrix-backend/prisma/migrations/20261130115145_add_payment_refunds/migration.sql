-- CreateEnum
CREATE TYPE "PaymentRefundStatus" AS ENUM ('REQUESTED', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "payment_refunds" (
    "id" UUID NOT NULL,
    "transactionId" UUID NOT NULL,
    "requestedById" UUID NOT NULL,
    "provider" "PaymentProvider" NOT NULL,
    "status" "PaymentRefundStatus" NOT NULL DEFAULT 'REQUESTED',
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "providerRefundId" VARCHAR(255),
    "idempotencyKey" VARCHAR(255) NOT NULL,
    "reason" TEXT,
    "failureCode" VARCHAR(100),
    "failureMessage" TEXT,
    "requestData" JSONB,
    "responseData" JSONB,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_refunds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payment_refunds_idempotencyKey_key" ON "payment_refunds"("idempotencyKey");

-- CreateIndex
CREATE INDEX "payment_refunds_transactionId_status_idx" ON "payment_refunds"("transactionId", "status");

-- CreateIndex
CREATE INDEX "payment_refunds_requestedById_createdAt_idx" ON "payment_refunds"("requestedById", "createdAt");

-- CreateIndex
CREATE INDEX "payment_refunds_status_createdAt_idx" ON "payment_refunds"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "payment_refunds_provider_providerRefundId_key" ON "payment_refunds"("provider", "providerRefundId");

-- AddForeignKey
ALTER TABLE "payment_refunds" ADD CONSTRAINT "payment_refunds_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "payment_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_refunds" ADD CONSTRAINT "payment_refunds_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
