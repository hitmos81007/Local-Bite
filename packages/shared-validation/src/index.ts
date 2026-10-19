import { z } from 'zod';
import {
  OrderStatus,
  PaymentStatus,
  DeliveryTaskStatus,
  VendorStatus,
  VendorOnboardingStatus,
  VendorEntityType,
  OutletType,
  VegKind,
  RejectReasonCode,
} from '@localbite/shared-types';

/**
 * Standard Error Envelope
 * Source: 09_API_Contracts.md Section 8
 */
export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    request_id: z.string(),
    retryable: z.boolean().default(false),
  }),
});

export type ApiError = z.infer<typeof ApiErrorSchema>;

/**
 * Health Check Response Schema
 */
export const HealthCheckResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  version: z.string(),
  timestamp: z.string(),
});

export type HealthCheckResponse = z.infer<typeof HealthCheckResponseSchema>;

/**
 * Pagination Query Parameters
 */
export const PaginationQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().min(1).max(50).default(20),
});

export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

/**
 * Geographic Coordinate Validation
 */
export const CoordinatesSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export type Coordinates = z.infer<typeof CoordinatesSchema>;

/**
 * Quote Request & Response Contracts
 */
export const QuoteItemOptionSchema = z.object({
  option_id: z.string().uuid(),
});

export const QuoteItemSchema = z.object({
  menu_item_id: z.string().uuid(),
  quantity: z.number().int().positive(),
  options: z.array(QuoteItemOptionSchema).default([]),
  note: z.string().max(200).optional(),
});

export const CreateQuoteRequestSchema = z.object({
  outlet_id: z.string().uuid(),
  address_id: z.string().uuid(),
  items: z.array(QuoteItemSchema).min(1),
  promo_code: z.string().optional(),
});

export type CreateQuoteRequest = z.infer<typeof CreateQuoteRequestSchema>;

export const QuoteResponseSchema = z.object({
  quote_id: z.string().uuid(),
  outlet_id: z.string().uuid(),
  expires_at: z.string(),
  currency: z.literal('INR'),
  food_subtotal_paise: z.number().int().nonnegative(),
  packaging_paise: z.number().int().nonnegative(),
  delivery_fee_paise: z.number().int().nonnegative(),
  platform_fee_paise: z.number().int().nonnegative(),
  discount_paise: z.number().int().nonnegative(),
  tax_total_paise: z.number().int().nonnegative(),
  payable_paise: z.number().int().nonnegative(),
  quote_hash: z.string(),
  warnings: z.array(z.string()).default([]),
});

export type QuoteResponse = z.infer<typeof QuoteResponseSchema>;

/**
 * Payment Intent Request & Response Contracts
 */
export const CreatePaymentIntentRequestSchema = z.object({
  quote_id: z.string().uuid(),
});

export type CreatePaymentIntentRequest = z.infer<typeof CreatePaymentIntentRequestSchema>;

export const PaymentIntentResponseSchema = z.object({
  payment_attempt_id: z.string().uuid(),
  provider: z.literal('razorpay'),
  provider_order_id: z.string(),
  amount_paise: z.number().int().positive(),
  currency: z.literal('INR'),
  status: z.nativeEnum(PaymentStatus),
});

export type PaymentIntentResponse = z.infer<typeof PaymentIntentResponseSchema>;

/**
 * Order Response Contract
 */
export const OrderResponseSchema = z.object({
  order_id: z.string().uuid(),
  order_number: z.string(),
  outlet_id: z.string().uuid(),
  status: z.nativeEnum(OrderStatus),
  total_paise: z.number().int().positive(),
  placed_at: z.string(),
  accepted_at: z.string().nullable(),
  delivered_at: z.string().nullable(),
});

export type OrderResponse = z.infer<typeof OrderResponseSchema>;

/**
 * Delivery Task Response Contract
 */
export const DeliveryTaskResponseSchema = z.object({
  task_id: z.string().uuid(),
  order_id: z.string().uuid(),
  rider_id: z.string().uuid().nullable(),
  status: z.nativeEnum(DeliveryTaskStatus),
  expected_rider_pay_paise: z.number().int().nonnegative(),
});

export type DeliveryTaskResponse = z.infer<typeof DeliveryTaskResponseSchema>;

/**
 * =========================================================================
 * AUTHENTICATION & IDENTITY SCHEMAS (Phase 03)
 * =========================================================================
 */

export const IndianPhoneNumberSchema = z
  .string()
  .regex(/^\+91[6-9]\d{9}$/, 'Must be a valid Indian E.164 mobile number (+91XXXXXXXXXX)');

export const SyncIdentityRequestSchema = z.object({
  phone_e164: IndianPhoneNumberSchema.optional(),
  email: z.string().email().optional(),
  display_name: z.string().min(1).max(100).optional(),
  role_hint: z.enum(['customer', 'rider']).optional(),
});

