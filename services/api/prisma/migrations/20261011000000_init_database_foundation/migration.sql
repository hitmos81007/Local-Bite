-- =========================================================================
-- LocalBite Phase 02: Initial Database Foundation Migration
-- PostgreSQL 16+ with PostGIS Extension
-- =========================================================================

-- 1. Enable Required Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. Domain A: Identity, Consents, Addresses, Roles & Tokens
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_provider_uid text NOT NULL UNIQUE,
  phone_e164 text UNIQUE,
  email text,
  display_name text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'closed')),
  locale text NOT NULL DEFAULT 'en-IN',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE user_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL,
  policy_version text NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  metadata_json jsonb
);
CREATE INDEX user_consents_user_purpose_idx ON user_consents(user_id, purpose);

CREATE TABLE addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label text,
  recipient_name text NOT NULL,
  phone_e164 text,
  line1 text NOT NULL,
  line2 text,
  landmark text,
  locality text,
  city text NOT NULL,
  postcode text,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  location geography(Point, 4326) GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography) STORED,
  service_note text,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX addresses_user_idx ON addresses(user_id);
CREATE INDEX addresses_location_gist ON addresses USING GIST(location);

CREATE TABLE role_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('customer', 'vendor_owner', 'vendor_staff', 'rider', 'admin_ops', 'finance_admin', 'super_admin')),
  resource_type text NOT NULL,
  resource_id text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role, resource_type, resource_id)
);
CREATE INDEX role_grants_user_active_idx ON role_grants(user_id, active);

CREATE TABLE device_push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
  token_hash text NOT NULL UNIQUE,
  encrypted_token text NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  invalidated_at timestamptz
);
CREATE INDEX device_push_tokens_user_idx ON device_push_tokens(user_id);

-- 3. Domain B: Vendors, Outlets, Commission Plans & Shift Exceptions
CREATE TABLE commission_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  commission_bps integer NOT NULL CHECK (commission_bps BETWEEN 0 AND 10000),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz,
  fee_rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  approved_by text
);

CREATE TABLE vendor_commission_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL,
  plan_id uuid NOT NULL REFERENCES commission_plans(id) ON DELETE RESTRICT,
  effective_from timestamptz NOT NULL,
  effective_to timestamptz,
  contract_object_key text
);

CREATE TABLE vendors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_name text NOT NULL,
  display_name text NOT NULL,
  entity_type text NOT NULL DEFAULT 'stall' CHECK (entity_type IN ('stall', 'truck', 'restaurant', 'cloud_kitchen')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'suspended', 'rejected')),
  commission_plan_id uuid REFERENCES commission_plans(id) ON DELETE SET NULL,
  contact_phone text,
  fssai_license_number text,
  gstin text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE vendor_commission_agreements
  ADD CONSTRAINT fk_vendor_commission_agreements_vendor
  FOREIGN KEY (vendor_id) REFERENCES vendors(id) ON DELETE RESTRICT;
CREATE INDEX vendor_commission_agreements_vendor_idx ON vendor_commission_agreements(vendor_id);

CREATE TABLE vendor_compliance_docs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  document_type text NOT NULL,
  encrypted_object_key text NOT NULL,
  issuing_authority text,
  registration_no_encrypted text,
  valid_from timestamptz,
  valid_to timestamptz,
  verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  reviewed_by text,
  reviewed_at timestamptz
);
CREATE INDEX vendor_compliance_docs_idx ON vendor_compliance_docs(vendor_id, document_type);

CREATE TABLE vendor_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'manager', 'staff')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (vendor_id, user_id, role)
);
CREATE INDEX vendor_members_user_idx ON vendor_members(user_id, active);

