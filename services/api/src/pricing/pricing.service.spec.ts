import { PricingService } from './pricing.service';

describe('PricingService', () => {
  let pricingService: PricingService;

  beforeEach(() => {
    pricingService = new PricingService();
  });

  describe('calculateQuotePricing', () => {
    it('calculates correct item subtotal, packaging, platform fee, distance delivery, and GST taxes in integer paise', () => {
      const result = pricingService.calculateQuotePricing({
        items: [
          {
            menuItemId: 'dish-1',
            name: 'Masala Dosa',
            basePricePaise: 8000, // ₹80
            quantity: 2,
            selectedOptionDeltasPaise: [1000], // ₹10 extra chutney delta
          },
          {
            menuItemId: 'dish-2',
            name: 'Filter Coffee',
            basePricePaise: 3000, // ₹30
            quantity: 1,
            selectedOptionDeltasPaise: [],
          },
        ],
        distanceKm: 2.0, // 2 km distance
        discountPaise: 0,
      });

      // Item 1: (8000 + 1000) * 2 = 18000 paise
      // Item 2: 3000 * 1 = 3000 paise
      // Subtotal = 21000 paise (₹210)
      expect(result.foodSubtotalPaise).toBe(21000);

      // Packaging fee: 1000 paise (₹10)
      expect(result.packagingPaise).toBe(1000);

      // Platform fee: 300 paise (₹3)
      expect(result.platformFeePaise).toBe(300);

      // Delivery fee for 2.0 km:
      // Base: 1500 (for first 1.5 km) + Math.ceil(0.5) * 1000 = 1500 + 1000 = 2500 paise (₹25)
      expect(result.deliveryFeePaise).toBe(2500);

      // Taxes:
      // Food GST (5% on 21000 + 1000 packaging = 22000 * 0.05 = 1100 paise)
      // Platform Service GST (18% on 300 = 54 paise)
      // Total tax = 1154 paise
      expect(result.taxTotalPaise).toBe(1154);
      expect(result.taxLines).toHaveLength(2);
      expect(result.taxLines[0].amountPaise).toBe(1100);
      expect(result.taxLines[1].amountPaise).toBe(54);

      // Total payable: 21000 + 1000 + 2500 + 300 - 0 + 1154 = 25954 paise (₹259.54)
      expect(result.payablePaise).toBe(25954);
      expect(result.currency).toBe('INR');
    });

    it('caps promotional discount so it never creates a negative food total', () => {
      const result = pricingService.calculateQuotePricing({
        items: [
          {
            menuItemId: 'dish-1',
            name: 'Tea',
            basePricePaise: 1500, // ₹15
            quantity: 1,
            selectedOptionDeltasPaise: [],
          },
        ],
        distanceKm: 1.0,
        discountPaise: 5000, // ₹50 coupon on ₹15 tea
      });

      // Discount capped at food subtotal 1500
      expect(result.discountPaise).toBe(1500);
      expect(result.payablePaise).toBeGreaterThan(0);
    });

    it('applies flat delivery fee fallback when distance is unavailable (null)', () => {
      const result = pricingService.calculateQuotePricing({
        items: [
          {
            menuItemId: 'dish-1',
            name: 'Vada Pav',
            basePricePaise: 4000,
            quantity: 1,
            selectedOptionDeltasPaise: [],
          },
        ],
        distanceKm: null,
      });

      // Fallback pilot delivery fee: 2500 paise (₹25)
      expect(result.deliveryFeePaise).toBe(2500);
    });
  });
});