export type SyncIdentityRequest = z.infer<typeof SyncIdentityRequestSchema>;

export const UpdateProfileRequestSchema = z.object({
  display_name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email().optional(),
  locale: z.string().max(10).default('en-IN'),
});

export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;

export const VendorInviteRequestSchema = z.object({
  vendor_id: z.string().uuid(),
  email: z.string().email(),
  role: z.enum(['manager', 'staff']),
});

export type VendorInviteRequest = z.infer<typeof VendorInviteRequestSchema>;

export const AcceptVendorInviteRequestSchema = z.object({
  token: z.string().min(16).max(128),
});

export type AcceptVendorInviteRequest = z.infer<typeof AcceptVendorInviteRequestSchema>;

export const RiderReviewRequestSchema = z.object({
  status: z.enum(['approved', 'suspended', 'rejected']),
  reason: z.string().min(3).max(500),
});

export type RiderReviewRequest = z.infer<typeof RiderReviewRequestSchema>;

export const UserStatusUpdateSchema = z.object({
  status: z.enum(['active', 'suspended', 'closed']),
  reason: z.string().min(3).max(500),
});

export type UserStatusUpdate = z.infer<typeof UserStatusUpdateSchema>;

/**
 * =========================================================================
 * VENDOR ONBOARDING & OUTLET SCHEMAS (Phase 04)
 * =========================================================================
 */

export const VendorStatusSchema = z.nativeEnum(VendorStatus);
export type VendorStatusSchemaType = z.infer<typeof VendorStatusSchema>;

export const VendorOnboardingStatusSchema = z.nativeEnum(VendorOnboardingStatus);
export type VendorOnboardingStatusSchemaType = z.infer<typeof VendorOnboardingStatusSchema>;

export const CreateVendorDraftSchema = z.object({
  display_name: z.string().min(2, 'Display name must be at least 2 characters').max(100),
  legal_name: z.string().min(2, 'Legal name must be at least 2 characters').max(100),
  entity_type: z.nativeEnum(VendorEntityType).default(VendorEntityType.STALL),
  description: z.string().max(500).optional(),
  operating_city: z.string().min(2).max(100).default('Bengaluru'),
  primary_cuisine: z.string().max(100).optional(),
  contact_phone: IndianPhoneNumberSchema.optional(),
  social_links: z.record(z.string()).default({}),
});
export type CreateVendorDraft = z.input<typeof CreateVendorDraftSchema>;

export const UpdateVendorDraftSchema = CreateVendorDraftSchema.partial().extend({
  logo_object_key: z.string().optional().nullable(),
  fssai_license_number: z
    .string()
    .regex(/^\d{14}$/, 'FSSAI license must be 14 numeric digits')
    .optional()
    .nullable(),
  gstin: z
    .string()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid GSTIN format')
    .optional()
    .nullable(),
});
export type UpdateVendorDraft = z.input<typeof UpdateVendorDraftSchema>;

export const SubmitVendorOnboardingSchema = z.object({
  vendor_id: z.string().uuid(),
});
export type SubmitVendorOnboarding = z.infer<typeof SubmitVendorOnboardingSchema>;

export const ReviewVendorApplicationSchema = z
  .object({
    action: z.enum(['approve', 'reject', 'request_info', 'suspend']),
    notes: z.string().max(500).optional(),
    reason: z.string().min(3).max(500).optional(),
    commission_bps: z.number().int().min(500).max(3000).optional(),
  })
  .refine(
    (data) => (data.action === 'reject' || data.action === 'suspend' ? !!data.reason : true),
    {
      message: 'Reason is required when rejecting or suspending an application',
      path: ['reason'],
    },
  );
export type ReviewVendorApplication = z.infer<typeof ReviewVendorApplicationSchema>;

export const CreateOutletSchema = z.object({
  vendor_id: z.string().uuid(),
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
  outlet_type: z.nativeEnum(OutletType).default(OutletType.FIXED),
  current_serving_location: z.string().max(200).optional(),
  pickup_address: z.string().min(5).max(300),
  pincode: z
    .string()
    .regex(/^\d{6}$/, 'Indian pincode must be exactly 6 digits')
    .optional(),
  contact_phone: IndianPhoneNumberSchema.optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  schedule_json: z.record(z.unknown()).default({}),
  capacity: z.number().int().min(1).max(50).default(5),
  prep_minutes: z.number().int().min(1).max(120).default(15),
  service_radius_km_cap: z.number().min(0.5).max(25.0).default(5.0),
  service_zone_id: z.string().uuid().optional(),
});
export type CreateOutlet = z.input<typeof CreateOutletSchema>;

