import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { AuthenticatedUser, isApprovedRider } from '@localbite/shared-types';

@Injectable()
export class RiderApprovedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthenticatedUser;

    if (!user) {
      throw new ForbiddenException({
        code: 'AUTH_REQUIRED',
        message: 'Authentication required for rider operations',
      });
    }

    if (!user.riderProfile) {
      throw new ForbiddenException({
        code: 'NOT_A_RIDER',
        message: 'User does not possess a rider profile',
      });
    }

    if (user.riderProfile.onboardingStatus === 'pending') {
      throw new ForbiddenException({
        code: 'RIDER_PENDING_APPROVAL',
        message: 'Your rider account is under verification by our operations team.',
      });
    }

    if (
      user.riderProfile.onboardingStatus === 'suspended' ||
      user.riderProfile.onboardingStatus === 'rejected'
    ) {
      throw new ForbiddenException({
        code: 'RIDER_ACCESS_DENIED',
        message: `Rider account is ${user.riderProfile.onboardingStatus}. Access to delivery operations is barred.`,
      });
    }

    if (!isApprovedRider(user)) {
      throw new ForbiddenException({
        code: 'RIDER_UNAUTHORIZED',
        message: 'Delivery operations require an approved rider partner account.',
      });
    }

    return true;
  }
}
