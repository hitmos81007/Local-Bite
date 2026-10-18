import { Prisma } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

describe('Database Schema & Migration Validation', () => {
  const schemaPath = path.resolve(__dirname, '../../prisma/schema.prisma');
  const migrationPath = path.resolve(
    __dirname,
    '../../prisma/migrations/20261011000000_init_database_foundation/migration.sql',
  );

  it('verifies schema.prisma file exists and contains canonical models', () => {
    expect(fs.existsSync(schemaPath)).toBe(true);
    const content = fs.readFileSync(schemaPath, 'utf8');

    // Canonical Models
    const requiredModels = [
      'model User',
      'model Address',
      'model RoleGrant',
      'model Vendor',
      'model VendorMember',
      'model Outlet',
      'model MenuCategory',
      'model MenuItem',
      'model MenuOptionGroup',
      'model MenuOption',
      'model Cart',
      'model CartItem',
      'model CheckoutQuote',
      'model Order',
      'model OrderItem',
      'model OrderStatusEvent',
      'model Rider',
      'model DeliveryTask',
      'model DeliveryOffer',
      'model PaymentAttempt',
      'model PaymentProviderEvent',
      'model Refund',
      'model LedgerAccount',
      'model LedgerJournal',
      'model LedgerEntry',
      'model Payout',
      'model OutboxEvent',
      'model AuditLog',
    ];

    for (const model of requiredModels) {
      expect(content).toContain(model);
    }
  });

  it('verifies all monetary amounts are modeled as BigInt in Prisma schema', () => {
    const models = Prisma.dmmf.datamodel.models;
    const findField = (modelName: string, fieldName: string) => {
      const model = models.find((m) => m.name === modelName);
      return model?.fields.find((f) => f.name === fieldName);
    };

    expect(findField('MenuItem', 'basePricePaise')?.type).toBe('BigInt');
    expect(findField('CheckoutQuote', 'foodSubtotalPaise')?.type).toBe('BigInt');
    expect(findField('CheckoutQuote', 'payablePaise')?.type).toBe('BigInt');
    expect(findField('Order', 'foodSubtotalPaise')?.type).toBe('BigInt');
    expect(findField('Order', 'totalPaise')?.type).toBe('BigInt');
    expect(findField('OrderItem', 'unitPricePaise')?.type).toBe('BigInt');
    expect(findField('OrderItem', 'lineTotalPaise')?.type).toBe('BigInt');
    expect(findField('PaymentAttempt', 'amountPaise')?.type).toBe('BigInt');
    expect(findField('LedgerEntry', 'amountPaise')?.type).toBe('BigInt');
    expect(findField('DeliveryOffer', 'expectedPayPaise')?.type).toBe('BigInt');
  });

  it('verifies initial migration.sql exists and contains PostGIS and trigger protections', () => {
    expect(fs.existsSync(migrationPath)).toBe(true);
    const sql = fs.readFileSync(migrationPath, 'utf8');

    expect(sql).toContain('CREATE EXTENSION IF NOT EXISTS postgis;');
    expect(sql).toContain('CREATE EXTENSION IF NOT EXISTS pgcrypto;');
    expect(sql).toContain('ensure_balanced_posting()');
    expect(sql).toContain('guard_posted_ledger_entries()');
    expect(sql).toContain('user_active_cart_one');
    expect(sql).toContain('rider_active_task_one');
  });

  it('verifies Prisma DMMF includes all canonical domain models', () => {
    const models = Prisma.dmmf.datamodel.models.map((m) => m.name);
    expect(models).toContain('User');
    expect(models).toContain('Vendor');
    expect(models).toContain('Outlet');
    expect(models).toContain('MenuItem');
    expect(models).toContain('Order');
    expect(models).toContain('PaymentAttempt');
    expect(models).toContain('LedgerJournal');
    expect(models).toContain('LedgerEntry');
    expect(models).toContain('DeliveryTask');
  });
});