export const UpdateOutletSchema = CreateOutletSchema.partial();
export type UpdateOutlet = z.input<typeof UpdateOutletSchema>;

export const OutletPauseToggleSchema = z.object({
  is_paused: z.boolean(),
  reason: z.string().max(200).optional(),
  paused_until: z.string().datetime().optional(),
});
export type OutletPauseToggle = z.infer<typeof OutletPauseToggleSchema>;

export const CreateMenuCategorySchema = z.object({
  outlet_id: z.string().uuid(),
  name: z.string().min(1, 'Category name required').max(80),
  description: z.string().max(200).optional(),
  sort_order: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});
export type CreateMenuCategory = z.input<typeof CreateMenuCategorySchema>;

export const UpdateMenuCategorySchema = CreateMenuCategorySchema.partial();
export type UpdateMenuCategory = z.input<typeof UpdateMenuCategorySchema>;

export const CreateMenuItemSchema = z.object({
  outlet_id: z.string().uuid(),
  category_id: z.string().uuid(),
  name: z.string().min(1, 'Item name required').max(100),
  description: z.string().max(500).optional(),
  base_price_paise: z.number().int().min(0, 'Price must be non-negative integer paise'),
  veg_kind: z.nativeEnum(VegKind).default(VegKind.VEG),
  available: z.boolean().default(true),
  max_qty_per_order: z.number().int().min(1).max(50).default(10),
  image_object_key: z.string().optional().nullable(),
  preparation_minutes: z.number().int().min(1).max(120).default(10),
  tax_category_code: z.string().default('FOOD_GST_5'),
});
export type CreateMenuItem = z.input<typeof CreateMenuItemSchema>;

export const UpdateMenuItemSchema = CreateMenuItemSchema.partial().extend({
  is_archived: z.boolean().optional(),
});
export type UpdateMenuItem = z.input<typeof UpdateMenuItemSchema>;

export const MenuItemAvailabilitySchema = z.object({
  available: z.boolean(),
});
export type MenuItemAvailability = z.infer<typeof MenuItemAvailabilitySchema>;

export const CreateOptionGroupSchema = z
  .object({
    menu_item_id: z.string().uuid(),
    name: z.string().min(1, 'Option group name required').max(80),
    min_select: z.number().int().min(0).default(0),
    max_select: z.number().int().min(1).default(1),
    sort_order: z.number().int().min(0).default(0),
    required: z.boolean().default(false),
  })
  .refine((data) => data.max_select >= data.min_select, {
    message: 'max_select must be greater than or equal to min_select',
    path: ['max_select'],
  });
export type CreateOptionGroup = z.input<typeof CreateOptionGroupSchema>;

export const CreateOptionSchema = z.object({
  group_id: z.string().uuid(),
  name: z.string().min(1, 'Option name required').max(80),
  delta_price_paise: z
    .number()
    .int()
    .min(0, 'Additional price must be non-negative integer paise')
    .default(0),
  available: z.boolean().default(true),
});
export type CreateOption = z.input<typeof CreateOptionSchema>;

export const AcceptCommercialTermsSchema = z.object({
  plan_id: z.string().uuid(),
  accepted: z.literal(true),
});
export type AcceptCommercialTerms = z.infer<typeof AcceptCommercialTermsSchema>;

/**
 * =========================================================================
 * CUSTOMER DISCOVERY & CART SCHEMAS (Phase 05)
 * =========================================================================
 */

export const ServiceabilityQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});
export type ServiceabilityQuery = z.infer<typeof ServiceabilityQuerySchema>;

export const AddCartItemSchema = z.object({
  outlet_id: z.string().uuid(),
  menu_item_id: z.string().uuid(),
  quantity: z.number().int().min(1, 'Quantity must be at least 1').max(50, 'Max 50 items per line'),
  selected_option_ids: z.array(z.string().uuid()).default([]),
  note: z.string().max(200, 'Note cannot exceed 200 characters').optional().nullable(),
  observed_menu_version: z.number().int().min(1).default(1),
});
export type AddCartItem = z.input<typeof AddCartItemSchema>;
export type AddCartItemOutput = z.infer<typeof AddCartItemSchema>;

export const UpdateCartItemSchema = z.object({
  quantity: z.number().int().min(0).max(50),
  note: z.string().max(200).optional().nullable(),
});
export type UpdateCartItem = z.input<typeof UpdateCartItemSchema>;
export type UpdateCartItemOutput = z.infer<typeof UpdateCartItemSchema>;

export const ReplaceCartOutletSchema = AddCartItemSchema;
export type ReplaceCartOutlet = z.input<typeof ReplaceCartOutletSchema>;

export const MergeCartSchema = z.object({
  guest_token: z.string().min(8, 'Guest token must be valid'),
});
export type MergeCart = z.infer<typeof MergeCartSchema>;

