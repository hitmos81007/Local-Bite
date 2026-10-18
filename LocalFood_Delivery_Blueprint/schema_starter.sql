-- LocalBite initial PostgreSQL 16+ / PostGIS foundation migration.
-- Intentionally partial: see 05_Backend_Database_Schema.md for remaining tables.
-- Amounts are integer paise. Timestamps UTC. Run as migration owner, NOT customer.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), auth_provider_uid text NOT NULL UNIQUE,
 phone_e164 text UNIQUE, email text, display_name text,
 status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','closed')),
 locale text NOT NULL DEFAULT 'en-IN', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE addresses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
 label text, recipient_name text NOT NULL, phone_e164 text, line1 text NOT NULL,
 line2 text, landmark text, locality text, city text NOT NULL, postcode text,
 location geography(Point,4326) NOT NULL, service_note text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX addresses_user_idx ON addresses(user_id);
CREATE TABLE service_zones (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
 polygon geography(Polygon,4326) NOT NULL, active boolean NOT NULL DEFAULT true,
 config jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX service_zones_geom_gist ON service_zones USING GIST(polygon);
CREATE TABLE commission_plans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
 commission_bps integer NOT NULL CHECK (commission_bps BETWEEN 0 AND 10000),
 effective_from timestamptz NOT NULL, effective_to timestamptz,
 fee_rules jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE TABLE vendors (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), legal_name text NOT NULL,
 display_name text NOT NULL, status text NOT NULL DEFAULT 'pending'
 CHECK (status IN ('pending','approved','suspended','rejected')),
 commission_plan_id uuid REFERENCES commission_plans(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE vendor_members (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), vendor_id uuid NOT NULL REFERENCES vendors(id),
 user_id uuid NOT NULL REFERENCES users(id),
 role text NOT NULL CHECK (role IN ('owner','manager','staff')),
 active boolean NOT NULL DEFAULT true, UNIQUE(vendor_id,user_id,role)
);
CREATE TABLE outlets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), vendor_id uuid NOT NULL REFERENCES vendors(id),
 name text NOT NULL, pickup_geog geography(Point,4326) NOT NULL,
 pickup_address text NOT NULL, schedule_json jsonb NOT NULL DEFAULT '{}'::jsonb,
 capacity integer NOT NULL DEFAULT 5 CHECK (capacity > 0), prep_minutes integer NOT NULL DEFAULT 15 CHECK (prep_minutes > 0),
 is_active boolean NOT NULL DEFAULT false, is_paused boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX outlets_pickup_gist ON outlets USING GIST(pickup_geog);
