import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { VendorService } from './vendor.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthenticatedUser, RoleType } from '@localbite/shared-types';
import { ReviewVendorApplication } from '@localbite/shared-validation';

@Controller('v1/ops/vendors')
@UseGuards(FirebaseAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN_OPS, RoleType.SUPER_ADMIN)
export class AdminVendorController {
  constructor(private readonly vendorService: VendorService) {}

  @Get()
  async listApplications(@Query('status') status?: string) {
    return this.vendorService.listApplications(status);
  }

  @Get(':vendorId')
  async getApplication(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vendorId') vendorId: string,
  ) {
    return this.vendorService.getVendorProfile(user, vendorId);
  }

  @Post(':vendorId/review')
  async reviewApplication(
    @CurrentUser() adminUser: AuthenticatedUser,
    @Param('vendorId') vendorId: string,
    @Body() body: ReviewVendorApplication,
  ) {
    return this.vendorService.reviewApplication(adminUser, vendorId, body);
  }
}