/**
 * =========================================================================
 * CHECKOUT, ADDRESSES & PAYMENT SCHEMAS (Phase 06)
 * =========================================================================
 */

export const CreateAddressSchema = z.object({
  label: z.string().max(30).optional(),
  recipient_name: z.string().min(2, 'Recipient name is required').max(80),
  phone_e164: z.string().optional(),
  line1: z.string().min(3, 'Address line 1 is required').max(120),
  line2: z.string().max(120).optional().nullable(),
  landmark: z.string().max(80).optional().nullable(),
  locality: z.string().max(80).optional().nullable(),
  city: z.string().min(2).max(60).default('Bengaluru'),
  postcode: z.string().max(10).optional().nullable(),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  service_note: z.string().max(200).optional().nullable(),
  is_default: z.boolean().default(false),
});
export type CreateAddress = z.input<typeof CreateAddressSchema>;
export type CreateAddressOutput = z.infer<typeof CreateAddressSchema>;

export const UpdateAddressSchema = CreateAddressSchema.partial();
export type UpdateAddress = z.input<typeof UpdateAddressSchema>;

export const CreateCheckoutQuoteSchema = z
  .object({
    outlet_id: z.string().uuid().optional(),
    outletId: z.string().uuid().optional(),
    address_id: z.string().uuid().optional(),
    addressId: z.string().uuid().optional(),
    cart_id: z.string().uuid().optional(),
    cartId: z.string().uuid().optional(),
    promo_code: z.string().max(30).optional(),
    promoCode: z.string().max(30).optional(),
  })
  .refine((data) => !!(data.addressId || data.address_id), {
    message: 'Address ID is required',
    path: ['address_id'],
  })
  .transform((data) => ({
    outletId: data.outletId || data.outlet_id,
    addressId: (data.addressId || data.address_id)!,
    cartId: data.cartId || data.cart_id,
    promoCode: data.promoCode || data.promo_code,
  }));
export type CreateCheckoutQuote = z.input<typeof CreateCheckoutQuoteSchema>;
export type CreateCheckoutQuoteOutput = z.infer<typeof CreateCheckoutQuoteSchema>;

export const ValidatePromotionSchema = z
  .object({
    code: z.string().min(2, 'Promo code must be at least 2 characters').max(30),
    outlet_id: z.string().uuid().optional(),
    outletId: z.string().uuid().optional(),
    subtotal_paise: z.number().int().optional(),
    food_subtotal_paise: z.number().int().optional(),
    foodSubtotalPaise: z.number().int().optional(),
  })
  .refine((data) => !!(data.outletId || data.outlet_id), {
    message: 'Outlet ID is required',
    path: ['outlet_id'],
  })
  .transform((data) => ({
    code: data.code,
    outletId: (data.outletId || data.outlet_id)!,
    foodSubtotalPaise:
      data.foodSubtotalPaise ?? data.subtotal_paise ?? data.food_subtotal_paise ?? 0,
  }));
export type ValidatePromotion = z.input<typeof ValidatePromotionSchema>;
export type ValidatePromotionOutput = z.infer<typeof ValidatePromotionSchema>;

export const InitiateCheckoutSchema = z
  .object({
    quote_id: z.string().uuid().optional(),
    quoteId: z.string().uuid().optional(),
    idempotency_key: z.string().min(8).max(64).optional(),
    idempotencyKey: z.string().min(8).max(64).optional(),
  })
  .refine((data) => !!(data.quoteId || data.quote_id), {
    message: 'Quote ID is required',
    path: ['quote_id'],
  })
  .transform((data) => ({
    quoteId: (data.quoteId || data.quote_id)!,
    idempotencyKey: data.idempotencyKey || data.idempotency_key || `idemp_${Date.now()}`,
  }));
export type InitiateCheckout = z.input<typeof InitiateCheckoutSchema>;
export type InitiateCheckoutOutput = z.infer<typeof InitiateCheckoutSchema>;

export const VerifyPaymentSchema = z
  .object({
    payment_attempt_id: z.string().uuid().optional(),
    paymentAttemptId: z.string().uuid().optional(),
    razorpay_order_id: z.string().min(5).optional(),
    razorpayOrderId: z.string().min(5).optional(),
    razorpay_payment_id: z.string().min(5).optional(),
    razorpayPaymentId: z.string().min(5).optional(),
    razorpay_signature: z.string().min(10).optional(),
    razorpaySignature: z.string().min(10).optional(),
  })
  .refine(
    (data) =>
      !!(data.paymentAttemptId || data.payment_attempt_id) &&
      !!(data.razorpayOrderId || data.razorpay_order_id) &&
      !!(data.razorpayPaymentId || data.razorpay_payment_id) &&
      !!(data.razorpaySignature || data.razorpay_signature),
    {
      message: 'Payment verification parameters are missing',
      path: ['payment_attempt_id'],
    },
  )
  .transform((data) => ({
    paymentAttemptId: (data.paymentAttemptId || data.payment_attempt_id)!,
    razorpayOrderId: (data.razorpayOrderId || data.razorpay_order_id)!,
    razorpayPaymentId: (data.razorpayPaymentId || data.razorpay_payment_id)!,
    razorpaySignature: (data.razorpaySignature || data.razorpay_signature)!,
  }));
