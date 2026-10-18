import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from './audit.service';
import { DecodedFirebaseToken } from './firebase-admin.service';
import { SyncIdentityDto } from './dto/sync-identity.dto';
import {
  UpdateProfileDto,
  VendorInviteDto,
  RiderReviewDto,
  UserStatusUpdateDto,
} from './dto/auth-ops.dto';
import {
  AuthenticatedUser,
  UserRoleGrant,
  VendorMembership,
  UserStatus,
  RoleType,
  VendorMemberRole,
  RiderOnboardingStatus,
  normalizeIndianPhone,
} from '@localbite/shared-types';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Synchronizes a verified Firebase user with internal PostgreSQL user records.
   * Handles both existing identity retrieval and idempotent first-time provisioning.
   */
  async syncIdentity(
    firebaseUser: DecodedFirebaseToken,
    dto?: SyncIdentityDto,
  ): Promise<AuthenticatedUser> {
    const { uid } = firebaseUser;

    // 1. Check if user already exists by authProviderUid
    let existing = await this.prisma.user.findUnique({
      where: { authProviderUid: uid },
      include: {
        roleGrants: { where: { active: true } },
        vendorMembers: {
          where: { active: true },
          include: {
            vendor: { select: { id: true, legalName: true, displayName: true, status: true } },
          },
        },
        rider: true,
      },
    });

    if (existing) {
      if (existing.status !== 'ACTIVE') {
        throw new ForbiddenException({
          code: 'ACCOUNT_SUSPENDED',
          message: 'This account has been suspended. Please contact support.',
        });
      }

      // Check if we need to update phone or display name
      const phoneToUpdate = dto?.phone_e164 || firebaseUser.phone_number;
      let normalizedPhone: string | null = null;
      if (phoneToUpdate) {
        try {
          normalizedPhone = normalizeIndianPhone(phoneToUpdate);
        } catch {
          // ignore if invalid
        }
      }

      const updates: { phoneE164?: string; email?: string; displayName?: string } = {};
      if (normalizedPhone && normalizedPhone !== existing.phoneE164) {
        updates.phoneE164 = normalizedPhone;
      }
      if (dto?.email && dto.email !== existing.email) {
        updates.email = dto.email;
      }
      if (dto?.display_name && dto.display_name !== existing.displayName) {
        updates.displayName = dto.display_name;
      }

      if (Object.keys(updates).length > 0) {
        existing = await this.prisma.user.update({
          where: { id: existing.id },
          data: updates,
          include: {
            roleGrants: { where: { active: true } },
            vendorMembers: {
              where: { active: true },
              include: {
                vendor: { select: { id: true, legalName: true, displayName: true, status: true } },
              },
            },
            rider: true,
          },
        });
      }

      return this.mapToAuthenticatedUser(existing);
    }

    // 2. User does not exist — prepare first-time provisioning
    let phoneE164: string | null = null;
    const rawPhone = dto?.phone_e164 || firebaseUser.phone_number;
    if (rawPhone) {
      try {
        phoneE164 = normalizeIndianPhone(rawPhone);
      } catch (err: unknown) {
        this.logger.warn(`Could not normalize phone ${rawPhone}: ${(err as Error).message}`);
      }
    }

    const email = dto?.email || firebaseUser.email || null;
    const displayName = dto?.display_name || firebaseUser.name || 'LocalBite User';

    // 3. Create user in a transaction with idempotent concurrent insert handling
    try {
      const newUser = await this.prisma.$transaction(async (tx) => {
        // If phone is present, verify another user does not already use this phone
        if (phoneE164) {
          const phoneConflict = await tx.user.findUnique({
            where: { phoneE164 },
          });
          if (phoneConflict) {
            // If phone exists with another UID, update authProviderUid to link them safely
            const updated = await tx.user.update({
              where: { id: phoneConflict.id },
              data: { authProviderUid: uid },
              include: {
                roleGrants: { where: { active: true } },
                vendorMembers: {
                  where: { active: true },
                  include: {
                    vendor: {
                      select: { id: true, legalName: true, displayName: true, status: true },
                    },
                  },
                },
                rider: true,
              },
            });
            return updated;
          }
        }

        // Create new user record
        const created = await tx.user.create({
          data: {
            authProviderUid: uid,
            phoneE164,
            email,
            displayName,
            status: 'ACTIVE',
            locale: 'en-IN',
          },
        });

        // Always grant standard CUSTOMER role on platform
        await tx.roleGrant.create({
          data: {
            userId: created.id,
            role: 'CUSTOMER',
            resourceType: 'platform',
            resourceId: null,
            active: true,
          },
        });

        // If rider onboarding was requested, provision rider profile and rider role
        if (dto?.role_hint === 'rider') {
          await tx.roleGrant.create({
            data: {
              userId: created.id,
              role: 'RIDER',
              resourceType: 'platform',
              resourceId: null,
              active: true,
            },
          });

          await tx.rider.create({
            data: {
              userId: created.id,
              onboardingStatus: 'PENDING',
              available: false,
            },
          });
        }

        // Return user with loaded relations
        return tx.user.findUniqueOrThrow({
          where: { id: created.id },
          include: {
            roleGrants: { where: { active: true } },
            vendorMembers: {
              where: { active: true },
              include: {
                vendor: { select: { id: true, legalName: true, displayName: true, status: true } },
              },
            },
            rider: true,
          },
        });
      });

      await this.audit.logEvent({
        actorUserId: newUser.id,
        action: 'IDENTITY_PROVISIONED',
        resourceType: 'user',
        resourceId: newUser.id,
        diff: {
          authProviderUid: uid,
          phoneE164,
          roles: newUser.roleGrants.map((g) => g.role),
        },
      });

      return this.mapToAuthenticatedUser(newUser);
    } catch (err: unknown) {
      // If concurrent request created this user simultaneously (P2002 unique constraint violation)
      if ((err as { code?: string }).code === 'P2002') {
        const found = await this.prisma.user.findUnique({
          where: { authProviderUid: uid },
          include: {
            roleGrants: { where: { active: true } },
            vendorMembers: {
              where: { active: true },
              include: {
                vendor: { select: { id: true, legalName: true, displayName: true, status: true } },
              },
            },
            rider: true,
          },
        });
        if (found) {
          return this.mapToAuthenticatedUser(found);
        }
      }
      throw err;
    }
  }

  /**
   * Returns full profile for the currently authenticated user.
   */
  async getMe(userId: string): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        roleGrants: { where: { active: true } },
        vendorMembers: {
          where: { active: true },
          include: {
            vendor: { select: { id: true, legalName: true, displayName: true, status: true } },
          },
        },
        rider: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User profile not found');
    }

    if (user.status !== 'ACTIVE') {
      throw new ForbiddenException({
        code: 'ACCOUNT_SUSPENDED',
        message: 'This account has been suspended.',
      });
    }

    return this.mapToAuthenticatedUser(user);
  }

  /**
   * Updates profile fields for the authenticated user.
   */
  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User profile not found');
    }

    if (user.status !== 'ACTIVE') {
      throw new ForbiddenException('Account is suspended');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        displayName: dto.display_name,
        email: dto.email !== undefined ? dto.email : user.email,
        locale: dto.locale || user.locale,
      },
      include: {
        roleGrants: { where: { active: true } },
        vendorMembers: {
          where: { active: true },
          include: {
            vendor: { select: { id: true, legalName: true, displayName: true, status: true } },
          },
        },
        rider: true,
      },
    });

    await this.audit.logEvent({
      actorUserId: userId,
      action: 'USER_PROFILE_UPDATED',
      resourceType: 'user',
      resourceId: userId,
      diff: { displayName: dto.display_name, email: dto.email },
    });

    return this.mapToAuthenticatedUser(updated);
  }

  /**
   * Creates a single-use, unguessable, hashed invitation for vendor staff.
   */
  async createVendorInvite(
    actor: AuthenticatedUser,
    dto: VendorInviteDto,
  ): Promise<{ invite_id: string; raw_token: string; expires_at: Date }> {
    // 1. Authorize: Actor must be OWNER or MANAGER of this vendor, or SUPER_ADMIN
    const isOwnerOrManager = actor.vendorMemberships.some(
      (m: VendorMembership) =>
        m.vendorId === dto.vendor_id && m.active && (m.role === 'owner' || m.role === 'manager'),
    );
    const isSuperAdmin = actor.roles.some(
      (r: UserRoleGrant) => r.role === 'super_admin' && r.active,
    );

    if (!isOwnerOrManager && !isSuperAdmin) {
      throw new ForbiddenException('You do not have permission to invite staff for this vendor');
    }

    // 2. Prevent privilege escalation: Cannot invite an 'owner' through staff invite
    if (dto.role === ('owner' as any)) {
      throw new BadRequestException('Cannot invite an owner through staff invitation');
    }

    // 3. Generate 32-byte secure unguessable token and compute SHA-256 hash
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const invite = await this.prisma.vendorInvitation.create({
      data: {
        vendorId: dto.vendor_id,
        email: dto.email.toLowerCase(),
        role: dto.role === 'manager' ? 'MANAGER' : 'STAFF',
        tokenHash,
        invitedByUserId: actor.id,
        expiresAt,
      },
    });

    await this.audit.logEvent({
      actorUserId: actor.id,
      action: 'VENDOR_STAFF_INVITED',
      resourceType: 'vendor_invitation',
      resourceId: invite.id,
      diff: { vendorId: dto.vendor_id, email: dto.email, role: dto.role },
    });

    return {
      invite_id: invite.id,
      raw_token: rawToken,
      expires_at: expiresAt,
    };
  }

  /**
   * Accepts a vendor staff invitation using the unguessable token.
   */
  async acceptVendorInvite(
    userId: string,
    rawToken: string,
  ): Promise<{ success: boolean; vendorId: string; role: string }> {
    if (!rawToken || rawToken.length < 16) {
      throw new BadRequestException('Invalid invitation token');
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const invite = await this.prisma.vendorInvitation.findUnique({
      where: { tokenHash },
      include: { vendor: true },
    });

    if (!invite) {
      throw new NotFoundException('Invitation not found or invalid token');
    }

    if (invite.acceptedAt) {
      throw new ConflictException('This invitation has already been accepted');
    }

    if (new Date() > invite.expiresAt) {
      throw new BadRequestException('This invitation has expired');
    }

    // Process acceptance in a transaction
    await this.prisma.$transaction(async (tx) => {
      // 1. Mark invitation accepted (single use)
      await tx.vendorInvitation.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      });

      // 2. Upsert VendorMember
      const existingMember = await tx.vendorMember.findFirst({
        where: { vendorId: invite.vendorId, userId },
      });

      if (!existingMember) {
        await tx.vendorMember.create({
          data: {
            vendorId: invite.vendorId,
            userId,
            role: invite.role,
            active: true,
          },
        });
      }

      // 3. Add corresponding role grant
      const mappedRole: RoleType =
        invite.role === 'MANAGER' ? RoleType.VENDOR_MANAGER : RoleType.VENDOR_STAFF;

      const existingRole = await tx.roleGrant.findFirst({
        where: {
          userId,
          resourceType: 'vendor',
          resourceId: invite.vendorId,
        },
      });

      if (!existingRole) {
        await tx.roleGrant.create({
          data: {
            userId,
            role: mappedRole === RoleType.VENDOR_MANAGER ? 'VENDOR_STAFF' : 'VENDOR_STAFF',
            resourceType: 'vendor',
            resourceId: invite.vendorId,
            active: true,
          },
        });
      }
    });

    await this.audit.logEvent({
      actorUserId: userId,
      action: 'VENDOR_INVITATION_ACCEPTED',
      resourceType: 'vendor',
      resourceId: invite.vendorId,
      diff: { inviteId: invite.id, role: invite.role },
    });

    return {
      success: true,
      vendorId: invite.vendorId,
      role: invite.role.toLowerCase(),
    };
  }

  /**
   * Admin operation: Review and approve/suspend/reject rider onboarding.
   */
  async reviewRider(
    riderId: string,
    actor: AuthenticatedUser,
    dto: RiderReviewDto,
  ): Promise<{ id: string; onboardingStatus: string }> {
    const isOpsAdmin = actor.roles.some(
      (r: UserRoleGrant) => (r.role === 'admin_ops' || r.role === 'super_admin') && r.active,
    );
    if (!isOpsAdmin) {
      throw new ForbiddenException('Only operations administrators can review delivery partners');
    }

    const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
    if (!rider) {
      throw new NotFoundException('Rider profile not found');
    }

    const statusMap = {
      approved: 'APPROVED' as const,
      suspended: 'SUSPENDED' as const,
      rejected: 'REJECTED' as const,
    };

    const updated = await this.prisma.rider.update({
      where: { id: riderId },
      data: {
        onboardingStatus: statusMap[dto.status],
      },
    });

    await this.audit.logEvent({
      actorUserId: actor.id,
      actorRole: 'admin_ops',
      action: 'RIDER_ONBOARDING_REVIEWED',
      resourceType: 'rider',
      resourceId: riderId,
      diff: {
        oldStatus: rider.onboardingStatus,
        newStatus: updated.onboardingStatus,
        reason: dto.reason,
      },
    });

    return {
      id: updated.id,
      onboardingStatus: updated.onboardingStatus.toLowerCase(),
    };
  }

  /**
   * Admin operation: Suspend or activate a user account.
   */
  async updateUserStatus(
    targetUserId: string,
    actor: AuthenticatedUser,
    dto: UserStatusUpdateDto,
  ): Promise<{ id: string; status: string }> {
    const isOpsAdmin = actor.roles.some(
      (r: UserRoleGrant) => (r.role === 'admin_ops' || r.role === 'super_admin') && r.active,
    );
    if (!isOpsAdmin) {
      throw new ForbiddenException('Only administrators can update account status');
    }

    if (targetUserId === actor.id) {
      throw new BadRequestException('Administrators cannot suspend their own account');
    }

    const user = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) {
      throw new NotFoundException('Target user not found');
    }

    const statusMap = {
      active: 'ACTIVE' as const,
      suspended: 'SUSPENDED' as const,
      closed: 'CLOSED' as const,
    };

    const updated = await this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        status: statusMap[dto.status],
      },
    });

    await this.audit.logEvent({
      actorUserId: actor.id,
      actorRole: 'admin_ops',
      action: 'USER_STATUS_UPDATED',
      resourceType: 'user',
      resourceId: targetUserId,
      diff: { oldStatus: user.status, newStatus: updated.status, reason: dto.reason },
    });

    return {
      id: updated.id,
      status: updated.status.toLowerCase(),
    };
  }

  /**
   * Maps Prisma database User to clean domain AuthenticatedUser interface.
   */
  private mapToAuthenticatedUser(user: any): AuthenticatedUser {
    const roles = (user.roleGrants || []).map((grant: any) => ({
      id: grant.id,
      role: grant.role.toLowerCase() as RoleType,
      resourceType: grant.resourceType,
      resourceId: grant.resourceId,
      active: grant.active,
    }));

    const vendorMemberships = (user.vendorMembers || []).map((m: any) => ({
      id: m.id,
      vendorId: m.vendorId,
      vendorName: m.vendor?.displayName || m.vendor?.legalName,
      role: m.role.toLowerCase() as VendorMemberRole,
      active: m.active,
    }));

    const riderProfile = user.rider
      ? {
          id: user.rider.id,
          onboardingStatus: user.rider.onboardingStatus.toLowerCase() as RiderOnboardingStatus,
          vehicleType: user.rider.vehicleType,
          available: user.rider.available,
        }
      : null;

    return {
      id: user.id,
      authProviderUid: user.authProviderUid,
      phoneE164: user.phoneE164,
      email: user.email,
      displayName: user.displayName,
      status: user.status.toLowerCase() as UserStatus,
      locale: user.locale,
      roles,
      vendorMemberships,
      riderProfile,
    };
  }
}
