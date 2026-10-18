import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_VENDOR_KEY } from '../decorators/require-vendor.decorator';
import { AuthenticatedUser, canAccessVendor } from '@localbite/shared-types';

@Injectable()
export class VendorMemberGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requireVendor = this.reflector.getAllAndOverride<boolean>(REQUIRE_VENDOR_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requireVendor) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthenticatedUser;

    if (!user) {
      throw new ForbiddenException({
        code: 'AUTH_REQUIRED',
        message: 'Authentication required for vendor resources',
      });
    }

    // Extract vendorId from route params (:vendorId, :id), header ('x-vendor-id'), or body
    const vendorId =
      request.params?.vendorId ||
      request.params?.vendor_id ||
      request.headers['x-vendor-id'] ||
      request.body?.vendor_id ||
      (request.params?.id && request.url.includes('/vendor') ? request.params.id : null);

    if (!vendorId) {
      throw new BadRequestException({
        code: 'MISSING_VENDOR_CONTEXT',
        message: 'Vendor context (vendorId parameter or x-vendor-id header) is required',
      });
    }

    const authorized = canAccessVendor(user, vendorId);
    if (!authorized) {
      throw new ForbiddenException({
        code: 'CROSS_VENDOR_ACCESS_DENIED',
        message: 'You do not have permission to access resources belonging to this vendor',
      });
    }

    return true;
  }
}