export type VerifyPayment = z.input<typeof VerifyPaymentSchema>;
export type VerifyPaymentOutput = z.infer<typeof VerifyPaymentSchema>;

/**
 * =========================================================================
 * VENDOR ORDER LIFECYCLE & OPERATIONS SCHEMAS (Phase 07)
 * =========================================================================
 */

export const AcceptOrderSchema = z
  .object({
    prep_time_minutes: z.coerce.number().int().min(1).max(180).optional(),
    prepTimeMinutes: z.coerce.number().int().min(1).max(180).optional(),
  })
  .transform((d) => ({
    prepTimeMinutes: d.prepTimeMinutes ?? d.prep_time_minutes ?? 15,
  }));
export type AcceptOrderInput = z.input<typeof AcceptOrderSchema>;
export type AcceptOrderOutput = z.infer<typeof AcceptOrderSchema>;

export const RejectOrderSchema = z
  .object({
    reason_code: z.nativeEnum(RejectReasonCode).optional(),
    reasonCode: z.nativeEnum(RejectReasonCode).optional(),
    reason: z.string().max(300).optional(),
    note: z.string().max(300).optional(),
  })
  .refine((d) => !!(d.reasonCode || d.reason_code), {
    message: 'A valid reason_code is required to reject an order',
    path: ['reason_code'],
  })
  .transform((d) => ({
    reasonCode: (d.reasonCode || d.reason_code)!,
    reason: d.reason || d.note || undefined,
  }));
export type RejectOrderInput = z.input<typeof RejectOrderSchema>;
export type RejectOrderOutput = z.infer<typeof RejectOrderSchema>;

export const StartPreparingSchema = z.object({
  note: z.string().max(300).optional(),
});
export type StartPreparingInput = z.input<typeof StartPreparingSchema>;
export type StartPreparingOutput = z.infer<typeof StartPreparingSchema>;

export const ReadyForPickupSchema = z.object({
  note: z.string().max(300).optional(),
});
export type ReadyForPickupInput = z.input<typeof ReadyForPickupSchema>;
export type ReadyForPickupOutput = z.infer<typeof ReadyForPickupSchema>;

export const ToggleAcceptingOrdersSchema = z
  .object({
    is_paused: z.boolean().optional(),
    isPaused: z.boolean().optional(),
    is_accepting_orders: z.boolean().optional(),
    isAcceptingOrders: z.boolean().optional(),
    reason: z.string().max(200).optional(),
    paused_until: z.string().optional(),
    pausedUntil: z.string().optional(),
  })
  .transform((d) => {
    let isPaused = true;
    if (d.is_paused !== undefined) isPaused = d.is_paused;
    else if (d.isPaused !== undefined) isPaused = d.isPaused;
    else if (d.is_accepting_orders !== undefined) isPaused = !d.is_accepting_orders;
    else if (d.isAcceptingOrders !== undefined) isPaused = !d.isAcceptingOrders;

    return {
      isPaused,
      reason: d.reason,
      pausedUntil: d.pausedUntil || d.paused_until,
    };
  });
export type ToggleAcceptingOrdersInput = z.input<typeof ToggleAcceptingOrdersSchema>;
export type ToggleAcceptingOrdersOutput = z.infer<typeof ToggleAcceptingOrdersSchema>;

export const VendorOrdersQuerySchema = z
  .object({
    status: z.string().optional(),
    outletId: z.string().uuid().optional(),
    outlet_id: z.string().uuid().optional(),
    search: z.string().optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(20),
  })
  .transform((d) => ({
    status: d.status?.toUpperCase(),
    outletId: d.outletId || d.outlet_id,
    search: d.search,
    from: d.from,
    to: d.to,
    page: d.page,
    limit: d.limit,
  }));
export type VendorOrdersQueryInput = z.input<typeof VendorOrdersQuerySchema>;
export type VendorOrdersQueryOutput = z.infer<typeof VendorOrdersQuerySchema>;

/**
 * =========================================================================
 * RIDER OPERATIONS, DISPATCH & LIVE TRACKING SCHEMAS (Phase 08)
 * =========================================================================
 */

