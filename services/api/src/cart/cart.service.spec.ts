import { BadRequestException, ConflictException } from '@nestjs/common';
import { CartService } from './cart.service';

describe('CartService', () => {
  let service: CartService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      outlet: {
        findFirst: jest.fn(),
      },
      menuItem: {
        findFirst: jest.fn(),
      },
      cart: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      cartItem: {
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      $transaction: jest.fn(async (cb) => cb(mockPrisma)),
    };

    service = new CartService(mockPrisma);
  });

  describe('Single-Outlet Cart Rule', () => {
    it('throws 409 Conflict when attempting to add item from a different outlet than existing cart items', async () => {
      // 1. Mock target outlet B
      mockPrisma.outlet.findFirst.mockResolvedValue({
        id: 'outlet-b',
        name: 'Annapurna Tiffin Stall',
        isActive: true,
        verificationState: 'VERIFIED',
        vendor: { status: 'APPROVED', onboardingStatus: 'APPROVED' },
      });

      // 2. Mock menu item at outlet B
      mockPrisma.menuItem.findFirst.mockResolvedValue({
        id: 'item-b',
        outletId: 'outlet-b',
        name: 'Thatte Idli',
        basePricePaise: BigInt(5000), // ₹50
        vegKind: 'VEG',
        available: true,
        isArchived: false,
        maxQtyPerOrder: 5,
        itemVersion: 1,
        optionGroups: [],
      });

      // 3. Mock existing active cart containing items from outlet A
      mockPrisma.cart.findFirst.mockResolvedValue({
        id: 'cart-1',
        outletId: 'outlet-a',
        status: 'ACTIVE',
        outlet: { id: 'outlet-a', name: 'Anand Chaat Corner' },
        items: [
          {
            id: 'cart-item-1',
            menuItemId: 'item-a',
            quantity: 2,
            selectedOptionsJson: [],
            menuItem: {
              name: 'Pani Puri',
              basePricePaise: BigInt(6000),
              vegKind: 'VEG',
              available: true,
              isArchived: false,
              itemVersion: 1,
            },
          },
        ],
      });

      await expect(
        service.addItem(
          {
            outlet_id: 'outlet-b',
            menu_item_id: 'item-b',
            quantity: 1,
            selected_option_ids: [],
          },
          'user-1',
        ),
      ).rejects.toThrow(ConflictException);

      try {
        await service.addItem(
          {
            outlet_id: 'outlet-b',
            menu_item_id: 'item-b',
            quantity: 1,
            selected_option_ids: [],
          },
          'user-1',
        );
      } catch (err: any) {
        expect(err.getResponse().code).toBe('DIFFERENT_OUTLET_CONFLICT');
        expect(err.getResponse().details.currentOutletId).toBe('outlet-a');
        expect(err.getResponse().details.newOutletId).toBe('outlet-b');
      }
    });
  });

  describe('Item Customization Validation', () => {
    it('enforces required option group selection', async () => {
      mockPrisma.outlet.findFirst.mockResolvedValue({
        id: 'outlet-a',
        name: 'Anand Chaat',
        isActive: true,
        verificationState: 'VERIFIED',
        vendor: { status: 'APPROVED', onboardingStatus: 'APPROVED' },
      });

      mockPrisma.menuItem.findFirst.mockResolvedValue({
        id: 'item-dahi-puri',
        outletId: 'outlet-a',
        name: 'Dahi Puri',
        basePricePaise: BigInt(9000),
        vegKind: 'VEG',
        available: true,
        isArchived: false,
        maxQtyPerOrder: 5,
        itemVersion: 1,
        optionGroups: [
          {
            id: 'grp-spice',
            name: 'Spice Level',
            required: true,
            minSelect: 1,
            maxSelect: 1,
            options: [
              { id: 'opt-med', name: 'Medium', deltaPricePaise: BigInt(0), available: true },
              { id: 'opt-high', name: 'Spicy', deltaPricePaise: BigInt(0), available: true },
            ],
          },
        ],
      });

      // Attempting to add with NO options selected should fail required check
      await expect(
        service.addItem(
          {
            outlet_id: 'outlet-a',
            menu_item_id: 'item-dahi-puri',
            quantity: 1,
            selected_option_ids: [],
          },
          'user-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects sold-out items', async () => {
      mockPrisma.outlet.findFirst.mockResolvedValue({
        id: 'outlet-a',
        name: 'Anand Chaat',
        isActive: true,
        verificationState: 'VERIFIED',
        vendor: { status: 'APPROVED', onboardingStatus: 'APPROVED' },
      });

      mockPrisma.menuItem.findFirst.mockResolvedValue({
        id: 'item-sold-out',
        outletId: 'outlet-a',
        name: 'Special Kulfi',
        basePricePaise: BigInt(8000),
        vegKind: 'VEG',
        available: false, // SOLD OUT!
        isArchived: false,
        maxQtyPerOrder: 5,
        itemVersion: 1,
        optionGroups: [],
      });

      await expect(
        service.addItem(
          {
            outlet_id: 'outlet-a',
            menu_item_id: 'item-sold-out',
            quantity: 1,
            selected_option_ids: [],
          },
          'user-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Integer Paise Price Calculation', () => {
    it('calculates food subtotal in integer paise accurately with option deltas', async () => {
      mockPrisma.outlet.findFirst.mockResolvedValue({
        id: 'outlet-a',
        name: 'Anand Chaat',
        isActive: true,
        verificationState: 'VERIFIED',
        vendor: { status: 'APPROVED', onboardingStatus: 'APPROVED' },
      });

      mockPrisma.menuItem.findFirst.mockResolvedValue({
        id: 'item-paneer',
        outletId: 'outlet-a',
        name: 'Paneer Roll',
        basePricePaise: BigInt(12000), // ₹120
        vegKind: 'VEG',
        available: true,
        isArchived: false,
        maxQtyPerOrder: 5,
        itemVersion: 1,
        optionGroups: [
          {
            id: 'grp-add-ons',
            name: 'Add-ons',
            required: false,
            minSelect: 0,
            maxSelect: 2,
            options: [
              {
                id: 'opt-cheese',
                name: 'Extra Cheese',
                deltaPricePaise: BigInt(3000),
                available: true,
              }, // +₹30
            ],
          },
        ],
      });

      // Mock active cart with item added
      const freshCart = {
        id: 'cart-1',
        outletId: 'outlet-a',
        status: 'ACTIVE',
        outlet: {
          id: 'outlet-a',
          name: 'Anand Chaat',
          pickupAddress: 'Koramangala, Bengaluru',
          prepMinutes: 10,
          isPaused: false,
          vendor: { displayName: 'Anand Chaat', logoObjectKey: null },
        },
        items: [
          {
            id: 'cart-item-1',
            cartId: 'cart-1',
            menuItemId: 'item-paneer',
            quantity: 2,
            selectedOptionsJson: [
              {
                optionId: 'opt-cheese',
                groupId: 'grp-add-ons',
                groupName: 'Add-ons',
                optionName: 'Extra Cheese',
                deltaPricePaise: 3000,
              },
            ],
            note: 'Less spicy',
            observedMenuVersion: 1,
            menuItem: {
              name: 'Paneer Roll',
              description: 'Fresh rolls',
              basePricePaise: BigInt(12000),
              vegKind: 'VEG',
              available: true,
              isArchived: false,
              imageObjectKey: null,
              itemVersion: 1,
            },
          },
        ],
      };

      mockPrisma.cart.findFirst.mockResolvedValue(null); // No existing cart
      mockPrisma.cart.create.mockResolvedValue(freshCart);
      mockPrisma.cart.findUniqueOrThrow.mockResolvedValue(freshCart);

      const result = await service.addItem(
        {
          outlet_id: 'outlet-a',
          menu_item_id: 'item-paneer',
          quantity: 2,
          selected_option_ids: ['opt-cheese'],
        },
        'user-1',
      );

      // (12000 base + 3000 cheese) = 15000 unit * 2 qty = 30000 paise (₹300)
      expect(result.foodSubtotalPaise).toBe(30000);
      expect(result.formattedFoodSubtotal).toMatch(/₹\s?300/);
      expect(result.items[0].unitPricePaise).toBe(15000);
      expect(result.items[0].lineTotalPaise).toBe(30000);
    });
  });

  describe('Cart Item Quantity and Removal', () => {
    it('removes item when quantity is updated to 0', async () => {
      mockPrisma.cart.findFirst.mockResolvedValue({
        id: 'cart-1',
        outletId: 'outlet-a',
        status: 'ACTIVE',
        outlet: {
          name: 'Anand Chaat',
          pickupAddress: 'Koramangala',
          prepMinutes: 10,
          isPaused: false,
          vendor: { displayName: 'Anand Chaat' },
        },
        items: [
          {
            id: 'cart-item-1',
            menuItemId: 'item-1',
            quantity: 1,
            selectedOptionsJson: [],
            menuItem: { maxQtyPerOrder: 5 },
          },
        ],
      });

      mockPrisma.cart.findUniqueOrThrow.mockResolvedValue({
        id: 'cart-1',
        outletId: 'outlet-a',
        status: 'ACTIVE',
        outlet: {
          name: 'Anand Chaat',
          pickupAddress: 'Koramangala',
          prepMinutes: 10,
          isPaused: false,
          vendor: { displayName: 'Anand Chaat' },
        },
        items: [],
      });

      const updated = await service.updateItem('cart-item-1', { quantity: 0 }, 'user-1');

      expect(mockPrisma.cartItem.delete).toHaveBeenCalledWith({
        where: { id: 'cart-item-1' },
      });
      expect(updated.items.length).toBe(0);
      expect(updated.foodSubtotalPaise).toBe(0);
    });
  });
});
