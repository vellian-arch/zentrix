-- CreateEnum
CREATE TYPE "PayoutAccountStatus" AS ENUM ('PENDING', 'ONBOARDING', 'RESTRICTED', 'ENABLED', 'DISABLED');

-- CreateEnum
CREATE TYPE "PaymentPayoutStatus" AS ENUM ('PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "freelancer_payout_accounts" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "provider" "PaymentProvider" NOT NULL,
    "status" "PayoutAccountStatus" NOT NULL DEFAULT 'PENDING',
    "providerAccountId" VARCHAR(255),
    "recipientEmail" VARCHAR(255),
    "country" VARCHAR(2),
    "currency" VARCHAR(3),
    "detailsSubmitted" BOOLEAN NOT NULL DEFAULT false,
    "payoutsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "requirementsDue" JSONB,
    "onboardingCompletedAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "freelancer_payout_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_payouts" (
    "id" UUID NOT NULL,
    "freelancerId" UUID NOT NULL,
    "installmentId" UUID NOT NULL,
    "sourceTransactionId" UUID NOT NULL,
    "payoutAccountId" UUID NOT NULL,
    "provider" "PaymentProvider" NOT NULL,
    "status" "PaymentPayoutStatus" NOT NULL DEFAULT 'PENDING',
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "providerReference" VARCHAR(255),
    "idempotencyKey" VARCHAR(255) NOT NULL,
    "failureCode" VARCHAR(100),
    "failureMessage" TEXT,
    "requestData" JSONB,
    "responseData" JSONB,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_payouts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "freelancer_payout_accounts_status_provider_idx" ON "freelancer_payout_accounts"("status", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "freelancer_payout_accounts_userId_provider_key" ON "freelancer_payout_accounts"("userId", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "freelancer_payout_accounts_provider_providerAccountId_key" ON "freelancer_payout_accounts"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_payouts_idempotencyKey_key" ON "payment_payouts"("idempotencyKey");

-- CreateIndex
CREATE INDEX "payment_payouts_sourceTransactionId_status_idx" ON "payment_payouts"("sourceTransactionId", "status");

-- CreateIndex
CREATE INDEX "payment_payouts_freelancerId_status_createdAt_idx" ON "payment_payouts"("freelancerId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "payment_payouts_installmentId_status_idx" ON "payment_payouts"("installmentId", "status");

-- CreateIndex
CREATE INDEX "payment_payouts_payoutAccountId_status_idx" ON "payment_payouts"("payoutAccountId", "status");

-- CreateIndex
CREATE INDEX "payment_payouts_status_createdAt_idx" ON "payment_payouts"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "payment_payouts_provider_providerReference_key" ON "payment_payouts"("provider", "providerReference");

-- AddForeignKey
ALTER TABLE "freelancer_payout_accounts" ADD CONSTRAINT "freelancer_payout_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_payouts" ADD CONSTRAINT "payment_payouts_freelancerId_fkey" FOREIGN KEY ("freelancerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_payouts" ADD CONSTRAINT "payment_payouts_installmentId_fkey" FOREIGN KEY ("installmentId") REFERENCES "payment_installments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_payouts" ADD CONSTRAINT "payment_payouts_sourceTransactionId_fkey" FOREIGN KEY ("sourceTransactionId") REFERENCES "payment_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_payouts" ADD CONSTRAINT "payment_payouts_payoutAccountId_fkey" FOREIGN KEY ("payoutAccountId") REFERENCES "freelancer_payout_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