export const RiderAvailabilitySchema = z
  .object({
    is_available: z.boolean().optional(),
    isAvailable: z.boolean().optional(),
    service_zone_id: z.string().optional(),
    serviceZoneId: z.string().optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  })
  .transform((d) => ({
    isAvailable: d.isAvailable ?? d.is_available ?? false,
    serviceZoneId: d.serviceZoneId || d.service_zone_id,
    latitude: d.latitude,
    longitude: d.longitude,
  }));
export type RiderAvailabilityInput = z.input<typeof RiderAvailabilitySchema>;
export type RiderAvailabilityOutput = z.infer<typeof RiderAvailabilitySchema>;

export const RiderLocationUpdateSchema = z
  .object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    accuracy: z.number().min(0).max(5000).optional(),
    heading: z.number().min(0).max(360).optional(),
    speed: z.number().min(0).max(200).optional(),
    timestamp: z.string().optional(),
  })
  .transform((d) => ({
    latitude: d.latitude,
    longitude: d.longitude,
    accuracy: d.accuracy,
    heading: d.heading,
    speed: d.speed,
    timestamp: d.timestamp || new Date().toISOString(),
  }));
export type RiderLocationUpdateInput = z.input<typeof RiderLocationUpdateSchema>;
export type RiderLocationUpdateOutput = z.infer<typeof RiderLocationUpdateSchema>;

export const DeliveryOfferDecisionSchema = z.object({
  response: z.enum(['accepted', 'declined']),
  reason: z.string().max(200).optional(),
});
export type DeliveryOfferDecisionInput = z.input<typeof DeliveryOfferDecisionSchema>;
export type DeliveryOfferDecisionOutput = z.infer<typeof DeliveryOfferDecisionSchema>;

export const VerifyPickupSchema = z
  .object({
    pickup_code: z
      .string()
      .regex(/^\d{4}$/, 'Pickup code must be a 4-digit numeric code')
      .optional(),
    pickupCode: z
      .string()
      .regex(/^\d{4}$/, 'Pickup code must be a 4-digit numeric code')
      .optional(),
  })
  .refine((d) => !!(d.pickupCode || d.pickup_code), {
    message: 'pickupCode must be provided',
    path: ['pickupCode'],
  })
  .transform((d) => ({
    pickupCode: (d.pickupCode || d.pickup_code)!,
  }));
export type VerifyPickupInput = z.input<typeof VerifyPickupSchema>;
export type VerifyPickupOutput = z.infer<typeof VerifyPickupSchema>;

export const VerifyDeliverySchema = z
  .object({
    dropoff_otp: z
      .string()
      .regex(/^\d{4}$/, 'Delivery OTP must be a 4-digit numeric code')
      .optional(),
    dropoffOtp: z
      .string()
      .regex(/^\d{4}$/, 'Delivery OTP must be a 4-digit numeric code')
      .optional(),
    otp: z
      .string()
      .regex(/^\d{4}$/, 'Delivery OTP must be a 4-digit numeric code')
      .optional(),
  })
  .refine((d) => !!(d.dropoffOtp || d.dropoff_otp || d.otp), {
    message: 'dropoffOtp must be provided',
    path: ['dropoffOtp'],
  })
  .transform((d) => ({
    dropoffOtp: (d.dropoffOtp || d.dropoff_otp || d.otp)!,
  }));
export type VerifyDeliveryInput = z.input<typeof VerifyDeliverySchema>;
export type VerifyDeliveryOutput = z.infer<typeof VerifyDeliverySchema>;

export const ReportDeliveryIssueSchema = z
  .object({
    issue_type: z.string().min(2).max(100).optional(),
    issueType: z.string().min(2).max(100).optional(),
    description: z.string().min(3).max(1000),
  })
  .refine((d) => !!(d.issueType || d.issue_type), {
    message: 'issueType is required',
    path: ['issueType'],
  })
  .transform((d) => ({
    issueType: (d.issueType || d.issue_type)!,
    description: d.description,
  }));
export type ReportDeliveryIssueInput = z.input<typeof ReportDeliveryIssueSchema>;
export type ReportDeliveryIssueOutput = z.infer<typeof ReportDeliveryIssueSchema>;

export const AdminReassignDeliverySchema = z
  .object({
    new_rider_id: z.string().uuid().optional(),
    newRiderId: z.string().uuid().optional(),
    reason: z.string().min(3).max(500),
  })
  .refine((d) => !!(d.newRiderId || d.new_rider_id), {
    message: 'newRiderId is required',
    path: ['newRiderId'],
  })
  .transform((d) => ({
    newRiderId: (d.newRiderId || d.new_rider_id)!,
    reason: d.reason,
  }));
