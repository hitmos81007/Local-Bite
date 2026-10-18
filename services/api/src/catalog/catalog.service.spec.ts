import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { AuthenticatedUser, RoleType, UserStatus, VegKind } from '@localbite/shared-types';

describe('CatalogService', () => {
  let service: CatalogService;
  let mockPrisma: any;
  let mockAudit: any;

  const VENDOR_ID = '11111111-1111-4111-8111-111111111111';
  const OUTLET_ID = '22222222-2222-4222-8222-222222222222';
  const CATEGORY_ID = '33333333-3333-4333-8333-333333333333';
  const ITEM_ID = '44444444-4444-4444-8444-444444444444';
  const GROUP_ID = '55555555-5555-4555-8555-555555555555';
  const OPTION_ID = '66666666-6666-4666-8666-666666666666';

  const mockUser: AuthenticatedUser = {
    id: 'user-owner-1',
    authProviderUid: 'firebase-uid-1',
    phoneE164: '+919876543210',
    email: 'owner@streetfood.in',
    displayName: 'Chef Ramesh',
    status: UserStatus.ACTIVE,
    locale: 'en-IN',
    roles: [
      {
        id: 'grant-1',
        role: RoleType.VENDOR_OWNER,
        resourceType: 'vendor',
        resourceId: VENDOR_ID,
        active: true,
      },
    ],
    vendorMemberships: [
      {
        id: 'member-1',
        vendorId: VENDOR_ID,
        vendorName: 'Ramesh Chaat Corner',
        role: 'owner',
        active: true,
      },
    ],
  };

  const otherUser: AuthenticatedUser = {
    id: 'user-other-2',
    authProviderUid: 'firebase-uid-2',
    phoneE164: '+919876543211',
    email: 'other@vendor.in',
    displayName: 'Other Vendor',
    status: UserStatus.ACTIVE,
    locale: 'en-IN',
    roles: [],
    vendorMemberships: [],
  };

  beforeEach(() => {
    mockPrisma = {
      outlet: {
        findUnique: jest.fn().mockImplementation(({ where }) => {
          if (where.id === OUTLET_ID) {
            return Promise.resolve({ id: OUTLET_ID, vendorId: VENDOR_ID, name: 'Main Stall' });
          }
          return Promise.resolve(null);
        }),
      },
      menuCategory: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      menuItem: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      menuOptionGroup: {
        create: jest.fn(),
        findUnique: jest.fn(),
        delete: jest.fn(),
      },
      menuOption: {
        create: jest.fn(),
        findUnique: jest.fn(),
        delete: jest.fn(),
      },
    };

    mockAudit = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    service = new CatalogService(mockPrisma, mockAudit);
  });

  describe('Menu Categories', () => {
    it('creates category scoped to authorized outlet', async () => {
      mockPrisma.menuCategory.create.mockResolvedValue({
        id: CATEGORY_ID,
        outletId: OUTLET_ID,
        name: 'Street Chaat',
        description: 'Crispy fried street snacks',
        sortOrder: 1,
        isActive: true,
      });

      const result = await service.createCategory(mockUser, {
        outlet_id: OUTLET_ID,
        name: 'Street Chaat',
        description: 'Crispy fried street snacks',
        sort_order: 1,
        isActive: true,
      });

      expect(result.id).toBe(CATEGORY_ID);
      expect(result.name).toBe('Street Chaat');
      expect(mockAudit.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'MENU_CATEGORY_CREATED' }),
      );
    });

    it('rejects category creation by unauthorized user', async () => {
      await expect(
        service.createCategory(otherUser, {
          outlet_id: OUTLET_ID,
          name: 'Hacked Category',
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Menu Items with Integer Paise Pricing', () => {
    it('creates menu item with integer paise base price', async () => {
      mockPrisma.menuCategory.findFirst.mockResolvedValue({
        id: CATEGORY_ID,
        outletId: OUTLET_ID,
      });

      mockPrisma.menuItem.create.mockResolvedValue({
        id: ITEM_ID,
        outletId: OUTLET_ID,
        categoryId: CATEGORY_ID,
        name: 'Sev Puri (6 pcs)',
        basePricePaise: BigInt(7000), // ₹70
        vegKind: 'VEG',
        available: true,
        isArchived: false,
      });

      const result = await service.createItem(mockUser, {
        outlet_id: OUTLET_ID,
        category_id: CATEGORY_ID,
        name: 'Sev Puri (6 pcs)',
        base_price_paise: 7000,
        veg_kind: VegKind.VEG,
      });

      expect(result.id).toBe(ITEM_ID);
      expect(result.basePricePaise).toBe(7000);
      expect(mockPrisma.menuItem.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          basePricePaise: BigInt(7000),
          outletId: OUTLET_ID,
        }),
      });
    });

    it('rejects cross-outlet category assignment', async () => {
      // Category belongs to another outlet
      mockPrisma.menuCategory.findFirst.mockResolvedValue(null);

      await expect(
        service.createItem(mockUser, {
          outlet_id: OUTLET_ID,
          category_id: '99999999-9999-4999-8999-999999999999',
          name: 'Dahi Puri',
          base_price_paise: 8000,
          veg_kind: VegKind.VEG,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('toggles sold-out availability status', async () => {
      mockPrisma.menuItem.findUnique.mockResolvedValue({
        id: ITEM_ID,
        outletId: OUTLET_ID,
        available: true,
      });

      mockPrisma.menuItem.update.mockResolvedValue({
        id: ITEM_ID,
        available: false,
        basePricePaise: BigInt(7000),
      });

      const result = await service.updateItemAvailability(mockUser, ITEM_ID, false);
      expect(result.available).toBe(false);
      expect(mockAudit.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'MENU_ITEM_MARKED_SOLD_OUT' }),
      );
    });

    it('safely archives item preserving referential integrity', async () => {
      mockPrisma.menuItem.findUnique.mockResolvedValue({
        id: ITEM_ID,
        outletId: OUTLET_ID,
      });

      mockPrisma.menuItem.update.mockResolvedValue({
        id: ITEM_ID,
        isArchived: true,
        available: false,
        basePricePaise: BigInt(7000),
      });

      const result = await service.archiveItem(mockUser, ITEM_ID);
      expect(result.isArchived).toBe(true);
      expect(result.available).toBe(false);
      expect(mockAudit.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'MENU_ITEM_ARCHIVED' }),
      );
    });
  });

  describe('Variants and Add-on Customizations', () => {
    it('creates option group for menu item', async () => {
      mockPrisma.menuItem.findUnique.mockResolvedValue({
        id: ITEM_ID,
        outletId: OUTLET_ID,
      });

      mockPrisma.menuOptionGroup.create.mockResolvedValue({
        id: GROUP_ID,
        menuItemId: ITEM_ID,
        name: 'Extra Chutney',
        minSelect: 0,
        maxSelect: 2,
        sortOrder: 0,
        required: false,
      });

      const result = await service.createOptionGroup(mockUser, {
        menu_item_id: ITEM_ID,
        name: 'Extra Chutney',
        min_select: 0,
        max_select: 2,
      });

      expect(result.id).toBe(GROUP_ID);
      expect(result.maxSelect).toBe(2);
    });

    it('creates option with integer paise delta price', async () => {
      mockPrisma.menuOptionGroup.findUnique.mockResolvedValue({
        id: GROUP_ID,
        menuItem: { outletId: OUTLET_ID },
      });

      mockPrisma.menuOption.create.mockResolvedValue({
        id: OPTION_ID,
        groupId: GROUP_ID,
        name: 'Sweet Chutney',
        deltaPricePaise: BigInt(1000), // ₹10
        available: true,
      });

      const result = await service.createOption(mockUser, {
        group_id: GROUP_ID,
        name: 'Sweet Chutney',
        delta_price_paise: 1000,
      });

      expect(result.id).toBe(OPTION_ID);
      expect(result.deltaPricePaise).toBe(1000);
    });
  });
});