CREATE INDEX outlets_active_idx ON outlets(is_active,is_paused);
CREATE TABLE menu_categories (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), outlet_id uuid NOT NULL REFERENCES outlets(id),
 name text NOT NULL, sort_order integer NOT NULL DEFAULT 0, is_active boolean NOT NULL DEFAULT true
);
CREATE TABLE menu_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), outlet_id uuid NOT NULL REFERENCES outlets(id),
 category_id uuid NOT NULL REFERENCES menu_categories(id), name text NOT NULL, description text,
 base_price_paise bigint NOT NULL CHECK (base_price_paise >= 0),
 veg_kind text CHECK (veg_kind IN ('veg','nonveg','egg','unknown')),
 available boolean NOT NULL DEFAULT true, image_object_key text,
 item_version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(outlet_id,id)
);
CREATE INDEX menu_items_lookup ON menu_items(outlet_id,category_id,available);
CREATE TABLE menu_option_groups (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), menu_item_id uuid NOT NULL REFERENCES menu_items(id),
 name text NOT NULL, min_select integer NOT NULL DEFAULT 0 CHECK (min_select >= 0),
 max_select integer NOT NULL DEFAULT 1 CHECK (max_select >= min_select)
);
CREATE TABLE menu_options (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), group_id uuid NOT NULL REFERENCES menu_option_groups(id),
 name text NOT NULL, delta_price_paise bigint NOT NULL DEFAULT 0, available boolean NOT NULL DEFAULT true
);
CREATE TABLE checkout_quotes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
 outlet_id uuid NOT NULL REFERENCES outlets(id), address_id uuid NOT NULL REFERENCES addresses(id),
 content_hash text NOT NULL, snapshot jsonb NOT NULL,
 food_subtotal_paise bigint NOT NULL CHECK (food_subtotal_paise >= 0),
 packaging_paise bigint NOT NULL DEFAULT 0 CHECK (packaging_paise >= 0),
 delivery_fee_paise bigint NOT NULL DEFAULT 0 CHECK (delivery_fee_paise >= 0),
 platform_fee_paise bigint NOT NULL DEFAULT 0 CHECK (platform_fee_paise >= 0),
 discount_paise bigint NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
 tax_total_paise bigint NOT NULL DEFAULT 0 CHECK (tax_total_paise >= 0),
 payable_paise bigint NOT NULL CHECK (payable_paise >= 0),
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (payable_paise = food_subtotal_paise + packaging_paise + delivery_fee_paise + platform_fee_paise + tax_total_paise - discount_paise)
);
CREATE TABLE orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), public_order_no text NOT NULL UNIQUE,
 customer_id uuid NOT NULL REFERENCES users(id), outlet_id uuid NOT NULL REFERENCES outlets(id),
 quote_id uuid NOT NULL UNIQUE REFERENCES checkout_quotes(id),
 vendor_snapshot jsonb NOT NULL, address_snapshot jsonb NOT NULL, pricing_snapshot jsonb NOT NULL,
 status text NOT NULL DEFAULT 'placed'
 CHECK (status IN ('placed','accepted','preparing','ready_for_pickup','picked_up','en_route','delivered','cancelled','delivery_failed')),
 total_paise bigint NOT NULL CHECK (total_paise >= 0),
 commission_bps integer NOT NULL CHECK (commission_bps BETWEEN 0 AND 10000),
 version integer NOT NULL DEFAULT 1, placed_at timestamptz NOT NULL DEFAULT now(),
 accepted_at timestamptz, delivered_at timestamptz
);
CREATE INDEX orders_customer_idx ON orders(customer_id,placed_at DESC);
CREATE INDEX orders_outlet_idx ON orders(outlet_id,status,placed_at DESC);
CREATE INDEX orders_status_idx ON orders(status,placed_at);
CREATE TABLE order_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id),
 item_id uuid REFERENCES menu_items(id), item_name_snapshot text NOT NULL,
 options_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb, quantity integer NOT NULL CHECK (quantity > 0),
 unit_price_paise bigint NOT NULL CHECK (unit_price_paise >= 0),
 line_total_paise bigint NOT NULL CHECK (line_total_paise >= 0), tax_components jsonb NOT NULL DEFAULT '[]'::jsonb
);
CREATE TABLE order_status_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id),
 from_status text, to_status text NOT NULL, actor_id uuid REFERENCES users(id),
 reason_code text, occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_events_order_idx ON order_status_events(order_id,occurred_at);
CREATE TABLE payment_attempts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid NOT NULL REFERENCES checkout_quotes(id),
 order_id uuid REFERENCES orders(id), provider text NOT NULL,
 provider_order_id text NOT NULL, provider_payment_id text UNIQUE,
 status text NOT NULL DEFAULT 'created'
 CHECK(status IN ('created','processing','authorized','captured','failed','expired')),
 amount_paise bigint NOT NULL CHECK(amount_paise >= 0),
 currency char(3) NOT NULL DEFAULT 'INR', created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(provider,provider_order_id)
);
CREATE TABLE payment_provider_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), provider text NOT NULL,
 provider_event_id text NOT NULL, event_type text NOT NULL, body_sha256 text NOT NULL,
 verified_at timestamptz NOT NULL, processed_at timestamptz,
 processing_status text NOT NULL DEFAULT 'received',
 UNIQUE(provider,provider_event_id)
);
CREATE TABLE refunds (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id),
 payment_attempt_id uuid NOT NULL REFERENCES payment_attempts(id),
 provider_refund_id text UNIQUE, amount_paise bigint NOT NULL CHECK(amount_paise > 0),
 reason_code text NOT NULL, status text NOT NULL DEFAULT 'requested',
 requested_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE riders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL UNIQUE REFERENCES users(id),
 onboarding_status text NOT NULL DEFAULT 'pending', vehicle_type text,
 available boolean NOT NULL DEFAULT false
);
CREATE TABLE delivery_tasks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL UNIQUE REFERENCES orders(id),
 rider_id uuid REFERENCES riders(id), status text NOT NULL DEFAULT 'searching'
 CHECK (status IN ('searching','offered','accepted','arrived_pickup','picked_up','arrived_dropoff','completed','cancelled')),
 expected_rider_pay_paise bigint CHECK(expected_rider_pay_paise >= 0),
 pickup_code_hash text, dropoff_code_hash text, version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX rider_active_task_one ON delivery_tasks(rider_id)
 WHERE rider_id IS NOT NULL AND status IN ('offered','accepted','arrived_pickup','picked_up','arrived_dropoff');