CREATE TABLE outlets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL REFERENCES vendors(id) ON DELETE RESTRICT,
  name text NOT NULL,
  description text,
  pickup_address text NOT NULL,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  pickup_geog geography(Point, 4326) GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography) STORED,
  schedule_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  capacity integer NOT NULL DEFAULT 5 CHECK (capacity > 0),
  prep_minutes integer NOT NULL DEFAULT 15 CHECK (prep_minutes > 0),
  service_radius_km_cap double precision NOT NULL DEFAULT 5.0 CHECK (service_radius_km_cap > 0),
  is_active boolean NOT NULL DEFAULT false,
  is_paused boolean NOT NULL DEFAULT true,
  verification_state text NOT NULL DEFAULT 'unverified' CHECK (verification_state IN ('unverified', 'verified', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX outlets_vendor_idx ON outlets(vendor_id);
CREATE INDEX outlets_active_idx ON outlets(is_active, is_paused);
CREATE INDEX outlets_pickup_gist ON outlets USING GIST(pickup_geog);

CREATE TABLE outlet_shift_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id uuid NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  begins_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'closed',
  reason text,
  CHECK (ends_at > begins_at)
);
CREATE INDEX outlet_shift_exceptions_idx ON outlet_shift_exceptions(outlet_id, begins_at, ends_at);

CREATE TABLE service_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  center_lat double precision NOT NULL,
  center_lng double precision NOT NULL,
  radius_meters integer NOT NULL DEFAULT 5000 CHECK (radius_meters > 0),
  active boolean NOT NULL DEFAULT true,
  max_delivery_minutes integer NOT NULL DEFAULT 35 CHECK (max_delivery_minutes > 0),
  config jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX service_zones_active_idx ON service_zones(active);

-- 4. Domain C: Catalog, Menus, Options & Inventory
CREATE TABLE menu_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id uuid NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);
CREATE INDEX menu_categories_lookup ON menu_categories(outlet_id, is_active);

CREATE TABLE menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id uuid NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES menu_categories(id) ON DELETE RESTRICT,
  name text NOT NULL,
  description text,
  base_price_paise bigint NOT NULL CHECK (base_price_paise >= 0),
  veg_kind text NOT NULL DEFAULT 'veg' CHECK (veg_kind IN ('veg', 'nonveg', 'egg', 'unknown')),
  available boolean NOT NULL DEFAULT true,
  max_qty_per_order integer NOT NULL DEFAULT 10 CHECK (max_qty_per_order > 0),
  image_object_key text,
  preparation_minutes integer NOT NULL DEFAULT 10 CHECK (preparation_minutes > 0),
  tax_category_code text NOT NULL DEFAULT 'FOOD_GST_5',
  item_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, id)
);
CREATE INDEX menu_items_lookup ON menu_items(outlet_id, category_id, available);

CREATE TABLE menu_option_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id uuid NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  name text NOT NULL,
  min_select integer NOT NULL DEFAULT 0 CHECK (min_select >= 0),
  max_select integer NOT NULL DEFAULT 1 CHECK (max_select >= min_select),
  sort_order integer NOT NULL DEFAULT 0
);
CREATE INDEX menu_option_groups_item_idx ON menu_option_groups(menu_item_id);

CREATE TABLE menu_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES menu_option_groups(id) ON DELETE CASCADE,
  name text NOT NULL,
  delta_price_paise bigint NOT NULL DEFAULT 0 CHECK (delta_price_paise >= 0),
  available boolean NOT NULL DEFAULT true
);
CREATE INDEX menu_options_group_idx ON menu_options(group_id, available);

CREATE TABLE inventory_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id uuid NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  menu_item_id uuid NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  quantity_available integer CHECK (quantity_available IS NULL OR quantity_available >= 0),
  available_override boolean,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  CHECK (ends_at > starts_at)
);
CREATE INDEX inventory_overrides_idx ON inventory_overrides(outlet_id, menu_item_id, starts_at, ends_at);

-- 5. Domain D: Customer Shopping (Carts, Quotes & Promotions)
CREATE TABLE carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  guest_token_hash text,
  outlet_id uuid NOT NULL REFERENCES outlets(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'checked_out', 'abandoned')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX user_active_cart_one ON carts(user_id) WHERE user_id IS NOT NULL AND status = 'active';
CREATE INDEX carts_guest_idx ON carts(guest_token_hash, status) WHERE guest_token_hash IS NOT NULL;