export type AdminReassignDeliveryInput = z.input<typeof AdminReassignDeliverySchema>;
export type AdminReassignDeliveryOutput = z.infer<typeof AdminReassignDeliverySchema>;

// =========================================================================
// PHASE 09 VALIDATION SCHEMAS: SUPPORT, REFUNDS, PAYOUTS & RECONCILIATION
// =========================================================================

// Support Ticket Creation
export const CreateSupportTicketSchema = z
  .object({
    order_id: z.string().uuid().optional(),
    orderId: z.string().uuid().optional(),
    vendor_id: z.string().uuid().optional(),
    vendorId: z.string().uuid().optional(),
    rider_id: z.string().uuid().optional(),
    riderId: z.string().uuid().optional(),
    category: z.string().min(2).max(100),
    priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
    description: z.string().min(5).max(2000),
    attachment_key: z.string().optional(),
    attachmentKey: z.string().optional(),
  })
  .transform((d) => ({
    orderId: d.orderId || d.order_id,
    vendorId: d.vendorId || d.vendor_id,
    riderId: d.riderId || d.rider_id,
    category: d.category,
    priority: d.priority,
    description: d.description,
    attachmentKey: d.attachmentKey || d.attachment_key,
  }));
export type CreateSupportTicketInput = z.input<typeof CreateSupportTicketSchema>;
export type CreateSupportTicketOutput = z.infer<typeof CreateSupportTicketSchema>;

// Support Message Creation
export const CreateSupportMessageSchema = z
  .object({
    body: z.string().min(1).max(2000),
    attachment_key: z.string().optional(),
    attachmentKey: z.string().optional(),
    is_internal: z.boolean().default(false),
    isInternal: z.boolean().default(false),
  })
  .transform((d) => ({
    body: d.body,
    attachmentKey: d.attachmentKey || d.attachment_key,
    isInternal: d.isInternal || d.is_internal,
  }));
export type CreateSupportMessageInput = z.input<typeof CreateSupportMessageSchema>;
export type CreateSupportMessageOutput = z.infer<typeof CreateSupportMessageSchema>;

// Resolve Support Ticket
export const ResolveSupportTicketSchema = z
  .object({
    resolution_notes: z.string().min(3).max(2000).optional(),
    resolutionNotes: z.string().min(3).max(2000).optional(),
    recommend_refund_paise: z.number().int().nonnegative().optional(),
    recommendRefundPaise: z.number().int().nonnegative().optional(),
  })
  .refine((d) => !!(d.resolutionNotes || d.resolution_notes), {
    message: 'resolutionNotes is required',
    path: ['resolutionNotes'],
  })
  .transform((d) => ({
    resolutionNotes: (d.resolutionNotes || d.resolution_notes)!,
    recommendRefundPaise: d.recommendRefundPaise || d.recommend_refund_paise,
  }));
export type ResolveSupportTicketInput = z.input<typeof ResolveSupportTicketSchema>;
export type ResolveSupportTicketOutput = z.infer<typeof ResolveSupportTicketSchema>;

// Cancellation Request
export const OrderCancellationRequestSchema = z.object({
  reason: z.string().min(3).max(500),
});
export type OrderCancellationRequest = z.infer<typeof OrderCancellationRequestSchema>;

// Refund Creation & Approval
export const CreateRefundRequestSchema = z
  .object({
    order_id: z.string().uuid().optional(),
    orderId: z.string().uuid().optional(),
    amount_paise: z.number().int().positive().optional(),
    amountPaise: z.number().int().positive().optional(),
    reason_code: z.string().min(2).max(100).optional(),
    reasonCode: z.string().min(2).max(100).optional(),
    approval_notes: z.string().max(1000).optional(),
    approvalNotes: z.string().max(1000).optional(),
  })
  .refine(
    (d) =>
      !!(d.orderId || d.order_id) &&
      !!(d.amountPaise || d.amount_paise) &&
      !!(d.reasonCode || d.reason_code),
    {
      message: 'orderId, amountPaise, and reasonCode are required',
      path: ['orderId'],
    },
  )
  .transform((d) => ({
    orderId: (d.orderId || d.order_id)!,
    amountPaise: (d.amountPaise || d.amount_paise)!,
    reasonCode: (d.reasonCode || d.reason_code)!,
    approvalNotes: d.approvalNotes || d.approval_notes,
  }));
export type CreateRefundRequestInput = z.input<typeof CreateRefundRequestSchema>;
export type CreateRefundRequestOutput = z.infer<typeof CreateRefundRequestSchema>;

export const ApproveRefundSchema = z
  .object({
    approval_notes: z.string().max(1000).optional(),
    approvalNotes: z.string().max(1000).optional(),
  })
  .transform((d) => ({
    approvalNotes: d.approvalNotes || d.approval_notes,
  }));
