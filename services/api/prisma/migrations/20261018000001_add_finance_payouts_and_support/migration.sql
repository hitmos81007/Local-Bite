-- =========================================================================
-- LocalBite Phase 09: Complete Admin Operations, Customer Support,
-- Cancellations, Refunds, Payouts, Reconciliation and Audit System
-- =========================================================================

-- 1. Extend Role Grants check constraint to include support and finance approval roles
ALTER TABLE role_grants DROP CONSTRAINT IF EXISTS role_grants_role_check;
ALTER TABLE role_grants ADD CONSTRAINT role_grants_role_check
  CHECK (role IN (
    'customer',
    'vendor_owner',
    'vendor_staff',
    'rider',
    'admin_ops',
    'finance_admin',
    'super_admin',
    'support_agent',
    'support_supervisor',
    'finance_analyst',
    'finance_approver'
  ));

-- 2. Domain E: Orders - Cancellation Management
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS cancellation_reason text,
  ADD COLUMN IF NOT EXISTS cancellation_status text DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS cancellation_requested_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancellation_processed_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancellation_processed_by text;

-- 3. Domain G: Refunds - Approvals, Idempotency and Provider Status
ALTER TABLE refunds DROP CONSTRAINT IF EXISTS refunds_status_check;
ALTER TABLE refunds ADD CONSTRAINT refunds_status_check
  CHECK (status IN (
    'requested',
    'under_review',
    'approved',
    'rejected',
    'processing',
    'processed',
    'completed',
    'failed'
  ));

ALTER TABLE refunds
  ADD COLUMN IF NOT EXISTS approval_notes text,
  ADD COLUMN IF NOT EXISTS failure_reason text,
  ADD COLUMN IF NOT EXISTS idempotency_key text UNIQUE,
  ADD COLUMN IF NOT EXISTS metadata jsonb;

-- 4. Domain H: Payouts - Batches and Maker-Checker Dual-Control Approvals
ALTER TABLE payouts DROP CONSTRAINT IF EXISTS payouts_status_check;
ALTER TABLE payouts ADD CONSTRAINT payouts_status_check
  CHECK (status IN (
    'draft',
    'prepared',
    'pending_approval',
    'approved',
    'initiated',
    'processing',
    'settled',
    'failed',
    'cancelled',
    'rejected',
    'on_hold'
  ));

ALTER TABLE payouts
  ADD COLUMN IF NOT EXISTS batch_reference text,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS reconciled_at timestamptz;

CREATE INDEX IF NOT EXISTS payouts_batch_reference_idx ON payouts(batch_reference);

-- 5. Domain H: Reconciliation Cases - Resolution Tracking
ALTER TABLE reconciliation_cases
  ADD COLUMN IF NOT EXISTS resolution_notes text,
  ADD COLUMN IF NOT EXISTS resolved_at timestamptz;

-- 6. Domain I: Support System - Multi-Actor Support & Private Notes Separation
ALTER TABLE support_tickets
  ADD COLUMN IF NOT EXISTS vendor_id uuid REFERENCES vendors(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rider_id uuid REFERENCES riders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS resolution_notes text;

CREATE INDEX IF NOT EXISTS support_tickets_vendor_idx ON support_tickets(vendor_id);
CREATE INDEX IF NOT EXISTS support_tickets_rider_idx ON support_tickets(rider_id);

ALTER TABLE support_messages
  ADD COLUMN IF NOT EXISTS is_internal boolean NOT NULL DEFAULT false;
