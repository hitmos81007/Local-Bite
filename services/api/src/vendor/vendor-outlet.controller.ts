import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { VendorService } from './vendor.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthenticatedUser } from '@localbite/shared-types';
import {
  CreateOutlet,
  UpdateOutlet,
  OutletPauseToggle,
  OutletPauseToggleSchema,
} from '@localbite/shared-validation';

@Controller('v1/vendor/outlets')
@UseGuards(FirebaseAuthGuard)
export class VendorOutletController {
  constructor(private readonly vendorService: VendorService) {}

  @Post()
  async createOutlet(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateOutlet,
  ) {
    if (!body.vendor_id) {
      throw new BadRequestException({
        code: 'MISSING_VENDOR_ID',
        message: 'vendor_id is required to create an outlet',
      });
    }
    return this.vendorService.createOutlet(user, body.vendor_id, body);
  }

  @Get()
  async listOutlets(
    @CurrentUser() user: AuthenticatedUser,
    @Query('vendor_id') vendorId?: string,
  ) {
    let targetVendorId = vendorId;
    if (!targetVendorId) {
      const active = user.vendorMemberships?.find((m) => m.active);
      if (!active) {
        throw new BadRequestException({
          code: 'VENDOR_CONTEXT_REQUIRED',
          message: 'vendor_id query parameter required',
        });
      }
      targetVendorId = active.vendorId;
    }
    return this.vendorService.listVendorOutlets(user, targetVendorId);
  }

  @Get(':outletId')
  async getOutlet(
    @CurrentUser() user: AuthenticatedUser,
    @Param('outletId') outletId: string,
  ) {
    return this.vendorService.getOutlet(user, outletId);
  }

  @Patch(':outletId')
  async updateOutlet(
    @CurrentUser() user: AuthenticatedUser,
    @Param('outletId') outletId: string,
    @Body() body: UpdateOutlet,
  ) {
    return this.vendorService.updateOutlet(user, outletId, body);
  }

  @Post(':outletId/pause')
  async togglePause(
    @CurrentUser() user: AuthenticatedUser,
    @Param('outletId') outletId: string,
    @Body() body: OutletPauseToggle,
  ) {
    const validated = OutletPauseToggleSchema.parse(body);
    return this.vendorService.toggleOutletPause(
      user,
      outletId,
      validated.is_paused,
      validated.reason,
      validated.paused_until,
    );
  }
}