CREATE TABLE cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  menu_item_id uuid NOT NULL REFERENCES menu_items(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  selected_options_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  note text,
  observed_menu_version integer NOT NULL DEFAULT 1
);
CREATE INDEX cart_items_cart_idx ON cart_items(cart_id);

CREATE TABLE promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  rule_json jsonb NOT NULL,
  eligibility_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  funding_party text NOT NULL DEFAULT 'platform',
  total_budget_paise bigint NOT NULL CHECK (total_budget_paise >= 0),
  per_customer_limit integer NOT NULL DEFAULT 1 CHECK (per_customer_limit > 0),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  active boolean NOT NULL DEFAULT true,
  CHECK (ends_at > starts_at)
);

CREATE TABLE checkout_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  outlet_id uuid NOT NULL REFERENCES outlets(id) ON DELETE RESTRICT,
  address_id uuid NOT NULL REFERENCES addresses(id) ON DELETE RESTRICT,
  cart_id uuid REFERENCES carts(id) ON DELETE SET NULL,
  content_hash text NOT NULL,
  snapshot jsonb NOT NULL,
  food_subtotal_paise bigint NOT NULL CHECK (food_subtotal_paise >= 0),
  packaging_paise bigint NOT NULL DEFAULT 0 CHECK (packaging_paise >= 0),
  delivery_fee_paise bigint NOT NULL DEFAULT 0 CHECK (delivery_fee_paise >= 0),
  platform_fee_paise bigint NOT NULL DEFAULT 0 CHECK (platform_fee_paise >= 0),
  discount_paise bigint NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  tax_total_paise bigint NOT NULL DEFAULT 0 CHECK (tax_total_paise >= 0),
  payable_paise bigint NOT NULL CHECK (payable_paise >= 0),
  expires_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ordered', 'expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (payable_paise = food_subtotal_paise + packaging_paise + delivery_fee_paise + platform_fee_paise + tax_total_paise - discount_paise)
);
CREATE INDEX checkout_quotes_user_status_idx ON checkout_quotes(user_id, status);

-- 6. Domain E: Orders, Snapshots & Event Log
CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_order_no text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  outlet_id uuid NOT NULL REFERENCES outlets(id) ON DELETE RESTRICT,
  quote_id uuid NOT NULL UNIQUE REFERENCES checkout_quotes(id) ON DELETE RESTRICT,
  vendor_snapshot jsonb NOT NULL,
  address_snapshot jsonb NOT NULL,
  pricing_snapshot jsonb NOT NULL,
  status text NOT NULL DEFAULT 'placed'
    CHECK (status IN ('placed', 'accepted', 'preparing', 'ready_for_pickup', 'picked_up', 'en_route', 'delivered', 'cancelled', 'delivery_failed')),
  payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'authorized', 'captured', 'refunded', 'failed')),
  fulfillment_status text NOT NULL DEFAULT 'pending'
    CHECK (fulfillment_status IN ('pending', 'dispatched', 'fulfilled', 'cancelled')),
  food_subtotal_paise bigint NOT NULL CHECK (food_subtotal_paise >= 0),
  packaging_paise bigint NOT NULL DEFAULT 0 CHECK (packaging_paise >= 0),
  delivery_fee_paise bigint NOT NULL DEFAULT 0 CHECK (delivery_fee_paise >= 0),
  platform_fee_paise bigint NOT NULL DEFAULT 0 CHECK (platform_fee_paise >= 0),
  discount_paise bigint NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  tax_total_paise bigint NOT NULL DEFAULT 0 CHECK (tax_total_paise >= 0),
  total_paise bigint NOT NULL CHECK (total_paise >= 0),
  commission_bps integer NOT NULL DEFAULT 1000 CHECK (commission_bps BETWEEN 0 AND 10000),
  version integer NOT NULL DEFAULT 1,
  placed_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  ready_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  rejection_reason text,
  CHECK (total_paise = food_subtotal_paise + packaging_paise + delivery_fee_paise + platform_fee_paise + tax_total_paise - discount_paise)
);
CREATE INDEX orders_customer_idx ON orders(customer_id, placed_at DESC);
CREATE INDEX orders_outlet_idx ON orders(outlet_id, status, placed_at DESC);
CREATE INDEX orders_status_idx ON orders(status, placed_at);

