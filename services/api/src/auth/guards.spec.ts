import { UnauthorizedException, ForbiddenException, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FirebaseAuthGuard } from './guards/firebase-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { VendorMemberGuard } from './guards/vendor-member.guard';
import { RiderApprovedGuard } from './guards/rider-approved.guard';
import { RoleType, UserStatus, RiderOnboardingStatus } from '@localbite/shared-types';

describe('Auth & Permission Guards', () => {
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
  });

  const createMockContext = (
    headers: any = {},
    user: any = null,
    params: any = {},
    body: any = {},
  ): ExecutionContext => {
    const req = {
      headers,
      user,
      params,
      body,
      url: '/test',
    };
    return {
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => ({}),
        getNext: () => ({}),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as any;
  };

  describe('FirebaseAuthGuard', () => {
    let guard: FirebaseAuthGuard;
    let mockFirebaseAdmin: any;
    let mockAuthService: any;

    beforeEach(() => {
      mockFirebaseAdmin = {
        verifyIdToken: jest.fn(),
      };
      mockAuthService = {
        syncIdentity: jest.fn(),
      };
      guard = new FirebaseAuthGuard(reflector, mockFirebaseAdmin, mockAuthService);
    });

    it('rejects requests without Bearer token on protected routes', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false); // not public
      const context = createMockContext();

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });

    it('allows requests without token on @Public() routes', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true); // is public
      const context = createMockContext();

      const result = await guard.canActivate(context);
      expect(result).toBe(true);
    });

    it('verifies token, syncs identity, and attaches user to request', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      const reqHeaders = { authorization: 'Bearer valid-id-token' };
      const context = createMockContext(reqHeaders);

      mockFirebaseAdmin.verifyIdToken.mockResolvedValue({ uid: 'fb-user-1' });
      mockAuthService.syncIdentity.mockResolvedValue({
        id: 'u-1',
        authProviderUid: 'fb-user-1',
        status: 'active',
        roles: [],
      });

      const result = await guard.canActivate(context);
      expect(result).toBe(true);
      const req = context.switchToHttp().getRequest();
      expect(req.user).toBeDefined();
      expect(req.user.id).toBe('u-1');
    });

    it('rejects suspended accounts with ForbiddenException', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      const reqHeaders = { authorization: 'Bearer suspended-token' };
      const context = createMockContext(reqHeaders);

      mockFirebaseAdmin.verifyIdToken.mockResolvedValue({ uid: 'fb-suspended' });
      mockAuthService.syncIdentity.mockResolvedValue({
        id: 'u-suspended',
        authProviderUid: 'fb-suspended',
        status: 'suspended',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('RolesGuard', () => {
    let guard: RolesGuard;

    beforeEach(() => {
      guard = new RolesGuard(reflector);
    });

    it('allows request when no roles are specified on route', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      const context = createMockContext({}, { roles: [] });

      expect(guard.canActivate(context)).toBe(true);
    });

    it('allows request when user possesses required role', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([RoleType.ADMIN_OPS]);
      const user = {
        id: 'admin-1',
        status: UserStatus.ACTIVE,
        roles: [{ role: RoleType.ADMIN_OPS, active: true, resourceType: 'platform' }],
      };
      const context = createMockContext({}, user);

      expect(guard.canActivate(context)).toBe(true);
    });

    it('denies request with 403 when user lacks required role', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([RoleType.ADMIN_OPS]);
      const user = {
        id: 'customer-1',
        status: UserStatus.ACTIVE,
        roles: [{ role: RoleType.CUSTOMER, active: true, resourceType: 'platform' }],
      };
      const context = createMockContext({}, user);

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  describe('VendorMemberGuard', () => {
    let guard: VendorMemberGuard;

    beforeEach(() => {
      guard = new VendorMemberGuard(reflector);
    });

    it('allows access to authorized vendor', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
      const user = {
        id: 'v-user-1',
        status: UserStatus.ACTIVE,
        roles: [],
        vendorMemberships: [{ vendorId: 'vendor-koramangala-1', active: true, role: 'owner' }],
      };
      const context = createMockContext({}, user, { vendorId: 'vendor-koramangala-1' });

      expect(guard.canActivate(context)).toBe(true);
    });

    it('denies cross-vendor access to other vendor stall', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
      const user = {
        id: 'v-user-1',
        status: UserStatus.ACTIVE,
        roles: [],
        vendorMemberships: [{ vendorId: 'vendor-koramangala-1', active: true, role: 'owner' }],
      };
      // User attempts to access vendor-indiranagar-2!
      const context = createMockContext({}, user, { vendorId: 'vendor-indiranagar-2' });

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  describe('RiderApprovedGuard', () => {
    let guard: RiderApprovedGuard;

    beforeEach(() => {
      guard = new RiderApprovedGuard();
    });

    it('allows approved rider to access active delivery operations', () => {
      const approvedRider = {
        id: 'r-user-1',
        status: UserStatus.ACTIVE,
        roles: [{ role: RoleType.RIDER, active: true, resourceType: 'platform' }],
        riderProfile: {
          id: 'rider-1',
          onboardingStatus: RiderOnboardingStatus.APPROVED,
          available: true,
        },
      };
      const context = createMockContext({}, approvedRider);

      expect(guard.canActivate(context)).toBe(true);
    });

    it('blocks pending rider with RIDER_PENDING_APPROVAL exception', () => {
      const pendingRider = {
        id: 'r-user-pending',
        status: UserStatus.ACTIVE,
        roles: [{ role: RoleType.RIDER, active: true, resourceType: 'platform' }],
        riderProfile: {
          id: 'rider-pending',
          onboardingStatus: RiderOnboardingStatus.PENDING,
          available: false,
        },
      };
      const context = createMockContext({}, pendingRider);

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('blocks suspended or rejected rider with RIDER_ACCESS_DENIED exception', () => {
      const suspendedRider = {
        id: 'r-user-suspended',
        status: UserStatus.ACTIVE,
        roles: [{ role: RoleType.RIDER, active: true, resourceType: 'platform' }],
        riderProfile: {
          id: 'rider-suspended',
          onboardingStatus: RiderOnboardingStatus.SUSPENDED,
          available: false,
        },
      };
      const context = createMockContext({}, suspendedRider);

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });
});
