import { Test, TestingModule } from '@nestjs/testing';
import { SettlementsService } from './settlements.service';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../auth/audit.service';
import { RoleType } from '@localbite/shared-types';

describe('SettlementsService', () => {
  let service: SettlementsService;
  let prisma: any;
  let audit: any;

  const mockVendorUser = {
    id: 'user-vendor-1',
    displayName: 'Stall Owner',
    roles: [
      {
        id: 'r1',
        role: RoleType.VENDOR_OWNER,
        resourceType: 'vendor',
        resourceId: 'vendor-1',
        active: true,
      },
    ],
    vendorMemberships: [{ id: 'm1', vendorId: 'vendor-1', role: 'owner' as any, active: true }],
  };

  const mockOtherVendorUser = {
    id: 'user-vendor-2',
    displayName: 'Other Stall Owner',
    roles: [
      {
        id: 'r2',
        role: RoleType.VENDOR_OWNER,
        resourceType: 'vendor',
        resourceId: 'vendor-2',
        active: true,
      },
    ],
    vendorMemberships: [{ id: 'm2', vendorId: 'vendor-2', role: 'owner' as any, active: true }],
  };

  const mockDeliveredOrder = {
    id: 'order-1',
    publicOrderNo: 'LB-261018-001',
    foodSubtotalPaise: 100000n, // 1,000 INR
    packagingPaise: 5000n, // 50 INR
    commissionBps: 1000, // 10% introductory commission plan
    discountPaise: 0n,
    status: 'DELIVERED',
    placedAt: new Date('2026-10-18T10:00:00Z'),
    deliveredAt: new Date('2026-10-18T10:30:00Z'),
    refunds: [],
  };

  beforeEach(async () => {
    prisma = {
      vendor: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'vendor-1',
          displayName: 'Shivaji Nagar Dosa Camp',
          commissionPlan: { commissionBps: 1000 },
          agreements: [],
        }),
      },
      order: {
        findMany: jest.fn().mockResolvedValue([mockDeliveredOrder]),
      },
      commissionPlan: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'plan-1', name: 'Introductory Stall Plan', commissionBps: 1000 },
          { id: 'plan-2', name: 'Standard Food Truck Plan', commissionBps: 1500 },
        ]),
        create: jest.fn().mockImplementation((args) =>
          Promise.resolve({
            id: 'plan-new',
            ...args.data,
          }),
        ),
      },
    };

    audit = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettlementsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();

    service = module.get<SettlementsService>(SettlementsService);
  });

  it('calculates order settlement statement with introductory 10% commission, GST and TCS', async () => {
    const statement = await service.getVendorSettlementStatement(
      'vendor-1',
      new Date('2026-10-18T00:00:00Z'),
      new Date('2026-10-18T23:59:59Z'),
      mockVendorUser as any,
    );

    expect(statement.vendorId).toBe('vendor-1');
    expect(statement.orderCount).toBe(1);
    expect(statement.totalGrossFoodPaise).toBe(100000); // 1,000 INR
    expect(statement.totalPackagingPaise).toBe(5000); // 50 INR

    // 10% Commission on 1,000 INR food subtotal = 100 INR = 10,000 paise
    expect(statement.totalCommissionPaise).toBe(10000);

    // 18% GST on Commission (100 INR * 0.18) = 18 INR = 1,800 paise
    expect(statement.totalGstOnCommissionPaise).toBe(1800);

    // 1% TCS on Food Subtotal under CGST Section 52 = 10 INR = 1,000 paise
    expect(statement.totalTcsPaise).toBe(1000);

    // Net Payable = 1000 (food) + 50 (pkg) - 100 (comm) - 18 (gst) - 10 (tcs) = 922 INR = 92,200 paise
    expect(statement.totalNetPayablePaise).toBe(92200);
    expect(statement.formattedNetPayable).toBe('₹922');
  });

  it('prevents cross-vendor settlement data access', async () => {
    await expect(
      service.getVendorSettlementStatement(
        'vendor-1',
        new Date('2026-10-18T00:00:00Z'),
        new Date('2026-10-18T23:59:59Z'),
        mockOtherVendorUser as any,
      ),
    ).rejects.toThrow();
  });

  it('sanitizes CSV cells to prevent Formula Injection (CWE-1236)', () => {
    // Dangerous formula prefixes
    expect(service.sanitizeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(service.sanitizeCsvCell('+cmd|')).toBe(`"'+cmd|"`);
    expect(service.sanitizeCsvCell('-50.00')).toBe(`"'-50.00"`);
    expect(service.sanitizeCsvCell('@SUM(A1:A10)')).toBe(`"'@SUM(A1:A10)"`);

    // Standard benign values
    expect(service.sanitizeCsvCell('LB-261018-001')).toBe('"LB-261018-001"');
    expect(service.sanitizeCsvCell(92200)).toBe('"92200"');
  });
});
