-- CreateEnum
CREATE TYPE "VendorOnboardingStatus" AS ENUM ('draft', 'submitted', 'under_review', 'info_required', 'approved', 'rejected', 'suspended');

-- AlterTable vendors
ALTER TABLE "vendors" 
  ADD COLUMN "onboarding_status" "VendorOnboardingStatus" NOT NULL DEFAULT 'draft',
  ADD COLUMN "description" TEXT,
  ADD COLUMN "logo_object_key" TEXT,
  ADD COLUMN "operating_city" TEXT NOT NULL DEFAULT 'Bengaluru',
  ADD COLUMN "primary_cuisine" TEXT,
  ADD COLUMN "social_links" JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN "review_notes" TEXT,
  ADD COLUMN "rejection_reason" TEXT,
  ADD COLUMN "reviewed_by" TEXT,
  ADD COLUMN "reviewed_at" TIMESTAMPTZ;

-- AlterTable vendor_compliance_docs
ALTER TABLE "vendor_compliance_docs"
  ADD COLUMN "rejection_reason" TEXT,
  ADD COLUMN "metadata_json" JSONB DEFAULT '{}'::jsonb;

-- AlterTable outlets
ALTER TABLE "outlets"
  ADD COLUMN "outlet_type" TEXT NOT NULL DEFAULT 'fixed',
  ADD COLUMN "current_serving_location" TEXT,
  ADD COLUMN "pincode" TEXT,
  ADD COLUMN "contact_phone" TEXT,
  ADD COLUMN "service_zone_id" UUID;

-- AddForeignKey to outlets for service_zone_id
ALTER TABLE "outlets" 
  ADD CONSTRAINT "outlets_service_zone_id_fkey" 
  FOREIGN KEY ("service_zone_id") REFERENCES "service_zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable menu_categories
ALTER TABLE "menu_categories"
  ADD COLUMN "description" TEXT;

-- AlterTable menu_items
ALTER TABLE "menu_items"
  ADD COLUMN "is_archived" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable menu_option_groups
ALTER TABLE "menu_option_groups"
  ADD COLUMN "required" BOOLEAN NOT NULL DEFAULT false;
