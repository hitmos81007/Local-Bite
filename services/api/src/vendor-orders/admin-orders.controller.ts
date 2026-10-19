import {
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import { VendorOrdersService } from './vendor-orders.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RoleType } from '@localbite/shared-types';

@Controller(['v1/admin/orders', 'v1/ops/orders'])
@UseGuards(FirebaseAuthGuard, RolesGuard)
@Roles(
  RoleType.ADMIN_OPS,
  RoleType.SUPER_ADMIN,
  RoleType.SUPPORT_AGENT,
  RoleType.SUPPORT_SUPERVISOR,
  RoleType.FINANCE_ADMIN,
)
export class AdminOrdersController {
  constructor(private readonly vendorOrdersService: VendorOrdersService) {}

  @Get()
  async listOrders(
    @Query('outlet_id') outletId?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.vendorOrdersService.adminListOrders({
      outletId,
      status,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }

  @Get('exceptions')
  async getExceptions() {
    return this.vendorOrdersService.adminGetExceptions();
  }
}