CREATE TABLE promotion_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promotion_id uuid NOT NULL REFERENCES promotions(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  discount_paise bigint NOT NULL CHECK (discount_paise >= 0),
  status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'committed', 'reverted')),
  redeemed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX promotion_redemptions_idx ON promotion_redemptions(promotion_id, user_id);

CREATE TABLE order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id uuid REFERENCES menu_items(id) ON DELETE SET NULL,
  item_name_snapshot text NOT NULL,
  options_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price_paise bigint NOT NULL CHECK (unit_price_paise >= 0),
  line_total_paise bigint NOT NULL CHECK (line_total_paise >= 0),
  tax_components jsonb NOT NULL DEFAULT '[]'::jsonb,
  note text
);
CREATE INDEX order_items_order_idx ON order_items(order_id);

CREATE TABLE order_status_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_kind text,
  reason_code text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  metadata_json jsonb
);
CREATE INDEX order_status_events_idx ON order_status_events(order_id, occurred_at);

-- 7. Domain F: Delivery Operations
CREATE TABLE riders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  onboarding_status text NOT NULL DEFAULT 'pending' CHECK (onboarding_status IN ('pending', 'approved', 'suspended', 'rejected')),
  vehicle_type text,
  available boolean NOT NULL DEFAULT false,
  last_online_at timestamptz,
  payment_account_ref text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rider_compliance_docs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id uuid NOT NULL REFERENCES riders(id) ON DELETE CASCADE,
  document_type text NOT NULL,
  encrypted_object_key text NOT NULL,
  expiry_date timestamptz,
  verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  reviewed_by text
);
CREATE INDEX rider_compliance_docs_idx ON rider_compliance_docs(rider_id, document_type);

CREATE TABLE delivery_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
  rider_id uuid REFERENCES riders(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'searching'
    CHECK (status IN ('searching', 'offered', 'accepted', 'arrived_pickup', 'picked_up', 'arrived_dropoff', 'completed', 'cancelled')),
  assigned_at timestamptz,
  accepted_at timestamptz,
  arrived_pickup_at timestamptz,
  picked_up_at timestamptz,
  arrived_dropoff_at timestamptz,
  delivered_at timestamptz,
  expected_rider_pay_paise bigint CHECK (expected_rider_pay_paise IS NULL OR expected_rider_pay_paise >= 0),
  final_rider_pay_paise bigint CHECK (final_rider_pay_paise IS NULL OR final_rider_pay_paise >= 0),
  pickup_code_hash text,
  dropoff_code_hash text,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX rider_active_task_one ON delivery_tasks(rider_id)
  WHERE rider_id IS NOT NULL AND status IN ('offered', 'accepted', 'arrived_pickup', 'picked_up', 'arrived_dropoff');
CREATE INDEX delivery_tasks_rider_status_idx ON delivery_tasks(rider_id, status);

CREATE TABLE delivery_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES delivery_tasks(id) ON DELETE CASCADE,
  rider_id uuid NOT NULL REFERENCES riders(id) ON DELETE CASCADE,
  expected_pay_paise bigint NOT NULL CHECK (expected_pay_paise >= 0),
  expires_at timestamptz NOT NULL,
  response text,
  responded_at timestamptz,
  UNIQUE (task_id, rider_id, expires_at)
);
CREATE INDEX delivery_offers_rider_idx ON delivery_offers(rider_id, expires_at);

CREATE TABLE delivery_proofs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_task_id uuid NOT NULL REFERENCES delivery_tasks(id) ON DELETE CASCADE,
  method text NOT NULL,
  evidence_object_key text,
  confirmation_hash text,
  captured_at timestamptz NOT NULL DEFAULT now(),
  retention_until timestamptz
);
CREATE INDEX delivery_proofs_task_idx ON delivery_proofs(delivery_task_id);

