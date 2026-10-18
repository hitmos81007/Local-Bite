import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Headers,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from '../auth.service';
import { FirebaseAdminService } from '../firebase-admin.service';
import { FirebaseAuthGuard } from '../guards/firebase-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { CurrentUser } from '../decorators/current-user.decorator';
import { Public } from '../decorators/public.decorator';
import { Roles } from '../decorators/roles.decorator';
import { SyncIdentityDto } from '../dto/sync-identity.dto';
import { VendorInviteDto, AcceptVendorInviteDto } from '../dto/auth-ops.dto';
import {
  AuthenticatedUser,
  UserRoleGrant,
  VendorMembership,
  RoleType,
} from '@localbite/shared-types';
import {
  SyncIdentityRequestSchema,
  VendorInviteRequestSchema,
  AcceptVendorInviteRequestSchema,
} from '@localbite/shared-validation';

@Controller('v1/auth')
@UseGuards(FirebaseAuthGuard, RolesGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly firebaseAdmin: FirebaseAdminService,
  ) {}

  /**
   * Synchronizes Firebase authentication token with internal PostgreSQL user identity.
   */
  @Post('sync')
  @Public()
  async syncIdentity(
    @Headers('authorization') authHeader: string | undefined,
    @Body() body: SyncIdentityDto,
  ) {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authorization Bearer token is required');
    }

    const token = authHeader.substring(7).trim();
    const decoded = await this.firebaseAdmin.verifyIdToken(token);

    // Validate body with Zod schema if provided
    const parsedBody = SyncIdentityRequestSchema.safeParse(body);
    const validDto = parsedBody.success ? parsedBody.data : undefined;

    const user = await this.authService.syncIdentity(decoded, validDto as any);
    return {
      status: 'ok',
      user,
    };
  }

  /**
   * Returns current authenticated user and all associated roles & memberships.
   */
  @Get('me')
  async getMe(@CurrentUser() user: AuthenticatedUser) {
    return {
      status: 'ok',
      user,
    };
  }

  /**
   * Returns list of effective capability strings for client UI permission rendering.
   */
  @Get('permissions')
  async getPermissions(@CurrentUser() user: AuthenticatedUser) {
    const permissions: string[] = [];

    user.roles.forEach((grant: UserRoleGrant) => {
      if (grant.active) {
        permissions.push(`role:${grant.role}`);
      }
    });

    user.vendorMemberships.forEach((m: VendorMembership) => {
      if (m.active) {
        permissions.push(`vendor:${m.vendorId}:${m.role}`);
      }
    });

    if (user.riderProfile) {
      permissions.push(`rider:status:${user.riderProfile.onboardingStatus}`);
    }

    return {
      status: 'ok',
      permissions,
    };
  }

  /**
   * Invites new staff to a vendor organization. Requires Vendor Owner, Manager, or Super Admin.
   */
  @Post('vendor/invite')
  @Roles(RoleType.VENDOR_OWNER, RoleType.VENDOR_MANAGER, RoleType.SUPER_ADMIN)
  async inviteVendorStaff(@CurrentUser() actor: AuthenticatedUser, @Body() body: VendorInviteDto) {
    const parsed = VendorInviteRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new UnauthorizedException({
        code: 'VALIDATION_ERROR',
        message: parsed.error.errors.map((e: { message: string }) => e.message).join('; '),
      });
    }

    const result = await this.authService.createVendorInvite(actor, parsed.data as any);
    return {
      status: 'ok',
      invite: result,
    };
  }

  /**
   * Accepts a vendor staff invitation using unguessable token.
   */
  @Post('vendor/accept-invite')
  async acceptVendorInvite(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: AcceptVendorInviteDto,
  ) {
    const parsed = AcceptVendorInviteRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new UnauthorizedException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid invitation token format',
      });
    }

    const result = await this.authService.acceptVendorInvite(user.id, parsed.data.token);
    return {
      status: 'ok',
      result,
    };
  }
}