export type ApproveRefundInput = z.input<typeof ApproveRefundSchema>;
export type ApproveRefundOutput = z.infer<typeof ApproveRefundSchema>;

export const RejectRefundSchema = z
  .object({
    rejection_reason: z.string().min(3).max(500).optional(),
    rejectionReason: z.string().min(3).max(500).optional(),
  })
  .refine((d) => !!(d.rejectionReason || d.rejection_reason), {
    message: 'rejectionReason is required',
    path: ['rejectionReason'],
  })
  .transform((d) => ({
    rejectionReason: (d.rejectionReason || d.rejection_reason)!,
  }));
export type RejectRefundInput = z.input<typeof RejectRefundSchema>;
export type RejectRefundOutput = z.infer<typeof RejectRefundSchema>;

// Payout Batch Preparation & Maker-Checker
export const PreparePayoutBatchSchema = z
  .object({
    beneficiary_type: z.enum(['vendor', 'rider']).optional(),
    beneficiaryType: z.enum(['vendor', 'rider']).optional(),
    period_start: z.string().datetime().optional(),
    periodStart: z.string().datetime().optional(),
    period_end: z.string().datetime().optional(),
    periodEnd: z.string().datetime().optional(),
    vendor_id: z.string().uuid().optional(),
    vendorId: z.string().uuid().optional(),
    rider_id: z.string().uuid().optional(),
    riderId: z.string().uuid().optional(),
  })
  .refine(
    (d) =>
      !!(d.beneficiaryType || d.beneficiary_type) &&
      !!(d.periodStart || d.period_start) &&
      !!(d.periodEnd || d.period_end),
    {
      message: 'beneficiaryType, periodStart, and periodEnd are required',
      path: ['beneficiaryType'],
    },
  )
  .transform((d) => ({
    beneficiaryType: (d.beneficiaryType || d.beneficiary_type)!,
    periodStart: (d.periodStart || d.period_start)!,
    periodEnd: (d.periodEnd || d.period_end)!,
    vendorId: d.vendorId || d.vendor_id,
    riderId: d.riderId || d.rider_id,
  }));
export type PreparePayoutBatchInput = z.input<typeof PreparePayoutBatchSchema>;
export type PreparePayoutBatchOutput = z.infer<typeof PreparePayoutBatchSchema>;

export const ApprovePayoutBatchSchema = z.object({
  notes: z.string().max(500).optional(),
});
export type ApprovePayoutBatch = z.infer<typeof ApprovePayoutBatchSchema>;

export const RejectPayoutBatchSchema = z.object({
  reason: z.string().min(3).max(500),
});
export type RejectPayoutBatch = z.infer<typeof RejectPayoutBatchSchema>;

// Reconciliation Run & Case Resolution
export const CreateReconciliationRunSchema = z
  .object({
    provider: z.string().default('razorpay'),
    run_date: z.string().datetime().optional(),
    runDate: z.string().datetime().optional(),
  })
  .transform((d) => ({
    provider: d.provider,
    runDate: d.runDate || d.run_date || new Date().toISOString(),
  }));
export type CreateReconciliationRunInput = z.input<typeof CreateReconciliationRunSchema>;
export type CreateReconciliationRunOutput = z.infer<typeof CreateReconciliationRunSchema>;

export const ResolveReconciliationCaseSchema = z
  .object({
    resolution_notes: z.string().min(3).max(2000).optional(),
    resolutionNotes: z.string().min(3).max(2000).optional(),
    action_taken: z
      .enum([
        'ledger_adjustment',
        'refund_correction',
        'payout_retry',
        'marked_legitimate_variance',
      ])
      .optional(),
    actionTaken: z
      .enum([
        'ledger_adjustment',
        'refund_correction',
        'payout_retry',
        'marked_legitimate_variance',
      ])
      .optional(),
  })
  .refine(
    (d) => !!(d.resolutionNotes || d.resolution_notes) && !!(d.actionTaken || d.action_taken),
    {
      message: 'resolutionNotes and actionTaken are required',
      path: ['resolutionNotes'],
    },
  )
  .transform((d) => ({
    resolutionNotes: (d.resolutionNotes || d.resolution_notes)!,
    actionTaken: (d.actionTaken || d.action_taken)!,
  }));
export type ResolveReconciliationCaseInput = z.input<typeof ResolveReconciliationCaseSchema>;
export type ResolveReconciliationCaseOutput = z.infer<typeof ResolveReconciliationCaseSchema>;

// Feature Flags
export const UpdateFeatureFlagSchema = z.object({
  key: z.string().min(2).max(100),
  enabled: z.boolean(),
  configuration: z.record(z.unknown()).default({}),
});
export type UpdateFeatureFlag = z.infer<typeof UpdateFeatureFlagSchema>;
