import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { ReconciliationService } from './reconciliation.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RoleType,
  AuthenticatedUser,
  ReconciliationRunDto,
  ReconciliationCaseDto,
} from '@localbite/shared-types';
import {
  CreateReconciliationRunSchema,
  ResolveReconciliationCaseSchema,
} from '@localbite/shared-validation';

@Controller('v1/finance/reconciliation')
@UseGuards(FirebaseAuthGuard, RolesGuard)
@Roles(RoleType.SUPER_ADMIN, RoleType.FINANCE_ADMIN, RoleType.FINANCE_ANALYST, RoleType.FINANCE_APPROVER)
export class ReconciliationController {
  constructor(private readonly reconciliationService: ReconciliationService) {}

  @Get('runs')
  async listRuns(): Promise<{ status: string; runs: ReconciliationRunDto[] }> {
    const runs = await this.reconciliationService.listRuns();
    return { status: 'ok', runs };
  }

  @Post('runs')
  async triggerRun(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; run: ReconciliationRunDto }> {
    const parsed = CreateReconciliationRunSchema.safeParse(body || {});
    const provider = parsed.success ? parsed.data.provider : 'razorpay';
    const runDate = parsed.success ? new Date(parsed.data.runDate) : new Date();

    const run = await this.reconciliationService.executeReconciliationRun(
      provider,
      runDate,
      user,
    );

    return { status: 'ok', run };
  }

  @Get('cases')
  async listCases(
    @Query('status') status?: string,
  ): Promise<{ status: string; cases: ReconciliationCaseDto[] }> {
    const cases = await this.reconciliationService.listCases(status);
    return { status: 'ok', cases };
  }

  @Post('cases/:id/resolve')
  async resolveCase(
    @Param('id') caseId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; case: ReconciliationCaseDto }> {
    const parsed = ResolveReconciliationCaseSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid case resolution payload',
        details: parsed.error.issues,
      });
    }

    const { resolutionNotes, actionTaken } = parsed.data;
    const resolved = await this.reconciliationService.resolveCase(
      caseId,
      resolutionNotes,
      actionTaken,
      user,
    );

    return { status: 'ok', case: resolved };
  }
}
