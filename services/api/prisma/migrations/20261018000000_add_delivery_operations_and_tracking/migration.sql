-- Migration: 20261018000000_add_delivery_operations_and_tracking
-- Description: Adds delivery operations, real-time GPS tracking logs, delivery verification codes, and exception reporting.

-- 1. Rider Live Telemetry & Microzone
ALTER TABLE "riders" ADD COLUMN IF NOT EXISTS "current_latitude" DOUBLE PRECISION;
ALTER TABLE "riders" ADD COLUMN IF NOT EXISTS "current_longitude" DOUBLE PRECISION;
ALTER TABLE "riders" ADD COLUMN IF NOT EXISTS "last_location_at" TIMESTAMPTZ;
ALTER TABLE "riders" ADD COLUMN IF NOT EXISTS "current_heading" DOUBLE PRECISION;
ALTER TABLE "riders" ADD COLUMN IF NOT EXISTS "current_speed" DOUBLE PRECISION;
ALTER TABLE "riders" ADD COLUMN IF NOT EXISTS "service_zone_id" TEXT;

-- 2. Delivery Task Verification & Snapshots
ALTER TABLE "delivery_tasks" ADD COLUMN IF NOT EXISTS "pickup_code" TEXT;
ALTER TABLE "delivery_tasks" ADD COLUMN IF NOT EXISTS "dropoff_code" TEXT;
ALTER TABLE "delivery_tasks" ADD COLUMN IF NOT EXISTS "distance_meters" INTEGER;
ALTER TABLE "delivery_tasks" ADD COLUMN IF NOT EXISTS "estimated_duration_secs" INTEGER;
ALTER TABLE "delivery_tasks" ADD COLUMN IF NOT EXISTS "pickup_address_snapshot" JSONB;
ALTER TABLE "delivery_tasks" ADD COLUMN IF NOT EXISTS "dropoff_address_snapshot" JSONB;
ALTER TABLE "delivery_tasks" ADD COLUMN IF NOT EXISTS "cancellation_reason" TEXT;
ALTER TABLE "delivery_tasks" ADD COLUMN IF NOT EXISTS "verification_attempts" INTEGER NOT NULL DEFAULT 0;

-- 3. Delivery Offer Status & Trip Information
ALTER TABLE "delivery_offers" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'offered';
ALTER TABLE "delivery_offers" ADD COLUMN IF NOT EXISTS "distance_meters" INTEGER;
ALTER TABLE "delivery_offers" ADD COLUMN IF NOT EXISTS "estimated_duration_secs" INTEGER;

-- 4. Real-time Telemetry Historical Traces
CREATE TABLE IF NOT EXISTS "delivery_location_logs" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "delivery_task_id" UUID NOT NULL REFERENCES "delivery_tasks"("id") ON DELETE CASCADE,
  "rider_id" UUID NOT NULL REFERENCES "riders"("id") ON DELETE CASCADE,
  "latitude" DOUBLE PRECISION NOT NULL,
  "longitude" DOUBLE PRECISION NOT NULL,
  "accuracy" DOUBLE PRECISION,
  "heading" DOUBLE PRECISION,
  "speed" DOUBLE PRECISION,
  "captured_at" TIMESTAMPTZ NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "delivery_location_logs_task_captured_idx" ON "delivery_location_logs"("delivery_task_id", "captured_at");
CREATE INDEX IF NOT EXISTS "delivery_location_logs_rider_captured_idx" ON "delivery_location_logs"("rider_id", "captured_at");

-- 5. Delivery Issue & Exception Reporting
CREATE TABLE IF NOT EXISTS "delivery_issue_reports" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "delivery_task_id" UUID NOT NULL REFERENCES "delivery_tasks"("id") ON DELETE CASCADE,
  "rider_id" UUID NOT NULL REFERENCES "riders"("id") ON DELETE CASCADE,
  "issue_type" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'open',
  "resolution_notes" TEXT,
  "resolved_by" TEXT,
  "resolved_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "delivery_issue_reports_task_idx" ON "delivery_issue_reports"("delivery_task_id");
CREATE INDEX IF NOT EXISTS "delivery_issue_reports_rider_idx" ON "delivery_issue_reports"("rider_id");
