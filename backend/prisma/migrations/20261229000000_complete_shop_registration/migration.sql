ALTER TABLE "shops"
ADD COLUMN "reviewedById" TEXT,
ADD COLUMN "description" TEXT,
ADD COLUMN "businessCategory" TEXT,
ADD COLUMN "logoUrl" TEXT,
ADD COLUMN "logoPublicId" TEXT,
ADD COLUMN "coverImageUrl" TEXT,
ADD COLUMN "coverImagePublicId" TEXT,
ADD COLUMN "email" TEXT,
ADD COLUMN "alternativePhone" TEXT,
ADD COLUMN "website" TEXT,
ADD COLUMN "country" TEXT,
ADD COLUMN "division" TEXT,
ADD COLUMN "district" TEXT,
ADD COLUMN "area" TEXT,
ADD COLUMN "postalCode" TEXT,
ADD COLUMN "latitude" DECIMAL(10,7),
ADD COLUMN "longitude" DECIMAL(10,7),
ADD COLUMN "openingTime" TEXT,
ADD COLUMN "closingTime" TEXT,
ADD COLUMN "operatingDays" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "pickupAvailable" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "businessRegistrationNumber" TEXT,
ADD COLUMN "businessLicenseUrl" TEXT,
ADD COLUMN "businessLicensePublicId" TEXT,
ADD COLUMN "identityDocumentUrl" TEXT,
ADD COLUMN "identityDocumentPublicId" TEXT,
ADD COLUMN "additionalNotes" TEXT,
ADD COLUMN "termsAcceptedAt" TIMESTAMP(3),
ADD COLUMN "reviewedAt" TIMESTAMP(3),
ADD COLUMN "rejectionReason" TEXT;

CREATE UNIQUE INDEX "shops_owner_pending_unique"
ON "shops" ("ownerId")
WHERE "status" = 'PENDING';

ALTER TABLE "shops"
ADD CONSTRAINT "shops_reviewedById_fkey"
FOREIGN KEY ("reviewedById") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