CREATE TABLE delivery_offers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), task_id uuid NOT NULL REFERENCES delivery_tasks(id),
 rider_id uuid NOT NULL REFERENCES riders(id), expected_pay_paise bigint NOT NULL CHECK(expected_pay_paise >= 0),
 expires_at timestamptz NOT NULL, response text, responded_at timestamptz
);
CREATE TABLE ledger_accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_type text NOT NULL,
 owner_id uuid, account_type text NOT NULL, currency char(3) NOT NULL DEFAULT 'INR'
);
CREATE UNIQUE INDEX ledger_account_uni ON ledger_accounts(owner_type,COALESCE(owner_id,'00000000-0000-0000-0000-000000000000'::uuid),account_type,currency);
CREATE TABLE ledger_journals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid REFERENCES orders(id),
 reference_type text NOT NULL, reference_id uuid NOT NULL,
 journal_type text NOT NULL, posting_status text NOT NULL DEFAULT 'draft'
 CHECK (posting_status IN ('draft','posted')),
 unique_key text NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ledger_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), journal_id uuid NOT NULL REFERENCES ledger_journals(id),
 account_id uuid NOT NULL REFERENCES ledger_accounts(id),
 direction text NOT NULL CHECK(direction IN ('debit','credit')),
 amount_paise bigint NOT NULL CHECK(amount_paise > 0), currency char(3) NOT NULL DEFAULT 'INR'
);
-- Posting gate: balance debit and credit by currency before changing journal draft to posted.
CREATE FUNCTION ensure_balanced_posting() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c record;
BEGIN
 IF NEW.posting_status = 'posted' AND OLD.posting_status = 'draft' THEN
   IF NOT EXISTS (SELECT 1 FROM ledger_entries WHERE journal_id = NEW.id) THEN
     RAISE EXCEPTION 'Cannot post empty journal %', NEW.id;
   END IF;
   FOR c IN SELECT currency,
      COALESCE(SUM(amount_paise) FILTER (WHERE direction='debit'),0) AS dr,
      COALESCE(SUM(amount_paise) FILTER (WHERE direction='credit'),0) AS cr
      FROM ledger_entries WHERE journal_id = NEW.id GROUP BY currency LOOP
     IF c.dr <> c.cr THEN RAISE EXCEPTION 'Journal % unbalanced in %: % vs %',NEW.id,c.currency,c.dr,c.cr; END IF;
   END LOOP;
 ELSIF OLD.posting_status = 'posted' THEN
   RAISE EXCEPTION 'Posted journals are immutable';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER before_ledger_journal_update BEFORE UPDATE ON ledger_journals
 FOR EACH ROW EXECUTE FUNCTION ensure_balanced_posting();
CREATE FUNCTION guard_posted_ledger_entries() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE j uuid;
BEGIN
 IF TG_OP = 'DELETE' THEN j := OLD.journal_id; ELSE j := NEW.journal_id; END IF;
 IF EXISTS(SELECT 1 FROM ledger_journals WHERE id=j AND posting_status='posted') THEN
   RAISE EXCEPTION 'Cannot modify entries of a posted journal';
 END IF;
 IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
CREATE TRIGGER ledger_entries_immutable BEFORE INSERT OR UPDATE OR DELETE ON ledger_entries
 FOR EACH ROW EXECUTE FUNCTION guard_posted_ledger_entries();
CREATE TABLE outbox_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), aggregate_type text NOT NULL,
 aggregate_id uuid NOT NULL, event_type text NOT NULL, payload jsonb NOT NULL,
 unique_key text NOT NULL UNIQUE, attempts integer NOT NULL DEFAULT 0,
 available_at timestamptz NOT NULL DEFAULT now(), published_at timestamptz
);
CREATE INDEX outbox_unpublished_idx ON outbox_events(available_at) WHERE published_at IS NULL;
CREATE TABLE audit_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_user_id uuid REFERENCES users(id),
 action text NOT NULL, resource_type text NOT NULL, resource_id uuid,
 redacted_diff jsonb NOT NULL DEFAULT '{}'::jsonb, request_id text,
 occurred_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
-- TODO for production: full role grants, compliance docs, consents, payouts, reconciliation,
-- admin approval threshold, tax configuration tables, fraud defenses, geofencing validation,
-- RLS as appropriate, SQL-level audit append-only permissions, payment refund caps,
-- double-entry journal posting via a locked transactional service, retry-safe dispatch and migrations.
