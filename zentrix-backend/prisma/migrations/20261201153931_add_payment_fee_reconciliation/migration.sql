-- CreateTable
CREATE TABLE "payment_fee_reconciliations" (
    "id" UUID NOT NULL,
    "transactionId" UUID NOT NULL,
    "adminId" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "previousFeeAmount" DECIMAL(12,2),
    "previousNetAmount" DECIMAL(12,2),
    "newFeeAmount" DECIMAL(12,2) NOT NULL,
    "newNetAmount" DECIMAL(12,2),
    "reason" VARCHAR(1000) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_fee_reconciliations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payment_fee_reconciliations_transactionId_createdAt_idx" ON "payment_fee_reconciliations"("transactionId", "createdAt");

-- CreateIndex
CREATE INDEX "payment_fee_reconciliations_adminId_createdAt_idx" ON "payment_fee_reconciliations"("adminId", "createdAt");

-- AddForeignKey
ALTER TABLE "payment_fee_reconciliations" ADD CONSTRAINT "payment_fee_reconciliations_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "payment_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_fee_reconciliations" ADD CONSTRAINT "payment_fee_reconciliations_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
