import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { CheckoutService } from './checkout.service';

describe('CheckoutService', () => {
  let service: CheckoutService;
  let mockPrisma: any;
  let mockPricingService: any;
  let mockPromotionsService: any;
  let mockRazorpayAdapter: any;

  beforeEach(() => {
    mockPrisma = {
      address: {
        findFirst: jest.fn(),
      },
      cart: {
        findFirst: jest.fn(),
      },
      checkoutQuote: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      paymentAttempt: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      order: {
        create: jest.fn(),
      },
      orderStatusEvent: {
        create: jest.fn(),
      },
      runInTransaction: jest.fn(async (cb) => cb(mockPrisma)),
    };

    mockPricingService = {
      calculateQuotePricing: jest.fn().mockReturnValue({
        foodSubtotalPaise: 10000,
        packagingPaise: 1000,
        deliveryFeePaise: 2000,
        platformFeePaise: 300,
        discountPaise: 0,
        taxTotalPaise: 554,
        payablePaise: 13854,
        taxLines: [],
      }),
    };

    mockPromotionsService = {
      validatePromotion: jest.fn().mockResolvedValue({
        code: 'LOCAL10',
        isValid: true,
        discountPaise: 1000,
        formattedDiscount: '₹10',
        message: 'Offer applied',
      }),
    };

    mockRazorpayAdapter = {
      getKeyId: jest.fn().mockReturnValue('rzp_test_mock_key'),
      createOrder: jest.fn().mockResolvedValue({
        id: 'order_rzp_mock_123',
        amount: 13854,
        currency: 'INR',
        receipt: 'LB-Q-123',
        status: 'created',
      }),
    };

    service = new CheckoutService(
      mockPrisma,
      mockPricingService,
      mockPromotionsService,
      mockRazorpayAdapter,
    );
  });

  describe('createQuote', () => {
    it('throws NotFoundException when delivery address is not found or does not belong to user', async () => {
      mockPrisma.address.findFirst.mockResolvedValue(null);

      await expect(
        service.createQuote('user-1', { addressId: 'invalid-addr' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when cart is empty', async () => {
      mockPrisma.address.findFirst.mockResolvedValue({
        id: 'addr-1',
        userId: 'user-1',
        latitude: 12.9716,
        longitude: 77.5946,
      });

      mockPrisma.cart.findFirst.mockResolvedValue(null);

      await expect(
        service.createQuote('user-1', { addressId: 'addr-1' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws ConflictException when outlet is paused or not approved', async () => {
      mockPrisma.address.findFirst.mockResolvedValue({
        id: 'addr-1',
        userId: 'user-1',
        latitude: 12.9716,
        longitude: 77.5946,
      });

      mockPrisma.cart.findFirst.mockResolvedValue({
        id: 'cart-1',
        outletId: 'outlet-1',
        outlet: {
          id: 'outlet-1',
          name: 'Brahmins Coffee Bar',
          isPaused: true, // PAUSED
          isActive: true,
          verificationState: 'VERIFIED',
          vendor: { status: 'APPROVED' },
          latitude: 12.9716,
          longitude: 77.5946,
        },
        items: [{ id: 'item-1' }],
      });

      await expect(
        service.createQuote('user-1', { addressId: 'addr-1' }),
      ).rejects.toThrow(ConflictException);
    });

    it('throws BadRequestException when delivery address is outside outlet service radius', async () => {
      mockPrisma.address.findFirst.mockResolvedValue({
        id: 'addr-1',
        userId: 'user-1',
        latitude: 13.5, // Far away (~60 km)
        longitude: 77.5,
      });

      mockPrisma.cart.findFirst.mockResolvedValue({
        id: 'cart-1',
        outletId: 'outlet-1',
        outlet: {
          id: 'outlet-1',
          name: 'Brahmins Coffee Bar',
          isPaused: false,
          isActive: true,
          verificationState: 'VERIFIED',
          vendor: { status: 'APPROVED' },
          latitude: 12.9716,
          longitude: 77.5946,
          serviceRadiusKmCap: 5.0,
        },
        items: [{ id: 'item-1' }],
      });

      await expect(
        service.createQuote('user-1', { addressId: 'addr-1' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('generates and persists a valid CheckoutQuote with 15-minute expiration', async () => {
      const mockAddr = {
        id: 'addr-1',
        userId: 'user-1',
        recipientName: 'Mohit',
        line1: '12th Main Road',
        city: 'Bengaluru',
        latitude: 12.972,
        longitude: 77.595,
        isDefault: true,
        createdAt: new Date(),
      };

      mockPrisma.address.findFirst.mockResolvedValue(mockAddr);

      mockPrisma.cart.findFirst.mockResolvedValue({
        id: 'cart-1',
        outletId: 'outlet-1',
        outlet: {
          id: 'outlet-1',
          name: 'Brahmins Coffee Bar',
          isPaused: false,
          isActive: true,
          verificationState: 'VERIFIED',
          vendor: { displayName: 'Brahmins', status: 'APPROVED' },
          latitude: 12.9716,
          longitude: 77.5946,
          serviceRadiusKmCap: 5.0,
          pickupAddress: 'Shankarapura, Bengaluru',
        },
        items: [
          {
            id: 'cart-item-1',
            menuItemId: 'dish-1',
            quantity: 2,
            selectedOptionsJson: [],
            menuItem: {
              id: 'dish-1',
              name: 'Idli Vada Combo',
              basePricePaise: BigInt(5000),
              available: true,
              isArchived: false,
              vegKind: 'VEG',
              optionGroups: [],
            },
          },
        ],
      });

      const mockCreatedQuote = {
        id: 'quote-uuid-1',
        userId: 'user-1',
        outletId: 'outlet-1',
        addressId: 'addr-1',
        cartId: 'cart-1',
        contentHash: 'hash123',
        snapshot: {},
        foodSubtotalPaise: BigInt(10000),
        packagingPaise: BigInt(1000),
        deliveryFeePaise: BigInt(2000),
        platformFeePaise: BigInt(300),
        discountPaise: BigInt(0),
        taxTotalPaise: BigInt(554),
        payablePaise: BigInt(13854),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        status: 'ACTIVE',
        createdAt: new Date(),
        outlet: { name: 'Brahmins Coffee Bar', vendor: { displayName: 'Brahmins' } },
      };

      mockPrisma.checkoutQuote.create.mockResolvedValue(mockCreatedQuote);

      const quote = await service.createQuote('user-1', { addressId: 'addr-1' });

      expect(quote).toBeDefined();
      expect(quote.id).toBe('quote-uuid-1');
      expect(quote.payablePaise).toBe(13854);
      expect(quote.status).toBe('ACTIVE');
      expect(mockPrisma.checkoutQuote.create).toHaveBeenCalled();
    });
  });

  describe('initiateCheckout', () => {
    it('throws BadRequestException if quote has expired', async () => {
      mockPrisma.checkoutQuote.findFirst.mockResolvedValue({
        id: 'quote-1',
        userId: 'user-1',
        expiresAt: new Date(Date.now() - 60000), // Expired 1 minute ago
        status: 'EXPIRED',
      });

      await expect(
        service.initiateCheckout('user-1', { quoteId: 'quote-1' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('reuses existing pending PaymentAttempt idempotently if user retries or taps Pay repeatedly', async () => {
      mockPrisma.checkoutQuote.findFirst.mockResolvedValue({
        id: 'quote-1',
        userId: 'user-1',
        payablePaise: BigInt(13854),
        expiresAt: new Date(Date.now() + 600000),
        status: 'ACTIVE',
        user: { displayName: 'Mohit', phoneE164: '+919876543210' },
      });

      // Existing pending payment attempt
      mockPrisma.paymentAttempt.findFirst.mockResolvedValue({
        id: 'attempt-existing-1',
        provider: 'RAZORPAY',
        providerOrderId: 'order_rzp_existing_123',
        amountPaise: BigInt(13854),
        currency: 'INR',
        status: 'CREATED',
        order: {
          id: 'order-1',
          publicOrderNo: 'LB-TEST-1',
        },
      });

      const response = await service.initiateCheckout('user-1', { quoteId: 'quote-1' });

      expect(response.paymentAttemptId).toBe('attempt-existing-1');
      expect(response.providerOrderId).toBe('order_rzp_existing_123');
      expect(mockRazorpayAdapter.createOrder).not.toHaveBeenCalled(); // No second charge order initiated
    });
  });
});
