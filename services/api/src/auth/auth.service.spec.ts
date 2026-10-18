import { ForbiddenException, BadRequestException, ConflictException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RoleType } from '@localbite/shared-types';

describe('AuthService', () => {
  let authService: AuthService;
  let mockPrisma: any;
  let mockAudit: any;

  beforeEach(() => {
    mockAudit = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    mockPrisma = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      roleGrant: {
        create: jest.fn(),
        findFirst: jest.fn(),
      },
      rider: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      vendorInvitation: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      vendorMember: {
        create: jest.fn(),
        findFirst: jest.fn(),
      },
      $transaction: jest.fn((callback) => callback(mockPrisma)),
    };

    authService = new AuthService(mockPrisma, mockAudit);
  });

  describe('syncIdentity', () => {
    it('creates new user and assigns CUSTOMER role on first-time login', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null); // not found initially
      mockPrisma.user.findUnique.mockResolvedValueOnce(null); // phone check in tx

      const createdUser = {
        id: 'new-user-uuid',
        authProviderUid: 'fb-new-123',
        phoneE164: '+919876543210',
        email: 'newuser@localbite.in',
        displayName: 'New Customer',
        status: 'ACTIVE',
        locale: 'en-IN',
        roleGrants: [
          {
            id: 'grant-1',
            role: 'CUSTOMER',
            resourceType: 'platform',
            resourceId: null,
            active: true,
          },
        ],
        vendorMembers: [],
        rider: null,
      };

      mockPrisma.user.create.mockResolvedValue(createdUser);
      mockPrisma.user.findUniqueOrThrow = jest.fn().mockResolvedValue(createdUser);

      const result = await authService.syncIdentity({
        uid: 'fb-new-123',
        phone_number: '+919876543210',
        email: 'newuser@localbite.in',
        name: 'New Customer',
      });

      expect(result.id).toBe('new-user-uuid');
      expect(result.status).toBe('active');
      expect(result.roles[0].role).toBe(RoleType.CUSTOMER);
      expect(mockPrisma.roleGrant.create).toHaveBeenCalledWith({
        data: {
          userId: 'new-user-uuid',
          role: 'CUSTOMER',
          resourceType: 'platform',
          resourceId: null,
          active: true,
        },
      });
      expect(mockAudit.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'IDENTITY_PROVISIONED' }),
      );
    });

    it('returns existing user idempotently without duplicating records', async () => {
      const existingUser = {
        id: 'existing-uuid',
        authProviderUid: 'fb-existing-456',
        phoneE164: '+919876543210',
        email: 'existing@localbite.in',
        displayName: 'Existing User',
        status: 'ACTIVE',
        locale: 'en-IN',
        roleGrants: [
          {
            id: 'grant-1',
            role: 'CUSTOMER',
            resourceType: 'platform',
            resourceId: null,
            active: true,
          },
        ],
        vendorMembers: [],
        rider: null,
      };

      mockPrisma.user.findUnique.mockResolvedValue(existingUser);

      const result = await authService.syncIdentity({
        uid: 'fb-existing-456',
        phone_number: '+919876543210',
      });

      expect(result.id).toBe('existing-uuid');
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });

    it('rejects suspended accounts with ForbiddenException', async () => {
      const suspendedUser = {
        id: 'suspended-uuid',
        authProviderUid: 'fb-suspended-789',
        status: 'SUSPENDED',
        roleGrants: [],
        vendorMembers: [],
      };

      mockPrisma.user.findUnique.mockResolvedValue(suspendedUser);

      await expect(authService.syncIdentity({ uid: 'fb-suspended-789' })).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('rejects attempted role escalation via role_hint (only customer or rider permitted)', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      const createdUser = {
        id: 'user-uuid',
        authProviderUid: 'fb-hack-1',
        phoneE164: '+919876543210',
        status: 'ACTIVE',
        locale: 'en-IN',
        roleGrants: [
          {
            id: 'grant-1',
            role: 'CUSTOMER',
            resourceType: 'platform',
            resourceId: null,
            active: true,
          },
        ],
        vendorMembers: [],
        rider: null,
      };

      mockPrisma.user.create.mockResolvedValue(createdUser);
      mockPrisma.user.findUniqueOrThrow = jest.fn().mockResolvedValue(createdUser);

      await authService.syncIdentity(
        { uid: 'fb-hack-1', phone_number: '+919876543210' },
        { role_hint: 'super_admin' as any }, // Malicious attempt to self-grant super admin
      );

      // Verify that SUPER_ADMIN was NEVER created!
      expect(mockPrisma.roleGrant.create).not.toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ role: 'SUPER_ADMIN' }) }),
      );
      // Only CUSTOMER grant was issued
      expect(mockPrisma.roleGrant.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ role: 'CUSTOMER' }) }),
      );
    });

    it('creates rider profile in PENDING status when role_hint is rider', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      const createdUser = {
        id: 'rider-user-uuid',
        authProviderUid: 'fb-rider-1',
        phoneE164: '+919876543210',
        status: 'ACTIVE',
        locale: 'en-IN',
        roleGrants: [
          {
            id: 'grant-1',
            role: 'CUSTOMER',
            resourceType: 'platform',
            resourceId: null,
            active: true,
          },
          {
            id: 'grant-2',
            role: 'RIDER',
            resourceType: 'platform',
            resourceId: null,
            active: true,
          },
        ],
        vendorMembers: [],
        rider: { id: 'r-1', onboardingStatus: 'PENDING', vehicleType: null, available: false },
      };

      mockPrisma.user.create.mockResolvedValue(createdUser);
      mockPrisma.user.findUniqueOrThrow = jest.fn().mockResolvedValue(createdUser);

      const result = await authService.syncIdentity(
        { uid: 'fb-rider-1', phone_number: '+919876543210' },
        { role_hint: 'rider' },
      );

      expect(mockPrisma.rider.create).toHaveBeenCalledWith({
        data: {
          userId: 'rider-user-uuid',
          onboardingStatus: 'PENDING',
          available: false,
        },
      });
      expect(result.riderProfile?.onboardingStatus).toBe('pending');
    });

    it('handles concurrent first-login requests gracefully via P2002 fallback', async () => {
      mockPrisma.user.findUnique
        .mockResolvedValueOnce(null) // first check
        .mockResolvedValueOnce({
          id: 'concurrent-user-uuid',
          authProviderUid: 'fb-concurrent-1',
          status: 'ACTIVE',
          roleGrants: [{ id: 'g-1', role: 'CUSTOMER', resourceType: 'platform', active: true }],
          vendorMembers: [],
        }); // fallback after collision

      mockPrisma.$transaction.mockRejectedValueOnce({ code: 'P2002' }); // unique violation

      const result = await authService.syncIdentity({ uid: 'fb-concurrent-1' });
      expect(result.id).toBe('concurrent-user-uuid');
    });
  });

  describe('Vendor Staff Invitations', () => {
    const ownerActor = {
      id: 'owner-uuid',
      authProviderUid: 'fb-owner',
      phoneE164: '+919876543210',
      email: 'owner@stall.com',
      displayName: 'Stall Owner',
      status: 'active' as const,
      locale: 'en-IN',
      roles: [],
      vendorMemberships: [{ id: 'm-1', vendorId: 'v-123', role: 'owner' as const, active: true }],
      riderProfile: null,
    };

    it('generates unguessable token and hashes it before storage', async () => {
      mockPrisma.vendorInvitation.create.mockResolvedValue({
        id: 'invite-uuid',
        vendorId: 'v-123',
        email: 'chef@stall.com',
        role: 'STAFF',
        expiresAt: new Date(Date.now() + 86400000),
      });

      const invite = await authService.createVendorInvite(ownerActor, {
        vendor_id: 'v-123',
        email: 'chef@stall.com',
        role: 'staff',
      });

      expect(invite.raw_token).toBeDefined();
      expect(invite.raw_token.length).toBe(64); // 32 bytes hex = 64 characters
      // Ensure raw token is NOT saved directly to database (tokenHash is saved)
      expect(mockPrisma.vendorInvitation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tokenHash: expect.not.stringMatching(invite.raw_token), // Must be a SHA-256 hash!
          }),
        }),
      );
    });

    it('rejects attempt to invite an owner via staff invitation', async () => {
      await expect(
        authService.createVendorInvite(ownerActor, {
          vendor_id: 'v-123',
          email: 'newowner@stall.com',
          role: 'owner' as any,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects staff invite creation from unauthorized user', async () => {
      const unauthorizedActor = {
        ...ownerActor,
        vendorMemberships: [], // Not a member of v-123
      };

      await expect(
        authService.createVendorInvite(unauthorizedActor, {
          vendor_id: 'v-123',
          email: 'chef@stall.com',
          role: 'staff',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('accepts valid invitation, grants VendorMember, and prevents reuse', async () => {
      const validInvite = {
        id: 'invite-1',
        vendorId: 'v-123',
        email: 'chef@stall.com',
        role: 'STAFF',
        acceptedAt: null,
        expiresAt: new Date(Date.now() + 100000),
      };

      mockPrisma.vendorInvitation.findUnique.mockResolvedValue(validInvite);
      mockPrisma.vendorMember.findFirst.mockResolvedValue(null);
      mockPrisma.roleGrant.findFirst.mockResolvedValue(null);

      const result = await authService.acceptVendorInvite(
        'user-chef-id',
        'abcdef1234567890abcdef1234567890',
      );
      expect(result.success).toBe(true);
      expect(result.vendorId).toBe('v-123');
      expect(result.role).toBe('staff');

      // Verify single use: marks acceptedAt
      expect(mockPrisma.vendorInvitation.update).toHaveBeenCalledWith({
        where: { id: 'invite-1' },
        data: expect.objectContaining({ acceptedAt: expect.any(Date) }),
      });
    });

    it('rejects already accepted invitation token', async () => {
      const alreadyAcceptedInvite = {
        id: 'invite-1',
        vendorId: 'v-123',
        acceptedAt: new Date(), // Already accepted
        expiresAt: new Date(Date.now() + 100000),
      };

      mockPrisma.vendorInvitation.findUnique.mockResolvedValue(alreadyAcceptedInvite);

      await expect(
        authService.acceptVendorInvite('user-chef-id', 'abcdef1234567890abcdef1234567890'),
      ).rejects.toThrow(ConflictException);
    });
  });
});
