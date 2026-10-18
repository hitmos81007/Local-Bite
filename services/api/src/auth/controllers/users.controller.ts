import { Controller, Get, Patch, Body, UseGuards, BadRequestException } from '@nestjs/common';
import { AuthService } from '../auth.service';
import { FirebaseAuthGuard } from '../guards/firebase-auth.guard';
import { CurrentUser } from '../decorators/current-user.decorator';
import { AuthenticatedUser } from '@localbite/shared-types';
import { UpdateProfileDto } from '../dto/auth-ops.dto';
import { UpdateProfileRequestSchema } from '@localbite/shared-validation';

@Controller()
@UseGuards(FirebaseAuthGuard)
export class UsersController {
  constructor(private readonly authService: AuthService) {}

  /**
   * Private user profile endpoint (contract /v1/me and alias /v1/users/me).
   */
  @Get(['v1/me', 'v1/users/me'])
  async getProfile(@CurrentUser() user: AuthenticatedUser) {
    return {
      status: 'ok',
      user,
    };
  }

  /**
   * Updates private user profile.
   */
  @Patch(['v1/me', 'v1/users/me'])
  async updateProfile(@CurrentUser() user: AuthenticatedUser, @Body() body: UpdateProfileDto) {
    const parsed = UpdateProfileRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: parsed.error.errors.map((e: { message: string }) => e.message).join('; '),
      });
    }

    const updated = await this.authService.updateProfile(user.id, parsed.data);
    return {
      status: 'ok',
      user: updated,
    };
  }
}
