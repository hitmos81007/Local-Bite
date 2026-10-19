/**
 * LocalBite Shared Canonical Types & Domain Enums
 * Source of Truth: LocalFood_Delivery_Blueprint
 */

// 1. Order Lifecycle States (02_TRD_Architecture.md & 05_Backend_Database_Schema.md)
export const OrderStatus = {
  PENDING_PAYMENT: 'pending_payment',
  PLACED: 'placed',
  ACCEPTED: 'accepted',
  PREPARING: 'preparing',
  READY_FOR_PICKUP: 'ready_for_pickup',
  PICKED_UP: 'picked_up',
  EN_ROUTE: 'en_route',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
  DELIVERY_FAILED: 'delivery_failed',
} as const;

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

// 2. Payment Lifecycle States
export const PaymentStatus = {
  CREATED: 'created',
  PROCESSING: 'processing',
  AUTHORIZED: 'authorized',
  CAPTURED: 'captured',
  FAILED: 'failed',
  EXPIRED: 'expired',
  PARTIALLY_REFUNDED: 'partially_refunded',
  REFUNDED: 'refunded',
} as const;

export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

// 3. Delivery Task Lifecycle States
export const DeliveryTaskStatus = {
  SEARCHING: 'searching',
  OFFERED: 'offered',
  ACCEPTED: 'accepted',
  ARRIVED_PICKUP: 'arrived_pickup',
  PICKED_UP: 'picked_up',
  ARRIVED_DROPOFF: 'arrived_dropoff',
  COMPLETED: 'completed',
  OFFER_EXPIRED: 'offer_expired',
  CANCELLED: 'cancelled',
  REASSIGNED: 'reassigned',
} as const;

export type DeliveryTaskStatus = (typeof DeliveryTaskStatus)[keyof typeof DeliveryTaskStatus];

// 4. Actor Roles & Permissions (05_Backend_Database_Schema.md)
export const RoleType = {
  CUSTOMER: 'customer',
  VENDOR_OWNER: 'vendor_owner',
  VENDOR_MANAGER: 'vendor_manager',
  VENDOR_STAFF: 'vendor_staff',
  RIDER: 'rider',
  ADMIN_OPS: 'admin_ops',
  FINANCE_ADMIN: 'finance_admin',
  SUPER_ADMIN: 'super_admin',
  SUPPORT_AGENT: 'support_agent',
  SUPPORT_SUPERVISOR: 'support_supervisor',
  FINANCE_ANALYST: 'finance_analyst',
  FINANCE_APPROVER: 'finance_approver',
} as const;

export type RoleType = (typeof RoleType)[keyof typeof RoleType];

// Backward compatibility alias for earlier blueprint references
export const ActorRole = {
  ...RoleType,
  OPS_SUPPORT: 'admin_ops',
} as const;

export type ActorRole = (typeof ActorRole)[keyof typeof ActorRole];

// 4b. User Account Status
export const UserStatus = {
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  CLOSED: 'closed',
} as const;

export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

// 4c. Vendor Membership Roles
export const VendorMemberRole = {
  OWNER: 'owner',
  MANAGER: 'manager',
  STAFF: 'staff',
} as const;

export type VendorMemberRole = (typeof VendorMemberRole)[keyof typeof VendorMemberRole];

// 4d. Rider Onboarding Status
export const RiderOnboardingStatus = {
  PENDING: 'pending',
  APPROVED: 'approved',
  SUSPENDED: 'suspended',
  REJECTED: 'rejected',
} as const;

export type RiderOnboardingStatus =
  (typeof RiderOnboardingStatus)[keyof typeof RiderOnboardingStatus];

// 4e. Authenticated User Types & Profiles
export interface UserRoleGrant {
  id: string;
  role: RoleType;
  resourceType: string;
  resourceId?: string | null;
  active: boolean;
}

export interface VendorMembership {
  id: string;
  vendorId: string;
  vendorName?: string;
  role: VendorMemberRole;
  active: boolean;
}

export interface RiderProfileSummary {
  id: string;
  onboardingStatus: RiderOnboardingStatus;
  vehicleType?: string | null;
  available: boolean;
}

export interface AuthenticatedUser {
  id: string;
  authProviderUid: string;
  phoneE164: string | null;
  email: string | null;
  displayName: string | null;
  status: UserStatus;
  locale: string;
  roles: UserRoleGrant[];
  vendorMemberships: VendorMembership[];
  riderProfile?: RiderProfileSummary | null;
}

export interface AuthMeResponse {
  user: AuthenticatedUser;
  permissions: string[];
}

// 4f. Vendor Domain States & Entity Types
export const VendorStatus = {
  PENDING: 'pending',
  APPROVED: 'approved',
  SUSPENDED: 'suspended',
  REJECTED: 'rejected',
} as const;
export type VendorStatus = (typeof VendorStatus)[keyof typeof VendorStatus];

export const VendorOnboardingStatus = {
  DRAFT: 'draft',
  SUBMITTED: 'submitted',
  UNDER_REVIEW: 'under_review',
  INFO_REQUIRED: 'info_required',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  SUSPENDED: 'suspended',
} as const;
export type VendorOnboardingStatus =
  (typeof VendorOnboardingStatus)[keyof typeof VendorOnboardingStatus];

export const VendorEntityType = {
  STALL: 'stall',
  TRUCK: 'truck',
  RESTAURANT: 'restaurant',
  CAFE: 'cafe',
  CLOUD_KITCHEN: 'cloud_kitchen',
  OTHER: 'other',
} as const;
export type VendorEntityType = (typeof VendorEntityType)[keyof typeof VendorEntityType];

