-- CreateTable
CREATE TABLE "freelancer_profiles" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "headline" VARCHAR(180),
    "bio" TEXT,
    "professionalTitle" VARCHAR(150),
    "country" VARCHAR(100),
    "city" VARCHAR(100),
    "timezone" VARCHAR(100),
    "profilePhotoUrl" VARCHAR(500),
    "coverImageUrl" VARCHAR(500),
    "website" VARCHAR(255),
    "linkedInUrl" VARCHAR(255),
    "githubUrl" VARCHAR(255),
    "yearsOfExperience" INTEGER,
    "hourlyRate" DECIMAL(12,2),
    "currency" VARCHAR(3),
    "availability" BOOLEAN NOT NULL DEFAULT true,
    "profileVisibility" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "freelancer_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "freelancer_profiles_userId_key" ON "freelancer_profiles"("userId");

-- CreateIndex
CREATE INDEX "freelancer_profiles_country_city_idx" ON "freelancer_profiles"("country", "city");

-- CreateIndex
CREATE INDEX "freelancer_profiles_availability_idx" ON "freelancer_profiles"("availability");

-- AddForeignKey
ALTER TABLE "freelancer_profiles" ADD CONSTRAINT "freelancer_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
