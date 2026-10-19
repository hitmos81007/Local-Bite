import {
  ApiErrorSchema,
  CoordinatesSchema,
  HealthCheckResponseSchema,
  CreateQuoteRequestSchema,
  IndianPhoneNumberSchema,
  SyncIdentityRequestSchema,
  UpdateProfileRequestSchema,
  VendorInviteRequestSchema,
  AcceptVendorInviteRequestSchema,
  CreateVendorDraftSchema,
  UpdateVendorDraftSchema,
  ReviewVendorApplicationSchema,
  CreateMenuItemSchema,
  CreateOptionGroupSchema,
  ServiceabilityQuerySchema,
  AddCartItemSchema,
  UpdateCartItemSchema,
  MergeCartSchema,
  CreateAddressSchema,
  CreateCheckoutQuoteSchema,
  ValidatePromotionSchema,
  InitiateCheckoutSchema,
  VerifyPaymentSchema,
  RiderAvailabilitySchema,
  RiderLocationUpdateSchema,
  VerifyPickupSchema,
  VerifyDeliverySchema,
  ReportDeliveryIssueSchema,
} from './index';

describe('Shared Validation Schemas', () => {
  it('validates standard healthcheck responses', () => {
    const valid = {
      status: 'ok',
      service: 'localbite-api',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
    };
    expect(HealthCheckResponseSchema.safeParse(valid).success).toBe(true);

    const invalid = { status: 'error' };
    expect(HealthCheckResponseSchema.safeParse(invalid).success).toBe(false);
  });

  it('validates standard error envelopes', () => {
    const err = {
      error: {
        code: 'QUOTE_EXPIRED',
        message: 'Prices changed',
        request_id: 'req_123',
        retryable: false,
      },
    };
    expect(ApiErrorSchema.safeParse(err).success).toBe(true);
  });

  it('validates coordinates bounds', () => {
    expect(CoordinatesSchema.safeParse({ lat: 12.9352, lng: 77.6245 }).success).toBe(true);
    // Invalid lat (> 90)
    expect(CoordinatesSchema.safeParse({ lat: 95.0, lng: 77.0 }).success).toBe(false);
    // Invalid lng (> 180)
    expect(CoordinatesSchema.safeParse({ lat: 12.0, lng: 185.0 }).success).toBe(false);
  });

  it('validates quote creation requests with UUIDs and positive quantities', () => {
    const valid = {
      outlet_id: '123e4567-e89b-12d3-a456-426614174000',
      address_id: '123e4567-e89b-12d3-a456-426614174001',
      items: [
        {
          menu_item_id: '123e4567-e89b-12d3-a456-426614174002',
          quantity: 2,
          options: [{ option_id: '123e4567-e89b-12d3-a456-426614174003' }],
          note: 'Medium spice',
        },
      ],
    };
    expect(CreateQuoteRequestSchema.safeParse(valid).success).toBe(true);

    const invalidQuantity = {
      ...valid,
      items: [{ ...valid.items[0], quantity: 0 }],
    };
    expect(CreateQuoteRequestSchema.safeParse(invalidQuantity).success).toBe(false);
  });

  describe('Authentication & Identity Schemas', () => {
    it('validates Indian E.164 phone numbers', () => {
      expect(IndianPhoneNumberSchema.safeParse('+919876543210').success).toBe(true);
      expect(IndianPhoneNumberSchema.safeParse('+916123456789').success).toBe(true);
      expect(IndianPhoneNumberSchema.safeParse('+915123456789').success).toBe(false); // starts with 5
      expect(IndianPhoneNumberSchema.safeParse('9876543210').success).toBe(false); // missing +91
    });

    it('validates sync identity request', () => {
      const valid = {
        phone_e164: '+919876543210',
        email: 'customer@localbite.in',
        display_name: 'Mohit Kumar',
        role_hint: 'customer',
      };
      expect(SyncIdentityRequestSchema.safeParse(valid).success).toBe(true);

      const invalidRole = {
        ...valid,
        role_hint: 'super_admin', // Privilege escalation attempt rejected by schema!
      };
      expect(SyncIdentityRequestSchema.safeParse(invalidRole).success).toBe(false);
    });

    it('validates update profile request', () => {
      expect(
        UpdateProfileRequestSchema.safeParse({
          display_name: 'Anita Sharma',
          email: 'anita@example.com',
        }).success,
      ).toBe(true);

      // Name too short
      expect(
        UpdateProfileRequestSchema.safeParse({
          display_name: 'A',
        }).success,
      ).toBe(false);
    });

    it('validates vendor invite request', () => {
      const valid = {
        vendor_id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'chef@vendor.com',
        role: 'staff',
      };
      expect(VendorInviteRequestSchema.safeParse(valid).success).toBe(true);

      // Owner role cannot be invited through staff invite
      const invalidOwnerInvite = {
        ...valid,
        role: 'owner',
      };
      expect(VendorInviteRequestSchema.safeParse(invalidOwnerInvite).success).toBe(false);
    });

    it('validates accept invite request with token length', () => {
      expect(
        AcceptVendorInviteRequestSchema.safeParse({
          token: 'abcdef1234567890abcdef1234567890',
        }).success,
      ).toBe(true);

      expect(
        AcceptVendorInviteRequestSchema.safeParse({
          token: 'short',
        }).success,
      ).toBe(false);
    });
  });

  describe('Vendor Onboarding & Catalog Schemas', () => {
    it('validates vendor draft creation and updates', () => {
      const valid = {
        display_name: 'Sharma Chaat Bhandar',
        legal_name: 'Sharma Food Enterprises LLP',
        entity_type: 'stall',
        operating_city: 'Bengaluru',
      };
      expect(CreateVendorDraftSchema.safeParse(valid).success).toBe(true);

      // Name too short
      expect(CreateVendorDraftSchema.safeParse({ ...valid, display_name: 'S' }).success).toBe(
        false,
      );

      // FSSAI 14 digits validation in update draft
      expect(
        UpdateVendorDraftSchema.safeParse({
          fssai_license_number: '12345678901234',
        }).success,
      ).toBe(true);
      expect(
        UpdateVendorDraftSchema.safeParse({
          fssai_license_number: '12345', // Not 14 digits
        }).success,
      ).toBe(false);
    });

    it('validates review vendor application requires reason on reject or suspend', () => {
      const approve = {
        action: 'approve',
        notes: 'Verified FSSAI certificate',
        commission_bps: 1200,
      };
      expect(ReviewVendorApplicationSchema.safeParse(approve).success).toBe(true);

      const rejectWithoutReason = {
        action: 'reject',
      };
      expect(ReviewVendorApplicationSchema.safeParse(rejectWithoutReason).success).toBe(false);

      const rejectWithReason = {
        action: 'reject',
        reason: 'Expired food safety registration',
      };
      expect(ReviewVendorApplicationSchema.safeParse(rejectWithReason).success).toBe(true);
    });

    it('validates menu item price must be non-negative integer paise', () => {
      const validItem = {
        outlet_id: '123e4567-e89b-12d3-a456-426614174000',
        category_id: '123e4567-e89b-12d3-a456-426614174001',
        name: 'Pani Puri (6 pcs)',
        base_price_paise: 6000, // ₹60
        veg_kind: 'veg',
      };
      expect(CreateMenuItemSchema.safeParse(validItem).success).toBe(true);

      // Negative price rejected
      expect(
        CreateMenuItemSchema.safeParse({
          ...validItem,
          base_price_paise: -500,
        }).success,
      ).toBe(false);

      // Non-integer price rejected
      expect(
        CreateMenuItemSchema.safeParse({
          ...validItem,
          base_price_paise: 60.5,
        }).success,
      ).toBe(false);
    });

    it('enforces option group max_select >= min_select constraint', () => {
      const validGroup = {
        menu_item_id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Spice Level',
        min_select: 1,
        max_select: 1,
      };
      expect(CreateOptionGroupSchema.safeParse(validGroup).success).toBe(true);

      const invalidGroup = {
        menu_item_id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Toppings',
        min_select: 3,
        max_select: 1, // max < min is invalid!
      };
      expect(CreateOptionGroupSchema.safeParse(invalidGroup).success).toBe(false);
    });
  });

  describe('Customer Discovery & Cart Schemas', () => {
    it('validates serviceability query coordinates', () => {
      expect(ServiceabilityQuerySchema.safeParse({ lat: '12.9352', lng: '77.6245' }).success).toBe(
        true,
      );
      expect(ServiceabilityQuerySchema.safeParse({ lat: 100, lng: 77 }).success).toBe(false); // lat > 90
      expect(ServiceabilityQuerySchema.safeParse({ lat: 12, lng: 200 }).success).toBe(false); // lng > 180
    });

    it('validates add to cart item schema with UUIDs and quantities', () => {
      const valid = {
        outlet_id: '123e4567-e89b-12d3-a456-426614174000',
        menu_item_id: '123e4567-e89b-12d3-a456-426614174001',
        quantity: 2,
        selected_option_ids: ['123e4567-e89b-12d3-a456-426614174002'],
        note: 'Make it extra crispy',
      };
      expect(AddCartItemSchema.safeParse(valid).success).toBe(true);

      // Quantity 0 is invalid
      expect(AddCartItemSchema.safeParse({ ...valid, quantity: 0 }).success).toBe(false);

      // Negative quantity is invalid
      expect(AddCartItemSchema.safeParse({ ...valid, quantity: -1 }).success).toBe(false);

      // Non-UUID outlet is invalid
      expect(AddCartItemSchema.safeParse({ ...valid, outlet_id: 'not-a-uuid' }).success).toBe(
        false,
      );
    });

    it('validates update cart item schema', () => {
      expect(UpdateCartItemSchema.safeParse({ quantity: 3 }).success).toBe(true);
      expect(UpdateCartItemSchema.safeParse({ quantity: 0 }).success).toBe(true); // 0 quantity signals removal
      expect(UpdateCartItemSchema.safeParse({ quantity: 60 }).success).toBe(false); // max 50
    });

    it('validates merge cart schema requires guest token', () => {
      expect(MergeCartSchema.safeParse({ guest_token: 'guest_token_12345' }).success).toBe(true);
      expect(MergeCartSchema.safeParse({ guest_token: 'short' }).success).toBe(false);
    });
  });

  describe('Checkout, Addresses & Payments Schemas (Phase 06)', () => {
    it('validates customer address creation with Indian fields', () => {
      const valid = {
        recipient_name: 'Mohit Rao',
        phone_e164: '+919876543210',
        line1: 'Flat 402, Sai Residency',
        line2: '12th Main, 5th Cross',
        landmark: 'Opposite Empire Restaurant',
        locality: 'Koramangala 5th Block',
        city: 'Bengaluru',
        postcode: '560095',
        latitude: 12.9352,
        longitude: 77.6245,
        service_note: 'Ring bell twice',
        label: 'Home',
        is_default: true,
      };
      expect(CreateAddressSchema.safeParse(valid).success).toBe(true);

      // Missing line1
      expect(CreateAddressSchema.safeParse({ ...valid, line1: '' }).success).toBe(false);

      // Invalid latitude
      expect(CreateAddressSchema.safeParse({ ...valid, latitude: 120 }).success).toBe(false);
    });

    it('validates checkout quote request', () => {
      const valid = {
        outlet_id: '123e4567-e89b-12d3-a456-426614174000',
        address_id: '123e4567-e89b-12d3-a456-426614174001',
        promo_code: 'LOCAL10',
      };
      expect(CreateCheckoutQuoteSchema.safeParse(valid).success).toBe(true);
      expect(CreateCheckoutQuoteSchema.safeParse({ ...valid, outlet_id: 'invalid' }).success).toBe(
        false,
      );
    });

    it('validates promotion validation request', () => {
      expect(
        ValidatePromotionSchema.safeParse({
          code: 'STREETFEAST',
          outlet_id: '123e4567-e89b-12d3-a456-426614174000',
        }).success,
      ).toBe(true);

      expect(
        ValidatePromotionSchema.safeParse({
          code: 'S', // too short
          outlet_id: '123e4567-e89b-12d3-a456-426614174000',
        }).success,
      ).toBe(false);
    });

    it('validates checkout initiation with idempotency key', () => {
      const valid = {
        quote_id: '123e4567-e89b-12d3-a456-426614174000',
        idempotency_key: 'idem_key_12345678',
      };
      expect(InitiateCheckoutSchema.safeParse(valid).success).toBe(true);
      expect(InitiateCheckoutSchema.safeParse({ ...valid, idempotency_key: 'short' }).success).toBe(
        false,
      );
    });

    it('validates payment verification payload', () => {
      const valid = {
        payment_attempt_id: '123e4567-e89b-12d3-a456-426614174000',
        razorpay_order_id: 'order_DA12345678',
        razorpay_payment_id: 'pay_DA12345678',
        razorpay_signature: '9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b',
      };
      expect(VerifyPaymentSchema.safeParse(valid).success).toBe(true);
      expect(VerifyPaymentSchema.safeParse({ ...valid, razorpay_signature: 'short' }).success).toBe(
        false,
      );
    });

    it('validates rider availability schema', () => {
      const res = RiderAvailabilitySchema.safeParse({
        is_available: true,
        service_zone_id: 'zone-1',
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.isAvailable).toBe(true);
        expect(res.data.serviceZoneId).toBe('zone-1');
      }
    });

    it('validates rider location update schema', () => {
      const valid = { latitude: 12.9352, longitude: 77.6245, accuracy: 12.5, speed: 4.2 };
      expect(RiderLocationUpdateSchema.safeParse(valid).success).toBe(true);
      expect(
        RiderLocationUpdateSchema.safeParse({ latitude: 120, longitude: 77.6245 }).success,
      ).toBe(false);
    });

    it('validates pickup verification 4-digit code', () => {
      expect(VerifyPickupSchema.safeParse({ pickup_code: '4821' }).success).toBe(true);
      expect(VerifyPickupSchema.safeParse({ pickupCode: '4821' }).success).toBe(true);
      expect(VerifyPickupSchema.safeParse({ pickup_code: '482' }).success).toBe(false); // must be 4 digits
      expect(VerifyPickupSchema.safeParse({ pickup_code: 'abcd' }).success).toBe(false); // must be numeric
    });

    it('validates delivery verification OTP', () => {
      expect(VerifyDeliverySchema.safeParse({ dropoff_otp: '7193' }).success).toBe(true);
      expect(VerifyDeliverySchema.safeParse({ dropoffOtp: '7193' }).success).toBe(true);
      expect(VerifyDeliverySchema.safeParse({ otp: '7193' }).success).toBe(true);
      expect(VerifyDeliverySchema.safeParse({ otp: '71930' }).success).toBe(false); // 5 digits invalid
    });

    it('validates delivery issue reporting schema', () => {
      const valid = {
        issue_type: 'customer_unreachable',
        description: 'Customer phone is switched off at destination',
      };
      expect(ReportDeliveryIssueSchema.safeParse(valid).success).toBe(true);
      expect(
        ReportDeliveryIssueSchema.safeParse({
          issue_type: 'customer_unreachable',
          description: 'x',
        }).success,
      ).toBe(false);
    });
  });
});
