-- GPS is optional until telematics/phone location is integrated
ALTER TABLE "accident_reports" ALTER COLUMN "gpsLat" DROP NOT NULL;
ALTER TABLE "accident_reports" ALTER COLUMN "gpsLng" DROP NOT NULL;
