-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "ZentrixConnectionCheck" (
    "id" SERIAL NOT NULL,
    "message" TEXT NOT NULL DEFAULT 'ZENTRIX database connected',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ZentrixConnectionCheck_pkey" PRIMARY KEY ("id")
);
