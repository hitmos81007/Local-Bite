import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { VendorService } from './vendor.service';
import { AuthenticatedUser, RoleType, UserStatus } from '@localbite/shared-types';

describe('VendorService', () => {
  let service: VendorService;
  let mockPrisma: any;
  let mockAudit: any;

  const VENDOR_ID = '11111111-1111-4111-8111-111111111111';
  const OUTLET_ID = '22222222-2222-4222-8222-222222222222';
  const USER_ID = '33333333-3333-4333-8333-333333333333';

  const mockUser: AuthenticatedUser = {
    id: USER_ID,
    authProviderUid: 'firebase-uid-1',
    phoneE164: '+919876543210',
    email: 'owner@streetfood.in',
    displayName: 'Chef Ramesh',
    status: UserStatus.ACTIVE,
    locale: 'en-IN',
    roles: [
      {
        id: 'grant-1',
        role: RoleType.VENDOR_OWNER,
        resourceType: 'vendor',
        resourceId: VENDOR_ID,
        active: true,
      },
    ],
    vendorMemberships: [
      {
        id: 'member-1',
        vendorId: VENDOR_ID,
        vendorName: 'Ramesh Chaat Corner',
        role: 'owner',
        active: true,
      },
    ],
  };

  const otherUser: AuthenticatedUser = {
    id: '44444444-4444-4444-8444-444444444444',
    authProviderUid: 'firebase-uid-2',
    phoneE164: '+919876543211',
    email: 'other@vendor.in',
    displayName: 'Other Vendor',
    status: UserStatus.ACTIVE,
    locale: 'en-IN',
    roles: [],
    vendorMemberships: [],
  };

  const adminUser: AuthenticatedUser = {
    id: '55555555-5555-4555-8555-555555555555',
    authProviderUid: 'firebase-admin-uid',
    phoneE164: '+919999999999',
    email: 'admin@localbite.in',
    displayName: 'Ops Reviewer',
    status: UserStatus.ACTIVE,
    locale: 'en-IN',
    roles: [
      {
        id: 'grant-admin',
        role: RoleType.ADMIN_OPS,
        resourceType: 'platform',
        resourceId: null,
        active: true,
      },
    ],
    vendorMemberships: [],
  };

  beforeEach(() => {
    mockPrisma = {
      commissionPlan: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: '66666666-6666-4666-8666-666666666666', commissionBps: 1200 }),
        create: jest
          .fn()
          .mockResolvedValue({ id: '77777777-7777-4777-8777-777777777777', commissionBps: 1000 }),
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: '66666666-6666-4666-8666-666666666666', commissionBps: 1200 }),
      },
      vendor: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
      vendorMember: {
        create: jest.fn(),
        findFirst: jest.fn(),
      },
      roleGrant: {
        create: jest.fn(),
      },
      vendorCommissionAgreement: {
        create: jest.fn(),
      },
      vendorComplianceDoc: {
        create: jest.fn(),
      },
      outlet: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      outletShiftException: {
        create: jest.fn(),
      },
      $transaction: jest.fn((cb) => cb(mockPrisma)),
    };

    mockAudit = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    service = new VendorService(mockPrisma, mockAudit);
  });

  describe('Vendor Draft Onboarding', () => {
    it('creates draft with default commission plan and owner membership', async () => {
      const created = {
        id: VENDOR_ID,
        displayName: 'Ramesh Chaat Corner',
        legalName: 'Ramesh Chaat LLP',
        entityType: 'stall',
        onboardingStatus: 'DRAFT',
        status: 'PENDING',
      };
      mockPrisma.vendor.create.mockResolvedValue(created);

      const result = await service.createDraft(mockUser, {
        display_name: 'Ramesh Chaat Corner',
        legal_name: 'Ramesh Chaat LLP',
        entity_type: 'stall',
        operating_city: 'Bengaluru',
        contact_phone: '+919876543210',
        social_links: {},
      });

      expect(result.id).toBe(VENDOR_ID);
      expect(mockPrisma.vendorMember.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          vendorId: VENDOR_ID,
          userId: mockUser.id,
          role: 'OWNER',
        }),
      });
      expect(mockAudit.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'VENDOR_DRAFT_CREATED' }),
      );
    });

    it('denies cross-vendor draft updates', async () => {
      await expect(
        service.updateDraft(otherUser, VENDOR_ID, {
          display_name: 'Hacked Name',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('rejects submitting onboarding if vendor has no outlets', async () => {
      mockPrisma.vendor.findUnique.mockResolvedValue({
        id: VENDOR_ID,
        onboardingStatus: 'DRAFT',
        outlets: [], // No outlets
      });

      await expect(service.submitOnboarding(mockUser, VENDOR_ID)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('submits onboarding successfully when >= 1 outlet exists', async () => {
      mockPrisma.vendor.findUnique.mockResolvedValue({
        id: VENDOR_ID,
        onboardingStatus: 'DRAFT',
        outlets: [{ id: OUTLET_ID }],
      });
      mockPrisma.vendor.update.mockResolvedValue({
        id: VENDOR_ID,
        onboardingStatus: 'SUBMITTED',
      });

      const result = await service.submitOnboarding(mockUser, VENDOR_ID);
      expect(result.onboardingStatus).toBe('SUBMITTED');
      expect(mockAudit.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'VENDOR_ONBOARDING_SUBMITTED' }),
      );
    });
  });

  describe('Administrative Approval & Review', () => {
    it('approves application and activates outlets', async () => {
      mockPrisma.vendor.findUnique.mockResolvedValue({
        id: VENDOR_ID,
        displayName: 'Ramesh Chaat Corner',
        onboardingStatus: 'SUBMITTED',
        commissionPlanId: '66666666-6666-4666-8666-666666666666',
        outlets: [{ id: OUTLET_ID }],
      });
      mockPrisma.vendor.update.mockResolvedValue({
        id: VENDOR_ID,
        onboardingStatus: 'APPROVED',
        status: 'APPROVED',
      });

      const result = await service.reviewApplication(adminUser, VENDOR_ID, {
        action: 'approve',
        notes: 'FSSAI document verified',
        commission_bps: 1200,
      });

      expect(result.onboardingStatus).toBe('APPROVED');
      expect(mockPrisma.outlet.updateMany).toHaveBeenCalledWith({
        where: { vendorId: VENDOR_ID },
        data: {
          verificationState: 'VERIFIED',
          isActive: true,
          isPaused: false,
        },
      });
    });

    it('rejects application with recorded reason and deactivates outlets', async () => {
      mockPrisma.vendor.findUnique.mockResolvedValue({
        id: VENDOR_ID,
        displayName: 'Ramesh Chaat Corner',
        onboardingStatus: 'SUBMITTED',
        outlets: [{ id: OUTLET_ID }],
      });
      mockPrisma.vendor.update.mockResolvedValue({
        id: VENDOR_ID,
        onboardingStatus: 'REJECTED',
        status: 'REJECTED',
      });

      await service.reviewApplication(adminUser, VENDOR_ID, {
        action: 'reject',
        reason: 'Expired food safety registration',
      });

      expect(mockPrisma.outlet.updateMany).toHaveBeenCalledWith({
        where: { vendorId: VENDOR_ID },
        data: {
          isActive: false,
          isPaused: true,
        },
      });
    });

    it('rejects approval transition directly from DRAFT (must be submitted first)', async () => {
      mockPrisma.vendor.findUnique.mockResolvedValue({
        id: VENDOR_ID,
        onboardingStatus: 'DRAFT',
      });

      await expect(
        service.reviewApplication(adminUser, VENDOR_ID, {
          action: 'approve',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Outlet Management & Live Controls', () => {
    it('creates outlet scoped to vendor with unverified state', async () => {
      const outletData = {
        id: OUTLET_ID,
        vendorId: VENDOR_ID,
        name: 'Main Stall',
        latitude: 12.9352,
        longitude: 77.6245,
        pickupAddress: 'Shop 4, 80ft Road, Koramangala',
        isActive: false,
        isPaused: true,
        verificationState: 'UNVERIFIED',
      };
      mockPrisma.outlet.create.mockResolvedValue(outletData);

      const result = await service.createOutlet(mockUser, VENDOR_ID, {
        vendor_id: VENDOR_ID,
        name: 'Main Stall',
        pickup_address: 'Shop 4, 80ft Road, Koramangala',
        latitude: 12.9352,
        longitude: 77.6245,
        outlet_type: 'fixed',
      });

      expect(result.id).toBe(OUTLET_ID);
      expect(result.isActive).toBe(false);
    });

    it('prevents unpausing outlet when vendor organization is suspended', async () => {
      mockPrisma.outlet.findUnique.mockResolvedValue({
        id: OUTLET_ID,
        vendorId: VENDOR_ID,
        vendor: { status: 'SUSPENDED' },
      });

      await expect(service.toggleOutletPause(mockUser, OUTLET_ID, false)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