-- 8. Domain G: Payments & Refunds
CREATE TABLE payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES checkout_quotes(id) ON DELETE RESTRICT,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  provider text NOT NULL,
  provider_order_id text NOT NULL,
  provider_payment_id text UNIQUE,
  status text NOT NULL DEFAULT 'created'
    CHECK (status IN ('created', 'processing', 'authorized', 'captured', 'failed', 'expired')),
  amount_paise bigint NOT NULL CHECK (amount_paise >= 0),
  currency char(3) NOT NULL DEFAULT 'INR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_order_id)
);
CREATE INDEX payment_attempts_order_idx ON payment_attempts(order_id);

CREATE TABLE payment_provider_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  provider_event_id text NOT NULL,
  event_type text NOT NULL,
  body_sha256 text NOT NULL,
  verified_at timestamptz NOT NULL,
  processed_at timestamptz,
  processing_status text NOT NULL DEFAULT 'received'
    CHECK (processing_status IN ('received', 'processed', 'failed', 'ignored')),
  error_code text,
  UNIQUE (provider, provider_event_id)
);
CREATE INDEX payment_provider_events_status_idx ON payment_provider_events(processing_status);

CREATE TABLE refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  payment_attempt_id uuid NOT NULL REFERENCES payment_attempts(id) ON DELETE RESTRICT,
  provider_refund_id text UNIQUE,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  reason_code text NOT NULL,
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'processing', 'processed', 'failed')),
  requested_by uuid REFERENCES users(id) ON DELETE SET NULL,
  approved_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);
CREATE INDEX refunds_order_idx ON refunds(order_id);

-- 9. Domain H: Double-Entry Financial Ledger, Settlements & Payouts
CREATE TABLE ledger_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_type text NOT NULL CHECK (owner_type IN ('platform', 'vendor', 'rider', 'customer')),
  owner_id uuid,
  account_type text NOT NULL,
  currency char(3) NOT NULL DEFAULT 'INR'
);
CREATE UNIQUE INDEX ledger_account_uni ON ledger_accounts(owner_type, COALESCE(owner_id, '00000000-0000-0000-0000-000000000000'::uuid), account_type, currency);

CREATE TABLE ledger_journals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  reference_type text NOT NULL,
  reference_id uuid NOT NULL,
  journal_type text NOT NULL,
  posting_status text NOT NULL DEFAULT 'draft' CHECK (posting_status IN ('draft', 'posted')),
  unique_key text NOT NULL UNIQUE,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ledger_journals_reference_idx ON ledger_journals(reference_type, reference_id);

CREATE TABLE ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_id uuid NOT NULL REFERENCES ledger_journals(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES ledger_accounts(id) ON DELETE RESTRICT,
  direction text NOT NULL CHECK (direction IN ('debit', 'credit')),
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  currency char(3) NOT NULL DEFAULT 'INR'
);
CREATE INDEX ledger_entries_journal_idx ON ledger_entries(journal_id);
CREATE INDEX ledger_entries_account_idx ON ledger_entries(account_id);

-- Double-Entry Trigger Functions
CREATE OR REPLACE FUNCTION ensure_balanced_posting() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  c record;
BEGIN
  IF NEW.posting_status = 'posted' AND OLD.posting_status = 'draft' THEN
    IF NOT EXISTS (SELECT 1 FROM ledger_entries WHERE journal_id = NEW.id) THEN
      RAISE EXCEPTION 'Cannot post empty journal %', NEW.id;
    END IF;
    FOR c IN SELECT currency,
      COALESCE(SUM(amount_paise) FILTER (WHERE direction = 'debit'), 0) AS dr,
      COALESCE(SUM(amount_paise) FILTER (WHERE direction = 'credit'), 0) AS cr
      FROM ledger_entries WHERE journal_id = NEW.id GROUP BY currency LOOP
      IF c.dr <> c.cr THEN
        RAISE EXCEPTION 'Journal % unbalanced in %: debit % vs credit %', NEW.id, c.currency, c.dr, c.cr;
      END IF;
    END LOOP;
  ELSIF OLD.posting_status = 'posted' THEN
    RAISE EXCEPTION 'Posted journals are immutable';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER before_ledger_journal_update
  BEFORE UPDATE ON ledger_journals
  FOR EACH ROW EXECUTE FUNCTION ensure_balanced_posting();

