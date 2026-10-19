import { Injectable, Logger, ForbiddenException } from '@nestjs/common';

export interface FinancialSafetyStatus {
  paymentsLiveEnabled: boolean;
  refundsLiveEnabled: boolean;
  payoutsLiveEnabled: boolean;
  marketplaceTransfersEnabled: boolean;
  environment: string;
}

@Injectable()
export class FinancialSafetyService {
  private readonly logger = new Logger(FinancialSafetyService.name);

  private readonly paymentsLiveEnabled: boolean;
  private readonly refundsLiveEnabled: boolean;
  private readonly payoutsLiveEnabled: boolean;
  private readonly marketplaceTransfersEnabled: boolean;
  private readonly environment: string;

  constructor() {
    this.environment = process.env.NODE_ENV || 'development';

    // Strict boolean parsing: must be explicitly 'true'
    this.paymentsLiveEnabled = process.env.PAYMENTS_LIVE_ENABLED === 'true';
    this.refundsLiveEnabled = process.env.REFUNDS_LIVE_ENABLED === 'true';
    this.payoutsLiveEnabled = process.env.PAYOUTS_LIVE_ENABLED === 'true';
    this.marketplaceTransfersEnabled =
      process.env.MARKETPLACE_TRANSFERS_ENABLED === 'true';

    this.logger.log(
      `Financial Live-Safety Gates Initialized: [Payments: ${this.paymentsLiveEnabled ? 'LIVE' : 'DISABLED/SANDBOX'} | Refunds: ${this.refundsLiveEnabled ? 'LIVE' : 'DISABLED/SANDBOX'} | Payouts: ${this.payoutsLiveEnabled ? 'LIVE' : 'DISABLED/SANDBOX'} | Transfers: ${this.marketplaceTransfersEnabled ? 'LIVE' : 'DISABLED/SANDBOX'}]`,
    );
  }

  isLivePaymentsEnabled(): boolean {
    return this.paymentsLiveEnabled;
  }

  isLiveRefundsEnabled(): boolean {
    return this.refundsLiveEnabled;
  }

  isLivePayoutsEnabled(): boolean {
    return this.payoutsLiveEnabled;
  }

  isMarketplaceTransfersEnabled(): boolean {
    return this.marketplaceTransfersEnabled;
  }

  assertLivePaymentsAllowed(): void {
    if (!this.paymentsLiveEnabled) {
      throw new ForbiddenException({
        code: 'LIVE_PAYMENTS_DISABLED',
        message:
          'Live payment processing is disabled by safety gate (PAYMENTS_LIVE_ENABLED=false). Use Test Mode sandbox.',
      });
    }
  }

  assertLiveRefundsAllowed(): void {
    if (!this.refundsLiveEnabled) {
      throw new ForbiddenException({
        code: 'LIVE_REFUNDS_DISABLED',
        message:
          'Live gateway refund dispatch is disabled by safety gate (REFUNDS_LIVE_ENABLED=false). Internal accounting balance updated in sandbox mode.',
      });
    }
  }

  assertLivePayoutsAllowed(): void {
    if (!this.payoutsLiveEnabled) {
      throw new ForbiddenException({
        code: 'LIVE_PAYOUTS_DISABLED',
        message:
          'Live bank payouts/transfers are disabled by safety gate (PAYOUTS_LIVE_ENABLED=false). Batches must remain in simulated sandbox.',
      });
    }
  }

  assertMarketplaceTransfersAllowed(): void {
    if (!this.marketplaceTransfersEnabled) {
      throw new ForbiddenException({
        code: 'MARKETPLACE_TRANSFERS_DISABLED',
        message:
          'Marketplace split transfers are disabled by safety gate (MARKETPLACE_TRANSFERS_ENABLED=false).',
      });
    }
  }

  getSafetyStatus(): FinancialSafetyStatus {
    return {
      paymentsLiveEnabled: this.paymentsLiveEnabled,
      refundsLiveEnabled: this.refundsLiveEnabled,
      payoutsLiveEnabled: this.payoutsLiveEnabled,
      marketplaceTransfersEnabled: this.marketplaceTransfersEnabled,
      environment: this.environment,
    };
  }
}
