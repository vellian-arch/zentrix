
-- Ensure historical data does not contain duplicate active disputes.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "payment_disputes"
    WHERE "status" IN (
      'OPEN',
      'UNDER_REVIEW',
      'AWAITING_RESPONSE'
    )
    GROUP BY "agreementId"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Cannot create active dispute unique index: duplicate active disputes exist for one or more agreements.';
  END IF;
END $$;

-- Enforce at most one active dispute per payment agreement.
CREATE UNIQUE INDEX "payment_disputes_one_active_per_agreement"
ON "payment_disputes" ("agreementId")
WHERE "status" IN (
  'OPEN',
  'UNDER_REVIEW',
  'AWAITING_RESPONSE'
);
