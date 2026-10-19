import { Injectable, BadRequestException } from '@nestjs/common';
import { TaxLineDto } from '@localbite/shared-types';

export interface PricingItemInput {
  menuItemId: string;
  name: string;
  basePricePaise: number;
  quantity: number;
  selectedOptionDeltasPaise: number[];
  taxCategoryCode?: string;
}

export interface PricingCalculationInput {
  items: PricingItemInput[];
  distanceKm: number | null;
  packagingFeePaise?: number;
  platformFeePaise?: number;
  discountPaise?: number;
}

export interface PricingCalculationOutput {
  foodSubtotalPaise: number;
  itemAdjustmentsPaise: number;
  packagingPaise: number;
  deliveryFeePaise: number;
  platformFeePaise: number;
  discountPaise: number;
  taxTotalPaise: number;
  taxLines: TaxLineDto[];
  payablePaise: number;
  currency: 'INR';
}

@Injectable()
export class PricingService {
  // Configurable default fee constants in integer paise (1 INR = 100 paise)
  private readonly DEFAULT_PACKAGING_PAISE = 1000; // ₹10 packaging fee per order
  private readonly DEFAULT_PLATFORM_FEE_PAISE = 300; // ₹3 introductory platform fee
  private readonly BASE_DELIVERY_FEE_PAISE = 1500; // ₹15 base delivery fee (under 1.5 km)
  private readonly PER_KM_DELIVERY_FEE_PAISE = 1000; // ₹10 per additional km beyond 1.5 km
  private readonly PILOT_FLAT_DELIVERY_FEE_PAISE = 2500; // ₹25 fallback pilot delivery fee

  /**
   * Computes the distance-based delivery fee in integer paise.
   * Formula:
   *   d <= 1.5 km -> ₹15 (1500 paise)
   *   d > 1.5 km  -> ₹15 + Math.ceil(d - 1.5) * ₹10
   */
  calculateDeliveryFeePaise(distanceKm: number | null): number {
    if (distanceKm === null || distanceKm === undefined) {
      return this.PILOT_FLAT_DELIVERY_FEE_PAISE;
    }

    if (distanceKm <= 1.5) {
      return this.BASE_DELIVERY_FEE_PAISE;
    }

    const additionalKm = Math.ceil(distanceKm - 1.5);
    return this.BASE_DELIVERY_FEE_PAISE + additionalKm * this.PER_KM_DELIVERY_FEE_PAISE;
  }

  /**
   * Authoritative pricing calculation engine.
   * All money math is strictly integer paise arithmetic.
   */
  calculateQuotePricing(input: PricingCalculationInput): PricingCalculationOutput {
    if (!input.items || input.items.length === 0) {
      throw new BadRequestException('Cannot calculate pricing for an empty basket');
    }

    // A. Food subtotal & item option adjustments
    let foodSubtotalPaise = 0;
    let itemAdjustmentsPaise = 0;

    for (const item of input.items) {
      if (item.quantity <= 0) {
        throw new BadRequestException(`Invalid quantity ${item.quantity} for item ${item.name}`);
      }

      if (item.basePricePaise < 0) {
        throw new BadRequestException(
          `Invalid base price ${item.basePricePaise} for item ${item.name}`,
        );
      }

      const itemBaseTotal = item.basePricePaise * item.quantity;
      const optionsSum = item.selectedOptionDeltasPaise.reduce((acc, delta) => acc + delta, 0);
      const itemOptionTotal = optionsSum * item.quantity;

      foodSubtotalPaise += itemBaseTotal + itemOptionTotal;
      itemAdjustmentsPaise += itemOptionTotal;
    }

    // B. Packaging fee
    const packagingPaise =
      input.packagingFeePaise !== undefined
        ? input.packagingFeePaise
        : this.DEFAULT_PACKAGING_PAISE;

    // C. Delivery fee
    const deliveryFeePaise = this.calculateDeliveryFeePaise(input.distanceKm);

    // D. Platform fee
    const platformFeePaise =
      input.platformFeePaise !== undefined
        ? input.platformFeePaise
        : this.DEFAULT_PLATFORM_FEE_PAISE;

    // E. Promotional discount (capped so it never exceeds food subtotal)
    let discountPaise = input.discountPaise || 0;
    if (discountPaise > foodSubtotalPaise) {
      discountPaise = foodSubtotalPaise; // Cap discount to item subtotal
    }

    // F. Tax calculations by charge classification
    // 1. Restaurant Services GST: 5% on net food + packaging
    const netFoodBasis = Math.max(0, foodSubtotalPaise + packagingPaise - discountPaise);
    const restaurantTaxPaise = Math.round((netFoodBasis * 500) / 10000); // 500 bps = 5.0%

    // 2. Platform Service GST: 18% on platform fee
    const platformTaxPaise = Math.round((platformFeePaise * 1800) / 10000); // 1800 bps = 18.0%

    const taxLines: TaxLineDto[] = [
      {
        code: 'GST_REST_5',
        name: 'Restaurant GST (5%)',
        rateBps: 500,
        basisPaise: netFoodBasis,
        amountPaise: restaurantTaxPaise,
      },
      {
        code: 'GST_PLATFORM_18',
        name: 'Platform Service GST (18%)',
        rateBps: 1800,
        basisPaise: platformFeePaise,
        amountPaise: platformTaxPaise,
      },
    ];

    const taxTotalPaise = restaurantTaxPaise + platformTaxPaise;

    // G. Total payable in paise
    const payablePaise =
      foodSubtotalPaise +
      packagingPaise +
      deliveryFeePaise +
      platformFeePaise -
      discountPaise +
      taxTotalPaise;

    if (payablePaise <= 0) {
      throw new BadRequestException('Payable total must be strictly positive');
    }

    return {
      foodSubtotalPaise,
      itemAdjustmentsPaise,
      packagingPaise,
      deliveryFeePaise,
      platformFeePaise,
      discountPaise,
      taxTotalPaise,
      taxLines,
      payablePaise,
      currency: 'INR',
    };
  }
}
