-- AlterTable
ALTER TABLE "payment_payouts" ADD COLUMN     "netAmount" DECIMAL(12,2),
ADD COLUMN     "providerFeeAmount" DECIMAL(12,2),
ADD COLUMN     "providerFeeCurrency" VARCHAR(3);

-- AlterTable
ALTER TABLE "payment_transactions" ADD COLUMN     "processingFeeAmount" DECIMAL(12,2),
ADD COLUMN     "processingFeeCurrency" VARCHAR(3),
ADD COLUMN     "providerNetAmount" DECIMAL(12,2);
