-- Countries become the top level above destinations.
-- Written by hand so existing destinations are kept: they are all in Tunisia.

-- CreateTable
CREATE TABLE "Country" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Country_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Country_code_key" ON "Country"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Country_slug_key" ON "Country"("slug");

-- Backfill: the first country, and attach every existing destination to it
INSERT INTO "Country" ("code", "name", "slug", "currency") VALUES ('TN', 'Tunisia', 'tunisia', 'TND');

ALTER TABLE "Destination" ADD COLUMN "countryId" INTEGER;
UPDATE "Destination" SET "countryId" = (SELECT "id" FROM "Country" WHERE "code" = 'TN');
ALTER TABLE "Destination" ALTER COLUMN "countryId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Destination_countryId_idx" ON "Destination"("countryId");

-- AddForeignKey
ALTER TABLE "Destination" ADD CONSTRAINT "Destination_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "Country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
