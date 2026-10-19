import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Res,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { Response } from 'express';
import { SettlementsService } from './settlements.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RoleType,
  AuthenticatedUser,
  VendorSettlementStatementDto,
} from '@localbite/shared-types';

@Controller()
@UseGuards(FirebaseAuthGuard, RolesGuard)
export class SettlementsController {
  constructor(private readonly settlementsService: SettlementsService) {}

  @Get('v1/vendor/settlement-statements')
  async getVendorSettlementStatement(
    @Query('vendor_id') vendorIdQuery?: string,
    @Query('vendorId') vendorIdQueryAlt?: string,
    @Query('start_date') startDateQuery?: string,
    @Query('startDate') startDateQueryAlt?: string,
    @Query('periodStart') periodStartQuery?: string,
    @Query('end_date') endDateQuery?: string,
    @Query('endDate') endDateQueryAlt?: string,
    @Query('periodEnd') periodEndQuery?: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<{ status: string; statement: VendorSettlementStatementDto }> {
    const vendorId = vendorIdQueryAlt || vendorIdQuery || user?.vendorMemberships?.[0]?.vendorId;
    if (!vendorId) {
      throw new BadRequestException('vendorId is required');
    }

    const endStr = periodEndQuery || endDateQueryAlt || endDateQuery;
    const startStr = periodStartQuery || startDateQueryAlt || startDateQuery;

    const periodEnd = endStr ? new Date(endStr) : new Date();
    const periodStart = startStr
      ? new Date(startStr)
      : new Date(periodEnd.getTime() - 7 * 24 * 60 * 60 * 1000); // 7 days prior by default

    const statement = await this.settlementsService.getVendorSettlementStatement(
      vendorId,
      periodStart,
      periodEnd,
      user!,
    );

    return { status: 'ok', statement };
  }

  @Get(['v1/vendor/settlement-statements/csv', 'v1/vendor/settlement-statements/export/csv'])
  async exportSettlementCsv(
    @Query('vendor_id') vendorIdQuery?: string,
    @Query('vendorId') vendorIdQueryAlt?: string,
    @Query('start_date') startDateQuery?: string,
    @Query('startDate') startDateQueryAlt?: string,
    @Query('periodStart') periodStartQuery?: string,
    @Query('end_date') endDateQuery?: string,
    @Query('endDate') endDateQueryAlt?: string,
    @Query('periodEnd') periodEndQuery?: string,
    @CurrentUser() user?: AuthenticatedUser,
    @Res() res?: Response,
  ): Promise<void> {
    const vendorId = vendorIdQueryAlt || vendorIdQuery || user?.vendorMemberships?.[0]?.vendorId;
    if (!vendorId) {
      throw new BadRequestException('vendorId is required');
    }

    const endStr = periodEndQuery || endDateQueryAlt || endDateQuery;
    const startStr = periodStartQuery || startDateQueryAlt || startDateQuery;

    const periodEnd = endStr ? new Date(endStr) : new Date();
    const periodStart = startStr
      ? new Date(startStr)
      : new Date(periodEnd.getTime() - 7 * 24 * 60 * 60 * 1000);

    const csvData = await this.settlementsService.exportStatementCsv(
      vendorId,
      periodStart,
      periodEnd,
      user!,
    );

    if (res) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="settlement_${vendorId.substring(0, 8)}_${Date.now()}.csv"`,
      );
      res.send(csvData);
    }
  }

  @Get('v1/admin/commission-plans')
  @Roles(RoleType.SUPER_ADMIN, RoleType.ADMIN_OPS, RoleType.FINANCE_ADMIN)
  async getCommissionPlans() {
    const plans = await this.settlementsService.getCommissionPlans();
    return { status: 'ok', plans };
  }

  @Post('v1/admin/commission-plans')
  @Roles(RoleType.SUPER_ADMIN, RoleType.FINANCE_ADMIN)
  async createCommissionPlan(
    @Body('name') name: string,
    @Body('commission_bps') commissionBps: number,
    @Body('commissionBps') commissionBpsAlt: number,
    @Body('effective_from') effectiveFromStr: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const bps = commissionBpsAlt || commissionBps;
    if (!name || bps === undefined || bps < 0 || bps > 10000) {
      throw new BadRequestException('Valid name and commissionBps (0-10000) are required');
    }

    const plan = await this.settlementsService.createCommissionPlan(
      name,
      bps,
      effectiveFromStr ? new Date(effectiveFromStr) : new Date(),
      user,
    );

    return { status: 'ok', plan };
  }
}
