ALTER TABLE "notifications"
ADD COLUMN "eventKey" TEXT;

CREATE UNIQUE INDEX "notifications_eventKey_key"
ON "notifications"("eventKey");