export const OutletType = {
  FIXED: 'fixed',
  FOOD_TRUCK: 'food_truck',
} as const;
export type OutletType = (typeof OutletType)[keyof typeof OutletType];

export const OutletVerificationState = {
  UNVERIFIED: 'unverified',
  VERIFIED: 'verified',
  SUSPENDED: 'suspended',
} as const;
export type OutletVerificationState =
  (typeof OutletVerificationState)[keyof typeof OutletVerificationState];

export const ComplianceVerificationStatus = {
  PENDING: 'pending',
  VERIFIED: 'verified',
  REJECTED: 'rejected',
} as const;
export type ComplianceVerificationStatus =
  (typeof ComplianceVerificationStatus)[keyof typeof ComplianceVerificationStatus];

// Vendor Onboarding State Machine Transitions
const ALLOWED_VENDOR_ONBOARDING_TRANSITIONS: Record<
  VendorOnboardingStatus,
  readonly VendorOnboardingStatus[]
> = {
  [VendorOnboardingStatus.DRAFT]: [VendorOnboardingStatus.SUBMITTED],
  [VendorOnboardingStatus.SUBMITTED]: [
    VendorOnboardingStatus.UNDER_REVIEW,
    VendorOnboardingStatus.INFO_REQUIRED,
    VendorOnboardingStatus.APPROVED,
    VendorOnboardingStatus.REJECTED,
  ],
  [VendorOnboardingStatus.UNDER_REVIEW]: [
    VendorOnboardingStatus.INFO_REQUIRED,
    VendorOnboardingStatus.APPROVED,
    VendorOnboardingStatus.REJECTED,
  ],
  [VendorOnboardingStatus.INFO_REQUIRED]: [VendorOnboardingStatus.SUBMITTED],
  [VendorOnboardingStatus.APPROVED]: [VendorOnboardingStatus.SUSPENDED],
  [VendorOnboardingStatus.SUSPENDED]: [VendorOnboardingStatus.APPROVED],
  [VendorOnboardingStatus.REJECTED]: [VendorOnboardingStatus.SUBMITTED],
};

export function canTransitionVendorOnboarding(
  from: VendorOnboardingStatus,
  to: VendorOnboardingStatus,
): boolean {
  return ALLOWED_VENDOR_ONBOARDING_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Normalizes Indian mobile numbers to E.164 standard (+91XXXXXXXXXX)
 * Accepts formats: "9876543210", "09876543210", "+919876543210", "+91 98765 43210"
 * Validates that Indian mobile starts with 6, 7, 8, or 9
 */
export function normalizeIndianPhone(phone: string): string {
  if (!phone) {
    throw new Error('Phone number must not be empty');
  }
  const digitsOnly = phone.replace(/\D/g, '');
  let nationalNumber: string;

  if (digitsOnly.length === 10) {
    nationalNumber = digitsOnly;
  } else if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) {
    nationalNumber = digitsOnly.substring(1);
  } else if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
    nationalNumber = digitsOnly.substring(2);
  } else {
    throw new Error(`Invalid Indian phone number length: ${phone}`);
  }

  if (!/^[6-9]\d{9}$/.test(nationalNumber)) {
    throw new Error(
      `Invalid Indian mobile number: national number must start with 6-9, got ${nationalNumber}`,
    );
  }

  return `+91${nationalNumber}`;
}

export function isValidIndianPhone(phone: string): boolean {
  try {
    normalizeIndianPhone(phone);
    return true;
  } catch {
    return false;
  }
}

/**
 * Authorization helpers
 */
export function hasRole(
  user: AuthenticatedUser,
  requiredRole: RoleType | readonly RoleType[],
  resourceType?: string,
  resourceId?: string | null,
): boolean {
  if (user.status !== UserStatus.ACTIVE) {
    return false;
  }
  const roles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
  return user.roles.some((grant) => {
    if (!grant.active || !roles.includes(grant.role)) {
      return false;
    }
    if (resourceType && grant.resourceType !== resourceType && grant.resourceType !== 'platform') {
      return false;
    }
    if (
      resourceId &&
      grant.resourceId &&
      grant.resourceId !== resourceId &&
      grant.resourceType !== 'platform'
    ) {
      return false;
    }
    return true;
  });
}

export function canAccessVendor(user: AuthenticatedUser, vendorId: string): boolean {
  if (user.status !== UserStatus.ACTIVE) {
    return false;
  }
  // Super admin or ops admin can access any vendor
  if (hasRole(user, [RoleType.SUPER_ADMIN, RoleType.ADMIN_OPS])) {
    return true;
  }
  // Otherwise must be an active member of this specific vendor
  return user.vendorMemberships.some((m) => m.vendorId === vendorId && m.active);
}

export function isApprovedRider(user: AuthenticatedUser): boolean {
  if (user.status !== UserStatus.ACTIVE) {
    return false;
  }
  return (
    hasRole(user, RoleType.RIDER) &&
    user.riderProfile?.onboardingStatus === RiderOnboardingStatus.APPROVED
  );
}

// 5. Food Classification
export const VegKind = {
  VEG: 'veg',
  NON_VEG: 'nonveg',
  EGG: 'egg',
  UNKNOWN: 'unknown',
} as const;

export type VegKind = (typeof VegKind)[keyof typeof VegKind];

// 6. Currency Constants
export const CURRENCY_INR = 'INR';

// 7. Money Calculations in Integer Paise
export function formatPaiseToInr(paise: number | bigint): string {
  const numeric = typeof paise === 'bigint' ? Number(paise) : paise;
  const inr = numeric / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: CURRENCY_INR,
    minimumFractionDigits: numeric % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(inr);
}

