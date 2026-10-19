import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { OpsFinanceService } from './ops-finance.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RoleType, AdminDashboardMetricsDto, LedgerJournalDto } from '@localbite/shared-types';

@Controller()
@UseGuards(FirebaseAuthGuard, RolesGuard)
export class OpsFinanceController {
  constructor(private readonly opsFinanceService: OpsFinanceService) {}

  @Get('v1/ops/dashboard-metrics')
  @Roles(RoleType.SUPER_ADMIN, RoleType.ADMIN_OPS, RoleType.FINANCE_ADMIN)
  async getDashboardMetrics(
    @Query('from') fromStr?: string,
    @Query('to') toStr?: string,
  ): Promise<{ status: string; metrics: AdminDashboardMetricsDto }> {
    const from = fromStr ? new Date(fromStr) : undefined;
    const to = toStr ? new Date(toStr) : undefined;
    const metrics = await this.opsFinanceService.getDashboardMetrics(from, to);
    return { status: 'ok', metrics };
  }

  @Get('v1/ops/cancellations')
  @Roles(
    RoleType.SUPER_ADMIN,
    RoleType.ADMIN_OPS,
    RoleType.SUPPORT_AGENT,
    RoleType.SUPPORT_SUPERVISOR,
  )
  async listCancellations(@Query('limit') limitStr?: string, @Query('offset') offsetStr?: string) {
    const limit = limitStr ? parseInt(limitStr, 10) : 20;
    const offset = offsetStr ? parseInt(offsetStr, 10) : 0;
    const result = await this.opsFinanceService.listCancellations(limit, offset);
    return { status: 'ok', ...result };
  }

  @Get('v1/finance/ledger/journals')
  @Roles(
    RoleType.SUPER_ADMIN,
    RoleType.FINANCE_ADMIN,
    RoleType.FINANCE_ANALYST,
    RoleType.FINANCE_APPROVER,
  )
  async getLedgerJournals(
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string,
  ): Promise<{ status: string; journals: LedgerJournalDto[]; total: number }> {
    const limit = limitStr ? parseInt(limitStr, 10) : 50;
    const offset = offsetStr ? parseInt(offsetStr, 10) : 0;
    const result = await this.opsFinanceService.getLedgerJournals(limit, offset);
    return { status: 'ok', ...result };
  }

  @Get('v1/orders/:id/receipt')
  async getOrderReceipt(@Param('id') orderId: string) {
    const receipt = await this.opsFinanceService.getOrderReceipt(orderId);
    return { status: 'ok', receipt };
  }

  @Get('v1/admin/roles')
  @Roles(RoleType.SUPER_ADMIN, RoleType.ADMIN_OPS)
  async getAdminRoles() {
    return {
      status: 'ok',
      roles: Object.values(RoleType),
    };
  }
}
