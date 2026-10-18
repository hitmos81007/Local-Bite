import { Controller, Get, UseGuards, ForbiddenException } from '@nestjs/common';
import { FirebaseAuthGuard } from '../guards/firebase-auth.guard';
import { CurrentUser } from '../decorators/current-user.decorator';
import { AuthenticatedUser } from '@localbite/shared-types';

@Controller('v1/rider')
@UseGuards(FirebaseAuthGuard)
export class RiderAuthController {
  /**
   * Returns rider onboarding, availability, and vehicle verification status.
   */
  @Get('me')
  async getRiderStatus(@CurrentUser() user: AuthenticatedUser) {
    if (!user.riderProfile) {
      throw new ForbiddenException({
        code: 'NOT_A_RIDER',
        message: 'Authenticated identity has not registered as a delivery partner',
      });
    }

    return {
      status: 'ok',
      rider: {
        id: user.riderProfile.id,
        onboarding_status: user.riderProfile.onboardingStatus,
        vehicle_type: user.riderProfile.vehicleType,
        available: user.riderProfile.available,
        display_name: user.displayName,
        phone_e164: user.phoneE164,
      },
    };
  }
}