export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export interface LineItemPricing {
  unitPricePaise: number;
  quantity: number;
  modifierDeltaPaise?: number;
}

export function calculateLineTotalPaise(item: LineItemPricing): number {
  if (item.quantity <= 0) {
    throw new Error('Quantity must be greater than zero');
  }
  const modifier = item.modifierDeltaPaise ?? 0;
  return (item.unitPricePaise + modifier) * item.quantity;
}

export interface QuoteBreakdown {
  foodSubtotalPaise: number;
  packagingPaise: number;
  deliveryFeePaise: number;
  platformFeePaise: number;
  discountPaise: number;
  taxTotalPaise: number;
}

export function calculatePayablePaise(breakdown: QuoteBreakdown): number {
  const payable =
    breakdown.foodSubtotalPaise +
    breakdown.packagingPaise +
    breakdown.deliveryFeePaise +
    breakdown.platformFeePaise +
    breakdown.taxTotalPaise -
    breakdown.discountPaise;

  if (payable < 0) {
    throw new Error('Payable amount cannot be negative');
  }
  return payable;
}

// 8. Order State Machine Transition Validator
const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  [OrderStatus.PENDING_PAYMENT]: [OrderStatus.PLACED, OrderStatus.CANCELLED],
  [OrderStatus.PLACED]: [OrderStatus.ACCEPTED, OrderStatus.CANCELLED],
  [OrderStatus.ACCEPTED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  [OrderStatus.PREPARING]: [OrderStatus.READY_FOR_PICKUP, OrderStatus.CANCELLED],
  [OrderStatus.READY_FOR_PICKUP]: [OrderStatus.PICKED_UP, OrderStatus.CANCELLED],
  [OrderStatus.PICKED_UP]: [OrderStatus.EN_ROUTE, OrderStatus.DELIVERY_FAILED],
  [OrderStatus.EN_ROUTE]: [OrderStatus.DELIVERED, OrderStatus.DELIVERY_FAILED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
  [OrderStatus.DELIVERY_FAILED]: [],
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  const allowed = ALLOWED_ORDER_TRANSITIONS[from];
  return allowed.includes(to);
}

// 9. Vendor & Outlet Data Transfer Objects
export interface VendorProfileDto {
  id: string;
  legalName: string;
  displayName: string;
  entityType: VendorEntityType;
  status: VendorStatus;
  onboardingStatus: VendorOnboardingStatus;
  description: string | null;
  logoObjectKey: string | null;
  operatingCity: string;
  primaryCuisine: string | null;
  socialLinks: Record<string, string>;
  contactPhone: string | null;
  fssaiLicenseNumber: string | null;
  gstin: string | null;
  commissionPlanId: string | null;
  rejectionReason: string | null;
  reviewNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OutletDto {
  id: string;
  vendorId: string;
  name: string;
  description: string | null;
  outletType: OutletType;
  currentServingLocation: string | null;
  pickupAddress: string;
  pincode: string | null;
  contactPhone: string | null;
  latitude: number;
  longitude: number;
  scheduleJson: Record<string, unknown>;
  capacity: number;
  prepMinutes: number;
  serviceRadiusKmCap: number;
  serviceZoneId: string | null;
  isActive: boolean;
  isPaused: boolean;
  verificationState: OutletVerificationState;
  createdAt: string;
  updatedAt: string;
}

export interface MenuOptionDto {
  id: string;
  groupId: string;
  name: string;
  deltaPricePaise: number;
  available: boolean;
}

export interface MenuOptionGroupDto {
  id: string;
  menuItemId: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  sortOrder: number;
  required: boolean;
  options: MenuOptionDto[];
}

export interface MenuItemDto {
  id: string;
  outletId: string;
  categoryId: string;
  name: string;
  description: string | null;
  basePricePaise: number;
  vegKind: VegKind;
  available: boolean;
  isArchived: boolean;
  maxQtyPerOrder: number;
  imageObjectKey: string | null;
  preparationMinutes: number;
  taxCategoryCode: string;
  itemVersion: number;
  createdAt: string;
  updatedAt: string;
  optionGroups?: MenuOptionGroupDto[];
}

export interface MenuCategoryDto {
  id: string;
  outletId: string;
  name: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  items?: MenuItemDto[];
}

export interface ComplianceDocDto {
  id: string;
  vendorId: string;
  documentType: string;
  encryptedObjectKey: string;
  issuingAuthority: string | null;
  registrationNoEncrypted: string | null;
  validFrom: string | null;
  validTo: string | null;
  verificationStatus: ComplianceVerificationStatus;
  rejectionReason: string | null;
  metadataJson?: Record<string, unknown>;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

export interface CommissionPlanDto {
  id: string;
  name: string;
  commissionBps: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  feeRules: Record<string, unknown>;
}

// 10. Customer Shopping & Cart Contracts (Phase 05)
export interface CartItemOptionSelection {
  optionId: string;
  groupId: string;
  groupName: string;
  optionName: string;
  deltaPricePaise: number;
}

export interface CartItemDto {
  id: string;
  cartId: string;
  menuItemId: string;
  name: string;
  description: string | null;
  basePricePaise: number;
  vegKind: VegKind;
  imageUrl: string | null;
  quantity: number;
  selectedOptions: CartItemOptionSelection[];
  unitPricePaise: number;
  lineTotalPaise: number;
  note: string | null;
  observedMenuVersion: number;
  available: boolean;
  warning?: string | null;
}

export interface CartDto {
  id: string;
  outletId: string;
  outletName: string;
  vendorDisplayName: string;
  vendorLogoUrl: string | null;
  outletPickupAddress: string;
  prepMinutes: number;
  isPaused: boolean;
  items: CartItemDto[];
  totalQuantity: number;
  foodSubtotalPaise: number;
  formattedFoodSubtotal: string;
  itemCount: number;
  isValid: boolean;
  warnings: string[];
  updatedAt: string;
}

export interface DifferentOutletConflictDto {
  currentOutletId: string;
  currentOutletName: string;
  newOutletId: string;
  newOutletName: string;
  newItemName?: string;
}

export interface ServiceabilityResponseDto {
  isServiceable: boolean;
  latitude: number;
  longitude: number;
  serviceZoneId: string | null;
  serviceZoneName: string | null;
  maxDeliveryMinutes: number | null;
  message: string;
  eligibleOutletsCount: number;
}

export interface PilotAreaDto {
  id: string;
  name: string;
  locality: string;
  city: string;
  centerLat: number;
  centerLng: number;
  description: string;
  isServiceable: boolean;
}

export interface OutletSummaryDto {
  id: string;
  vendorId: string;
  name: string;
  vendorDisplayName: string;
  entityType: VendorEntityType;
  cuisine: string | null;
  logoUrl: string | null;
  pickupAddress: string;
  outletType: OutletType;
  currentServingLocation: string | null;
  latitude: number;
  longitude: number;
  prepMinutes: number;
  isPaused: boolean;
  distanceKm: number | null;
  serviceRadiusKm: number;
  fssaiLicenseNumber?: string | null;
}

export interface DishSearchMatchDto {
  id: string;
  name: string;
  description: string | null;
  basePricePaise: number;
  formattedPrice: string;
  vegKind: VegKind;
  available: boolean;
  imageUrl: string | null;
  outletId: string;
  outletName: string;
  vendorDisplayName: string;
  cuisine: string | null;
  isPaused: boolean;
  distanceKm: number | null;
  preparationMinutes: number;
}

export interface SearchResultsDto {
  outlets: OutletSummaryDto[];
  dishes: DishSearchMatchDto[];
}

// =========================================================================
// 11. Customer Addresses, Checkout, Payments & Orders (Phase 06)
// =========================================================================

export interface AddressDto {
  id: string;
  userId: string;
  label?: string | null;
  recipientName: string;
  phoneE164?: string | null;
  line1: string;
  line2?: string | null;
  landmark?: string | null;
  locality?: string | null;
  city: string;
  postcode?: string | null;
  latitude: number;
  longitude: number;
  serviceNote?: string | null;
  isDefault: boolean;
  createdAt: string;
}

export interface CreateAddressDto {
  label?: string;
  recipient_name: string;
  phone_e164?: string;
  line1: string;
  line2?: string;
  landmark?: string;
  locality?: string;
  city: string;
  postcode?: string;
  latitude: number;
  longitude: number;
  service_note?: string;
  is_default?: boolean;
}

export interface UpdateAddressDto extends Partial<CreateAddressDto> {}

export interface TaxLineDto {
  code: string;
  name: string;
  rateBps: number;
  basisPaise: number;
  amountPaise: number;
}

export interface QuoteItemDto {
  menuItemId: string;
  name: string;
  quantity: number;
  basePricePaise: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  vegKind: VegKind;
  selectedOptions: CartItemOptionSelection[];
  note?: string | null;
}

export interface CheckoutQuoteDto {
  id: string;
  userId: string;
  outletId: string;
  outletName: string;
  addressId: string;
  addressSnapshot: AddressDto;
  cartId?: string | null;
  contentHash: string;
  foodSubtotalPaise: number;
  packagingPaise: number;
  deliveryFeePaise: number;
  platformFeePaise: number;
  discountPaise: number;
  taxTotalPaise: number;
  payablePaise: number;
  formattedPayable: string;
  currency: string;
  expiresAt: string;
  status: string;
  taxLines: TaxLineDto[];
  items: QuoteItemDto[];
  promoCode?: string | null;
  warnings: string[];
  createdAt: string;
}

export interface ValidatePromotionDto {
  code: string;
  outletId: string;
  foodSubtotalPaise: number;
}

export interface PromotionResultDto {
  code: string;
  isValid: boolean;
  discountPaise: number;
  formattedDiscount: string;
  message: string;
}

export interface InitiateCheckoutDto {
  quoteId: string;
  idempotencyKey: string;
}

export interface InitiateCheckoutResponseDto {
  quoteId: string;
  paymentAttemptId: string;
  provider: string;
  providerOrderId: string;
  keyId: string;
  amountPaise: number;
  formattedAmount: string;
  currency: string;
  orderId: string;
  publicOrderNo: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
}

export interface PaymentVerificationDto {
  paymentAttemptId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface PaymentVerificationResponseDto {
  success: boolean;
  orderId: string;
  publicOrderNo: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  message: string;
}

export interface OrderItemDto {
  id: string;
  menuItemId?: string | null;
  name: string;
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  formattedLineTotal: string;
  options: CartItemOptionSelection[];
  note?: string | null;
}

export interface OrderTimelineEventDto {
  status: string;
  occurredAt: string;
  reasonCode?: string | null;
  actorKind?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface OrderDto {
  id: string;
  publicOrderNo: string;
  customerId: string;
  outletId: string;
  outletName: string;
  outletPickupAddress: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  foodSubtotalPaise: number;
  packagingPaise: number;
  deliveryFeePaise: number;
  platformFeePaise: number;
  discountPaise: number;
  taxTotalPaise: number;
  totalPaise: number;
  formattedTotal: string;
  placedAt: string;
  acceptedAt?: string | null;
  readyAt?: string | null;
  cancelledAt?: string | null;
  rejectionReason?: string | null;
  estimatedPrepMinutes?: number | null;
  items: OrderItemDto[];
  addressSnapshot: AddressDto;
  taxLines: TaxLineDto[];
  timeline: OrderTimelineEventDto[];
}

// =========================================================================
// 12. Vendor Order Management & Operations Contracts (Phase 07)
// =========================================================================

export const RejectReasonCode = {
  ITEM_UNAVAILABLE: 'item_unavailable',
  KITCHEN_OVERLOADED: 'kitchen_overloaded',
  OUTLET_CLOSED: 'outlet_closed',
  CANNOT_PREPARE: 'cannot_prepare',
  SAFETY_ISSUE: 'safety_issue',
  OTHER: 'other',
} as const;

export type RejectReasonCode = (typeof RejectReasonCode)[keyof typeof RejectReasonCode];

export interface AcceptOrderDto {
  prepTimeMinutes?: number;
}

export interface RejectOrderDto {
  reasonCode: RejectReasonCode;
  reason?: string;
}

export interface StartPreparingDto {
  note?: string;
}

export interface ReadyForPickupDto {
  note?: string;
}

export interface ToggleAcceptingOrdersDto {
  is_paused: boolean;
  reason?: string;
  paused_until?: string;
}

export interface VendorOrderItemDto {
  id: string;
  menuItemId?: string | null;
  name: string;
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  formattedLineTotal: string;
  options: CartItemOptionSelection[];
  note?: string | null;
}

export interface VendorCustomerMinInfoDto {
  id: string;
  displayName?: string | null;
  phoneMasked?: string | null;
}

export interface VendorOrderDto {
  id: string;
  publicOrderNo: string;
  customerId: string;
  customer: VendorCustomerMinInfoDto;
  outletId: string;
  outletName: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: string;
  foodSubtotalPaise: number;
  packagingPaise: number;
  totalPaise: number;
  formattedTotal: string;
  placedAt: string;
  acceptedAt?: string | null;
  readyAt?: string | null;
  cancelledAt?: string | null;
  rejectionReason?: string | null;
  estimatedPrepMinutes?: number | null;
  specialInstructions?: string | null;
  items: VendorOrderItemDto[];
  timeline: OrderTimelineEventDto[];
  version: number;
}

export interface VendorOrderSummaryDto {
  outletId: string;
  outletName: string;
  newOrdersCount: number;
  acceptedCount: number;
  preparingCount: number;
  readyCount: number;
  completedTodayCount: number;
  cancelledTodayCount: number;
  isPaused: boolean;
  maxParallelOrders: number;
  prepMinutesDefault: number;
}

export interface RealtimeOrderEvent {
  eventId: string;
  eventType:
    | 'order.placed.v1'
    | 'order.accepted.v1'
    | 'order.preparing.v1'
    | 'order.ready.v1'
    | 'order.cancelled.v1';
  orderId: string;
  outletId: string;
  publicOrderNo: string;
  status: OrderStatus;
  occurredAt: string;
  data: Record<string, unknown>;
}

// =========================================================================
// 12. Delivery Partner, Dispatch & Operations Contracts (Phase 08)
// =========================================================================

export const DeliveryOfferStatus = {
  OFFERED: 'offered',
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
  EXPIRED: 'expired',
} as const;

export type DeliveryOfferStatus = (typeof DeliveryOfferStatus)[keyof typeof DeliveryOfferStatus];

export const DeliveryIssueType = {
  CUSTOMER_UNREACHABLE: 'customer_unreachable',
  WRONG_ADDRESS: 'wrong_address',
  ROAD_BLOCKED: 'road_blocked',
  VEHICLE_BREAKDOWN: 'vehicle_breakdown',
  ACCIDENT_SAFETY: 'accident_safety',
  PACKAGE_DAMAGED: 'package_damaged',
  OUTLET_UNAVAILABLE: 'outlet_unavailable',
  CUSTOMER_CANCEL_REQUEST: 'customer_cancel_request',
  GPS_FAILURE: 'gps_failure',
  OTP_UNAVAILABLE: 'otp_unavailable',
  OTHER: 'other',
} as const;

export type DeliveryIssueType = (typeof DeliveryIssueType)[keyof typeof DeliveryIssueType];

export interface RiderAvailabilityDto {
  isAvailable: boolean;
  serviceZoneId?: string;
  latitude?: number;
  longitude?: number;
}

export interface RiderLocationUpdateDto {
  latitude: number;
  longitude: number;
  accuracy?: number;
  heading?: number;
  speed?: number;
  timestamp?: string;
}

export interface DeliveryOfferDto {
  id: string;
  taskId: string;
  orderId: string;
  publicOrderNo: string;
  outletName: string;
  outletAddress: string;
  customerArea: string;
  distanceMeters?: number | null;
  estimatedDurationSecs?: number | null;
  expectedPayPaise: number;
  formattedExpectedPay: string;
  expiresAt: string;
  status: string;
}

export interface DeliveryOfferDecisionDto {
  response: 'accepted' | 'declined';
  reason?: string;
}

export interface VerifyPickupDto {
  pickupCode: string;
}

export interface VerifyDeliveryDto {
  dropoffOtp: string;
}

export interface ReportDeliveryIssueDto {
  issueType: DeliveryIssueType | string;
  description: string;
}

export interface RiderActiveTaskDto {
  id: string;
  orderId: string;
  publicOrderNo: string;
  status: DeliveryTaskStatus;
  outlet: {
    id: string;
    name: string;
    address: string;
    latitude: number;
    longitude: number;
    phone?: string | null;
  };
  customer: {
    name: string;
    maskedPhone: string;
    address: string;
    landmark?: string | null;
    latitude: number;
    longitude: number;
  };
  items: Array<{
    name: string;
    quantity: number;
  }>;
  orderTotalPaise: number;
  expectedPayPaise: number;
  formattedExpectedPay: string;
  pickupCode?: string | null;
  distanceMeters?: number | null;
  estimatedDurationSecs?: number | null;
  timestamps: {
    assignedAt?: string | null;
    acceptedAt?: string | null;
    arrivedPickupAt?: string | null;
    pickedUpAt?: string | null;
    arrivedDropoffAt?: string | null;
    deliveredAt?: string | null;
  };
}

export interface RiderEarningsSummaryDto {
  completedDeliveriesCount: number;
  todayEarningsPaise: number;
  formattedTodayEarnings: string;
  pendingEarningsPaise: number;
  formattedPendingEarnings: string;
  settledEarningsPaise: number;
  formattedSettledEarnings: string;
  recentDeliveries: Array<{
    id: string;
    publicOrderNo: string;
    outletName: string;
    deliveredAt: string;
    payPaise: number;
    formattedPay: string;
  }>;
}

export interface CustomerOrderTrackingDto {
  orderId: string;
  publicOrderNo: string;
  orderStatus: OrderStatus;
  deliveryStatus?: DeliveryTaskStatus;
  milestone: string;
  milestoneDescription: string;
  outlet: {
    name: string;
    address: string;
    latitude?: number;
    longitude?: number;
  };
  deliveryAddress: {
    addressText: string;
    locality: string;
    landmark?: string | null;
  };
  customerDeliveryOtp?: string | null;
  rider?: {
    id: string;
    displayName: string;
    maskedPhone: string;
    vehicleType?: string | null;
    currentLatitude?: number | null;
    currentLongitude?: number | null;
    lastLocationAt?: string | null;
    isLocationStale: boolean;
  } | null;
  estimatedPrepMinutes?: number | null;
  distanceMeters?: number | null;
  estimatedDurationSecs?: number | null;
  trackingAvailable: boolean;
}

export interface AdminDispatchOverviewDto {
  unassignedOrders: Array<{
    id: string;
    publicOrderNo: string;
    outletName: string;
    status: OrderStatus;
    placedAt: string;
    readyAt?: string | null;
    waitingMinutes: number;
    dispatchAttempts: number;
  }>;
  activeDeliveries: Array<{
    id: string;
    orderId: string;
    publicOrderNo: string;
    outletName: string;
    riderId: string;
    riderName: string;
    riderPhone: string;
    status: DeliveryTaskStatus;
    assignedAt: string;
    lastLocationAt?: string | null;
    isStale: boolean;
  }>;
  onlineRiders: Array<{
    id: string;
    userId: string;
    name: string;
    phone: string;
    vehicleType?: string | null;
    isAvailable: boolean;
    lastOnlineAt?: string | null;
    lastLocationAt?: string | null;
    hasActiveTask: boolean;
  }>;
  onlineRidersCount: number;
  activeDeliveriesCount: number;
  pendingDispatchCount: number;
  recentExceptionsCount: number;
}

export interface AdminReassignDeliveryDto {
  newRiderId: string;
  reason: string;
}
export interface AdminDeliveryOverrideDto {
  reason: string;
  note?: string;
}

// =========================================================================
// PHASE 09: SUPPORT, CANCELLATIONS, REFUNDS, COMMISSIONS, SETTLEMENTS & AUDIT
// =========================================================================

// 1. Support System
export const SupportTicketStatus = {
  OPEN: 'open',
  INVESTIGATING: 'investigating',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
} as const;
export type SupportTicketStatus = (typeof SupportTicketStatus)[keyof typeof SupportTicketStatus];

export const SupportTicketPriority = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
} as const;
export type SupportTicketPriority =
  (typeof SupportTicketPriority)[keyof typeof SupportTicketPriority];

export const SupportCategory = {
  // Customer categories
  ORDER_NOT_RECEIVED: 'order_not_received',
  FOOD_MISSING: 'food_missing',
  WRONG_ITEM: 'wrong_item',
  DAMAGED_PACKAGING: 'damaged_packaging',
  FOOD_QUALITY_COMPLAINT: 'food_quality_complaint',
  EXCESSIVE_DELIVERY_DELAY: 'excessive_delivery_delay',
  PAYMENT_CHARGED_NO_ORDER: 'payment_charged_no_order',
  REFUND_DELAYED: 'refund_delayed',
  CANCELLATION_REQUEST: 'cancellation_request',
  OTHER_ORDER_ISSUE: 'other_order_issue',

  // Vendor categories
  UNABLE_TO_FULFIL: 'unable_to_fulfil',
  INCORRECT_ITEM_DISPUTE: 'incorrect_item_dispute',
  RIDER_DID_NOT_ARRIVE: 'rider_did_not_arrive',
  SETTLEMENT_CONCERN: 'settlement_concern',
  MENU_OPERATIONAL_ISSUE: 'menu_operational_issue',
  VENDOR_ACCOUNT_ISSUE: 'vendor_account_issue',

  // Rider categories
  CUSTOMER_UNREACHABLE: 'customer_unreachable',
  VENDOR_DELAY: 'vendor_delay',
  DELIVERY_VERIFICATION_FAILURE: 'delivery_verification_failure',
  DAMAGED_ORDER: 'damaged_order',
  SAFETY_CONCERN: 'safety_concern',
  INCORRECT_EARNINGS: 'incorrect_earnings',
  PAYMENT_PAYOUT_CONCERN: 'payment_payout_concern',
} as const;
export type SupportCategory = (typeof SupportCategory)[keyof typeof SupportCategory];

export interface SupportMessageDto {
  id: string;
  ticketId: string;
  senderUserId: string;
  senderRole?: string;
  senderName?: string;
  body: string;
  attachmentKey?: string | null;
  isInternal: boolean;
  createdAt: string;
}

export interface SupportTicketDto {
  id: string;
  orderId?: string | null;
  publicOrderNo?: string | null;
  reporterUserId: string;
  reporterName?: string;
  reporterPhone?: string;
  vendorId?: string | null;
  vendorName?: string | null;
  riderId?: string | null;
  riderName?: string | null;
  category: string;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  assignedAdminId?: string | null;
  assignedAdminName?: string | null;
  resolutionNotes?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
  messages: SupportMessageDto[];
}

export interface CreateSupportTicketDto {
  orderId?: string;
  vendorId?: string;
  riderId?: string;
  category: string;
  priority?: SupportTicketPriority;
  description: string;
  attachmentKey?: string;
}

export interface CreateSupportMessageDto {
  body: string;
  attachmentKey?: string;
  isInternal?: boolean;
}

export interface ResolveSupportTicketDto {
  resolutionNotes: string;
  recommendRefundPaise?: number;
}

// 2. Cancellation Lifecycle & Requests
export const CancellationStatus = {
  NONE: 'none',
  REQUESTED: 'requested',
  APPROVED: 'approved',
  REJECTED: 'rejected',
} as const;
export type CancellationStatus = (typeof CancellationStatus)[keyof typeof CancellationStatus];

export interface OrderCancellationRequestDto {
  orderId: string;
  reason: string;
}

export interface CancellationAssessmentDto {
  orderId: string;
  currentStatus: OrderStatus;
  eligibleForCancellation: boolean;
  eligibleRefundPaise: number;
  formattedEligibleRefund: string;
  cancellationFeePaise: number;
  reasonCode: string;
  explanation: string;
}

// 3. Refund Lifecycle & Management
export const RefundStatus = {
  REQUESTED: 'requested',
  UNDER_REVIEW: 'under_review',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  PROCESSING: 'processing',
  PROCESSED: 'processed',
  COMPLETED: 'completed',
  FAILED: 'failed',
} as const;
export type RefundStatus = (typeof RefundStatus)[keyof typeof RefundStatus];

export interface RefundDto {
  id: string;
  orderId: string;
  publicOrderNo: string;
  paymentAttemptId: string;
  providerRefundId?: string | null;
  amountPaise: number;
  formattedAmount: string;
  reasonCode: string;
  status: RefundStatus;
  requestedBy?: string | null;
  approvedBy?: string | null;
  approvalNotes?: string | null;
  failureReason?: string | null;
  idempotencyKey?: string | null;
  createdAt: string;
  processedAt?: string | null;
}

export interface RefundEligibilityDto {
  orderId: string;
  capturedPaymentPaise: number;
  previouslyRefundedPaise: number;
  remainingRefundablePaise: number;
  maxRefundPaise: number;
  isEligible: boolean;
  recommendedPaise: number;
  reason: string;
}

export interface CreateRefundRequestDto {
  orderId: string;
  amountPaise: number;
  reasonCode: string;
  approvalNotes?: string;
}

export interface ApproveRefundDto {
  approvalNotes?: string;
}

export interface RejectRefundDto {
  rejectionReason: string;
}

// 4. Vendor Commission & Settlement Statements
export interface VendorSettlementLineItemDto {
  orderId: string;
  publicOrderNo: string;
  deliveredAt: string;
  foodSubtotalPaise: number;
  packagingPaise: number;
  vendorFundedDiscountPaise: number;
  platformFundedDiscountPaise: number;
  commissionBps: number;
  commissionPaise: number;
  gstOnCommissionPaise: number;
  tcsPaise: number;
  netPayablePaise: number;
  formattedNetPayable: string;
  status: string;
}

export interface VendorSettlementStatementDto {
  vendorId: string;
  vendorName: string;
  periodStart: string;
  periodEnd: string;
  orderCount: number;
  totalGrossFoodPaise: number;
  formattedGrossFood: string;
  totalPackagingPaise: number;
  totalCommissionPaise: number;
  formattedCommission: string;
  totalGstOnCommissionPaise: number;
  totalTcsPaise: number;
  totalRefundAdjustmentsPaise: number;
  totalNetPayablePaise: number;
  formattedNetPayable: string;
  settlementStatus: string;
  payoutReference?: string | null;
  lineItems: VendorSettlementLineItemDto[];
}

// 5. Rider Earnings & Payout Statements
export interface RiderEarningStatementLineItemDto {
  deliveryTaskId: string;
  publicOrderNo: string;
  deliveredAt: string;
  basePayPaise: number;
  distancePayPaise: number;
  surgeBonusPaise: number;
  tipPaise: number;
  adjustmentPaise: number;
  totalPayPaise: number;
  formattedTotalPay: string;
}

export interface RiderEarningStatementDto {
  riderId: string;
  riderName: string;
  periodStart: string;
  periodEnd: string;
  deliveryCount: number;
  totalEarningsPaise: number;
  formattedTotalEarnings: string;
  pendingPayoutPaise: number;
  formattedPendingPayout: string;
  paidPayoutPaise: number;
  formattedPaidPayout: string;
  lineItems: RiderEarningStatementLineItemDto[];
}

// 6. Payout Lifecycle & Maker-Checker Dual Control
export const PayoutStatus = {
  DRAFT: 'draft',
  PREPARED: 'prepared',
  PENDING_APPROVAL: 'pending_approval',
  APPROVED: 'approved',
  INITIATED: 'initiated',
  PROCESSING: 'processing',
  SETTLED: 'settled',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
  REJECTED: 'rejected',
  ON_HOLD: 'on_hold',
} as const;
export type PayoutStatus = (typeof PayoutStatus)[keyof typeof PayoutStatus];

export interface PayoutBatchItemDto {
  id: string;
  payoutId: string;
  ledgerJournalId: string;
  amountPaise: number;
  formattedAmount: string;
  orderReference?: string;
  beneficiaryName: string;
  beneficiaryType: 'vendor' | 'rider';
}

export interface PayoutBatchDto {
  id: string;
  batchReference: string;
  beneficiaryType: 'vendor' | 'rider';
  vendorId?: string | null;
  vendorName?: string | null;
  riderId?: string | null;
  riderName?: string | null;
  periodStart: string;
  periodEnd: string;
  totalAmountPaise: number;
  formattedTotalAmount: string;
  itemCount: number;
  status: PayoutStatus;
  createdBy?: string | null;
  createdByName?: string | null;
  approvedBy?: string | null;
  approvedByName?: string | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  settledAt?: string | null;
  items: PayoutBatchItemDto[];
}

export interface PreparePayoutBatchDto {
  beneficiaryType: 'vendor' | 'rider';
  periodStart: string;
  periodEnd: string;
  vendorId?: string;
  riderId?: string;
}

export interface ApprovePayoutBatchDto {
  batchId: string;
  notes?: string;
}

export interface RejectPayoutBatchDto {
  batchId: string;
  reason: string;
}

// 7. Double-Entry Financial Ledger
export interface LedgerJournalDto {
  id: string;
  orderId?: string | null;
  publicOrderNo?: string | null;
  referenceType: string;
  referenceId: string;
  journalType: string;
  postingStatus: string;
  uniqueKey: string;
  occurredAt: string;
  totalDebitsPaise: number;
  totalCreditsPaise: number;
  isBalanced: boolean;
  entries: Array<{
    id: string;
    accountId: string;
    accountOwnerType: string;
    accountType: string;
    direction: 'debit' | 'credit';
    amountPaise: number;
    formattedAmount: string;
  }>;
}

// 8. Reconciliation System
export const ReconciliationDiscrepancyType = {
  PAYMENT_WITHOUT_ORDER: 'payment_without_order',
  ORDER_WITHOUT_PAYMENT: 'order_without_payment',
  PAYMENT_AMOUNT_MISMATCH: 'payment_amount_mismatch',
  REFUND_MISMATCH: 'refund_mismatch',
  UNSETTLED_PAYOUT_TRANSFER: 'unsettled_payout_transfer',
  LEDGER_UNBALANCED: 'ledger_unbalanced',
  MISSING_LEDGER_POSTING: 'missing_ledger_posting',
} as const;
export type ReconciliationDiscrepancyType =
  (typeof ReconciliationDiscrepancyType)[keyof typeof ReconciliationDiscrepancyType];

export interface ReconciliationCaseDto {
  id: string;
  runId: string;
  referenceId: string;
  discrepancyType: string;
  expectedPaise: number;
  observedPaise: number;
  differencePaise: number;
  formattedDifference: string;
  status: 'open' | 'investigating' | 'resolved';
  resolvedBy?: string | null;
  resolutionNotes?: string | null;
  resolvedAt?: string | null;
}

export interface ReconciliationRunDto {
  id: string;
  provider: string;
  runDate: string;
  status: string;
  discrepancyCount: number;
  cases: ReconciliationCaseDto[];
}

export interface ResolveReconciliationCaseDto {
  caseId: string;
  resolutionNotes: string;
  actionTaken:
    'ledger_adjustment' | 'refund_correction' | 'payout_retry' | 'marked_legitimate_variance';
}

// 9. Operations Overview & Admin Metrics
export interface AdminDashboardMetricsDto {
  ordersConfirmedCount: number;
  ordersDeliveredCount: number;
  ordersActiveCount: number;
  ordersCancelledCount: number;
  grossOrderValuePaise: number;
  formattedGrossOrderValue: string;
  platformCommissionEarnedPaise: number;
  formattedCommission: string;
  platformFeesEarnedPaise: number;
  formattedPlatformFees: string;
  vendorPayableOutstandingPaise: number;
  formattedVendorPayable: string;
  riderPayableOutstandingPaise: number;
  formattedRiderPayable: string;
  refundsPendingCount: number;
  refundsCompletedCount: number;
  refundsCompletedPaise: number;
  formattedRefundsCompleted: string;
  payoutsPendingApprovalCount: number;
  reconciliationExceptionsCount: number;
  activeVendorsCount: number;
  availableRidersCount: number;
  openSupportTicketsCount: number;
}

export interface AdminAuditLogDto {
  id: string;
  actorUserId?: string | null;
  actorName?: string | null;
  actorRole?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  redactedDiff: Record<string, unknown>;
  requestId?: string | null;
  occurredAt: string;
}

export interface FeatureFlagDto {
  id: string;
  key: string;
  enabled: boolean;
  configurationJson: Record<string, unknown>;
  updatedBy?: string | null;
  updatedAt: string;
}