CREATE OR REPLACE FUNCTION guard_posted_ledger_entries() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  j uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN j := OLD.journal_id; ELSE j := NEW.journal_id; END IF;
  IF EXISTS (SELECT 1 FROM ledger_journals WHERE id = j AND posting_status = 'posted') THEN
    RAISE EXCEPTION 'Cannot modify entries of a posted journal';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

CREATE TRIGGER ledger_entries_immutable
  BEFORE INSERT OR UPDATE OR DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION guard_posted_ledger_entries();

CREATE TABLE payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid REFERENCES vendors(id) ON DELETE SET NULL,
  rider_id uuid REFERENCES riders(id) ON DELETE SET NULL,
  provider_transfer_id text UNIQUE,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  status text NOT NULL DEFAULT 'initiated' CHECK (status IN ('initiated', 'processing', 'settled', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz,
  CHECK (period_end >= period_start)
);
CREATE INDEX payouts_vendor_idx ON payouts(vendor_id, status);
CREATE INDEX payouts_rider_idx ON payouts(rider_id, status);

CREATE TABLE payout_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payout_id uuid NOT NULL REFERENCES payouts(id) ON DELETE CASCADE,
  ledger_journal_id uuid NOT NULL REFERENCES ledger_journals(id) ON DELETE RESTRICT,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0)
);
CREATE INDEX payout_items_payout_idx ON payout_items(payout_id);

CREATE TABLE reconciliation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  run_date timestamptz NOT NULL,
  input_object_key text,
  status text NOT NULL DEFAULT 'running',
  discrepancy_count integer NOT NULL DEFAULT 0
);

CREATE TABLE reconciliation_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES reconciliation_runs(id) ON DELETE CASCADE,
  reference_id text NOT NULL,
  discrepancy_type text NOT NULL,
  expected_paise bigint NOT NULL,
  observed_paise bigint NOT NULL,
  status text NOT NULL DEFAULT 'open',
  resolved_by text
);
CREATE INDEX reconciliation_cases_run_idx ON reconciliation_cases(run_id);

-- 10. Domain I: Reviews, Support, Outbox & Audit Logs
CREATE TABLE customer_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  outlet_id uuid NOT NULL REFERENCES outlets(id) ON DELETE RESTRICT,
  food_rating integer NOT NULL CHECK (food_rating BETWEEN 1 AND 5),
  delivery_rating integer CHECK (delivery_rating IS NULL OR delivery_rating BETWEEN 1 AND 5),
  review_text text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX customer_reviews_outlet_idx ON customer_reviews(outlet_id, food_rating);

CREATE TABLE support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  reporter_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  category text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'closed')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  assigned_admin_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX support_tickets_reporter_idx ON support_tickets(reporter_user_id);
CREATE INDEX support_tickets_status_priority_idx ON support_tickets(status, priority);

CREATE TABLE support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  body text NOT NULL,
  attachment_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_messages_ticket_idx ON support_messages(ticket_id);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('push', 'sms', 'in_app', 'email')),
  dedupe_key text NOT NULL UNIQUE,
  payload_json jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_status_idx ON notifications(user_id, status);

CREATE TABLE outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type text NOT NULL,
  aggregate_id uuid NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  unique_key text NOT NULL UNIQUE,
  attempts integer NOT NULL DEFAULT 0,
  available_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);
CREATE INDEX outbox_unpublished_idx ON outbox_events(available_at) WHERE published_at IS NULL;

CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_role text,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid,
  redacted_diff jsonb NOT NULL DEFAULT '{}'::jsonb,
  request_id text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_actor_idx ON audit_logs(actor_user_id, occurred_at);
CREATE INDEX audit_logs_resource_idx ON audit_logs(resource_type, resource_id);

CREATE TABLE feature_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  configuration_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  enabled boolean NOT NULL DEFAULT false,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
