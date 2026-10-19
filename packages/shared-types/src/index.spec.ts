import {
  OrderStatus,
  canTransitionOrder,
  calculateLineTotalPaise,
  calculatePayablePaise,
  formatPaiseToInr,
  toPaise,
  normalizeIndianPhone,
  isValidIndianPhone,
  hasRole,
  canAccessVendor,
  isApprovedRider,
  RoleType,
  RiderOnboardingStatus,
  UserStatus,
  VendorOnboardingStatus,
  canTransitionVendorOnboarding,
} from './index';

describe('Shared Types & Domain Logic', () => {
  describe('Money Calculations in Paise', () => {
    it('converts rupees to paise accurately', () => {
      expect(toPaise(100)).toBe(10000);
      expect(toPaise(12.5)).toBe(1250);
      expect(toPaise(0)).toBe(0);
    });

    it('formats paise to INR currency string', () => {
      expect(formatPaiseToInr(10000)).toMatch(/₹\s?100/);
      expect(formatPaiseToInr(1250)).toMatch(/₹\s?12\.5/);
    });

    it('calculates line item total with modifiers', () => {
      const line = {
        unitPricePaise: 12000, // ₹120
        quantity: 2,
        modifierDeltaPaise: 2000, // ₹20 extra cheese
      };
      expect(calculateLineTotalPaise(line)).toBe(28000); // 2 * 140 = ₹280
    });

    it('throws error for non-positive quantity', () => {
      expect(() => calculateLineTotalPaise({ unitPricePaise: 1000, quantity: 0 })).toThrow(
        'Quantity must be greater than zero',
      );
    });

    it('calculates total payable from quote breakdown', () => {
      const breakdown = {
        foodSubtotalPaise: 30000, // ₹300
        packagingPaise: 1000, // ₹10
        deliveryFeePaise: 4000, // ₹40
        platformFeePaise: 400, // ₹4
        discountPaise: 1000, // ₹10 off
        taxTotalPaise: 1500, // ₹15 tax
      };
      // 30000 + 1000 + 4000 + 400 + 1500 - 1000 = 35900
      expect(calculatePayablePaise(breakdown)).toBe(35900);
    });
  });

  describe('Order State Transitions', () => {
    it('allows valid state transitions', () => {
      expect(canTransitionOrder(OrderStatus.PLACED, OrderStatus.ACCEPTED)).toBe(true);
      expect(canTransitionOrder(OrderStatus.ACCEPTED, OrderStatus.PREPARING)).toBe(true);
      expect(canTransitionOrder(OrderStatus.PREPARING, OrderStatus.READY_FOR_PICKUP)).toBe(true);
      expect(canTransitionOrder(OrderStatus.READY_FOR_PICKUP, OrderStatus.PICKED_UP)).toBe(true);
      expect(canTransitionOrder(OrderStatus.PICKED_UP, OrderStatus.EN_ROUTE)).toBe(true);
      expect(canTransitionOrder(OrderStatus.EN_ROUTE, OrderStatus.DELIVERED)).toBe(true);
    });

    it('rejects invalid jumps or backwards transitions', () => {
      expect(canTransitionOrder(OrderStatus.PLACED, OrderStatus.DELIVERED)).toBe(false);
      expect(canTransitionOrder(OrderStatus.DELIVERED, OrderStatus.PREPARING)).toBe(false);
      expect(canTransitionOrder(OrderStatus.CANCELLED, OrderStatus.ACCEPTED)).toBe(false);
    });
  });

  describe('Indian Phone Number Normalization & Validation', () => {
    it('normalizes 10-digit Indian phone number', () => {
      expect(normalizeIndianPhone('9876543210')).toBe('+919876543210');
      expect(normalizeIndianPhone('6123456789')).toBe('+916123456789');
    });

    it('normalizes 11-digit leading zero Indian phone number', () => {
      expect(normalizeIndianPhone('09876543210')).toBe('+919876543210');
    });

    it('normalizes already formatted +91 number and stripped spaces/dashes', () => {
      expect(normalizeIndianPhone('+91 98765 43210')).toBe('+919876543210');
      expect(normalizeIndianPhone('+91-9876543210')).toBe('+919876543210');
      expect(normalizeIndianPhone('919876543210')).toBe('+919876543210');
    });

    it('rejects invalid prefixes or lengths', () => {
      expect(() => normalizeIndianPhone('5876543210')).toThrow(/must start with 6-9/);
      expect(() => normalizeIndianPhone('12345')).toThrow(/Invalid Indian phone number length/);
      expect(() => normalizeIndianPhone('')).toThrow(/must not be empty/);
    });

    it('validates phone with boolean helper', () => {
      expect(isValidIndianPhone('9876543210')).toBe(true);
      expect(isValidIndianPhone('+919876543210')).toBe(true);
      expect(isValidIndianPhone('12345')).toBe(false);
    });
  });

  describe('Role-Based Authorization & Ownership Checks', () => {
    const baseUser = {
      id: 'uuid-user-1',
      authProviderUid: 'fb-user-1',
      phoneE164: '+919876543210',
      email: 'vendor@example.com',
      displayName: 'Stall Owner',
      status: UserStatus.ACTIVE,
      locale: 'en-IN',
      roles: [
        {
          id: 'grant-1',
          role: RoleType.VENDOR_OWNER,
          resourceType: 'vendor',
          resourceId: 'vendor-123',
          active: true,
        },
      ],
      vendorMemberships: [
        {
          id: 'mem-1',
          vendorId: 'vendor-123',
          vendorName: 'Annapurna Tiffin',
          role: 'owner' as const,
          active: true,
        },
      ],
      riderProfile: null,
    };

    it('validates role on resource', () => {
      expect(hasRole(baseUser, RoleType.VENDOR_OWNER, 'vendor', 'vendor-123')).toBe(true);
      expect(hasRole(baseUser, RoleType.ADMIN_OPS)).toBe(false);
    });

    it('denies access if user account is suspended', () => {
      const suspendedUser = { ...baseUser, status: UserStatus.SUSPENDED };
      expect(hasRole(suspendedUser, RoleType.VENDOR_OWNER)).toBe(false);
      expect(canAccessVendor(suspendedUser, 'vendor-123')).toBe(false);
    });

    it('allows vendor access to assigned vendor and rejects unassigned vendor', () => {
      expect(canAccessVendor(baseUser, 'vendor-123')).toBe(true);
      expect(canAccessVendor(baseUser, 'vendor-999')).toBe(false);
    });

    it('validates approved rider gate', () => {
      const riderUser = {
        ...baseUser,
        roles: [
          {
            id: 'grant-2',
            role: RoleType.RIDER,
            resourceType: 'platform',
            resourceId: null,
            active: true,
          },
        ],
        riderProfile: {
          id: 'rider-1',
          onboardingStatus: RiderOnboardingStatus.PENDING,
          available: false,
        },
      };
      expect(isApprovedRider(riderUser)).toBe(false);

      const approvedRider = {
        ...riderUser,
        riderProfile: {
          ...riderUser.riderProfile,
          onboardingStatus: RiderOnboardingStatus.APPROVED,
        },
      };
      expect(isApprovedRider(approvedRider)).toBe(true);
    });
  });

  describe('Vendor Onboarding State Transitions', () => {
    it('allows valid onboarding transitions', () => {
      expect(
        canTransitionVendorOnboarding(
          VendorOnboardingStatus.DRAFT,
          VendorOnboardingStatus.SUBMITTED,
        ),
      ).toBe(true);
      expect(
        canTransitionVendorOnboarding(
          VendorOnboardingStatus.SUBMITTED,
          VendorOnboardingStatus.UNDER_REVIEW,
        ),
      ).toBe(true);
      expect(
        canTransitionVendorOnboarding(
          VendorOnboardingStatus.UNDER_REVIEW,
          VendorOnboardingStatus.APPROVED,
        ),
      ).toBe(true);
      expect(
        canTransitionVendorOnboarding(
          VendorOnboardingStatus.UNDER_REVIEW,
          VendorOnboardingStatus.INFO_REQUIRED,
        ),
      ).toBe(true);
      expect(
        canTransitionVendorOnboarding(
          VendorOnboardingStatus.INFO_REQUIRED,
          VendorOnboardingStatus.SUBMITTED,
        ),
      ).toBe(true);
      expect(
        canTransitionVendorOnboarding(
          VendorOnboardingStatus.APPROVED,
          VendorOnboardingStatus.SUSPENDED,
        ),
      ).toBe(true);
      expect(
        canTransitionVendorOnboarding(
          VendorOnboardingStatus.SUSPENDED,
          VendorOnboardingStatus.APPROVED,
        ),
      ).toBe(true);
    });

    it('rejects illegal transitions', () => {
      expect(
        canTransitionVendorOnboarding(
          VendorOnboardingStatus.DRAFT,
          VendorOnboardingStatus.APPROVED,
        ),
      ).toBe(false);
      expect(
        canTransitionVendorOnboarding(
          VendorOnboardingStatus.DRAFT,
          VendorOnboardingStatus.UNDER_REVIEW,
        ),
      ).toBe(false);
      expect(
        canTransitionVendorOnboarding(
          VendorOnboardingStatus.INFO_REQUIRED,
          VendorOnboardingStatus.APPROVED,
        ),
      ).toBe(false);
    });
  });
});
