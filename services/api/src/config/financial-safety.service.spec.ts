import { FinancialSafetyService } from './financial-safety.service';
import { ForbiddenException } from '@nestjs/common';

describe('FinancialSafetyService', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('defaults all financial live gates to false when unset', () => {
    delete process.env.PAYMENTS_LIVE_ENABLED;
    delete process.env.REFUNDS_LIVE_ENABLED;
    delete process.env.PAYOUTS_LIVE_ENABLED;
    delete process.env.MARKETPLACE_TRANSFERS_ENABLED;

    const service = new FinancialSafetyService();
    const status = service.getSafetyStatus();

    expect(status.paymentsLiveEnabled).toBe(false);
    expect(status.refundsLiveEnabled).toBe(false);
    expect(status.payoutsLiveEnabled).toBe(false);
    expect(status.marketplaceTransfersEnabled).toBe(false);
  });

  it('enforces independence between safety flags', () => {
    process.env.PAYMENTS_LIVE_ENABLED = 'true';
    process.env.REFUNDS_LIVE_ENABLED = 'false';
    delete process.env.PAYOUTS_LIVE_ENABLED;

    const service = new FinancialSafetyService();

    expect(service.isLivePaymentsEnabled()).toBe(true);
    expect(service.isLiveRefundsEnabled()).toBe(false);
    expect(service.isLivePayoutsEnabled()).toBe(false);

    expect(() => service.assertLivePaymentsAllowed()).not.toThrow();
    expect(() => service.assertLiveRefundsAllowed()).toThrow(ForbiddenException);
    expect(() => service.assertLivePayoutsAllowed()).toThrow(ForbiddenException);
  });

  it('throws ForbiddenException when live payouts are asserted while disabled', () => {
    process.env.PAYOUTS_LIVE_ENABLED = 'false';

    const service = new FinancialSafetyService();

    expect(() => service.assertLivePayoutsAllowed()).toThrow(ForbiddenException);
  });

  it('allows live payouts only when explicitly set to string true', () => {
    process.env.PAYOUTS_LIVE_ENABLED = 'true';

    const service = new FinancialSafetyService();

    expect(service.isLivePayoutsEnabled()).toBe(true);
    expect(() => service.assertLivePayoutsAllowed()).not.toThrow();
  });
});
