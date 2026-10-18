import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PromotionResultDto, formatPaiseToInr } from '@localbite/shared-types';

@Injectable()
export class PromotionsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Validates a promotional coupon code against the database and computes the discount.
   */
  async validatePromotion(
    userId: string,
    code: string,
    outletId: string,
    foodSubtotalPaise: number,
  ): Promise<PromotionResultDto> {
    const cleanCode = (code || '').trim().toUpperCase();

    if (!cleanCode) {
      return {
        code: '',
        isValid: false,
        discountPaise: 0,
        formattedDiscount: '₹0',
        message: 'Promo code cannot be empty',
      };
    }

    // 1. Check promotion in database
    const promo = await this.prisma.promotion.findUnique({
      where: { code: cleanCode },
    });

    const now = new Date();

    if (!promo || !promo.active || promo.startsAt > now || promo.endsAt < now) {
      // Check built-in pilot promos for initial testing if not in DB
      return this.evaluatePilotPromotion(cleanCode, foodSubtotalPaise);
    }

    const eligibility = (promo.eligibilityJson as any) || {};
    const rules = (promo.ruleJson as any) || {};

    // 2. Validate minimum basket
    const minBasketPaise = eligibility.minBasketPaise || 0;
    if (foodSubtotalPaise < minBasketPaise) {
      return {
        code: cleanCode,
        isValid: false,
        discountPaise: 0,
        formattedDiscount: '₹0',
        message: `Minimum food order of ${formatPaiseToInr(minBasketPaise)} required for this offer`,
      };
    }

    // 3. Validate outlet applicability if scoped
    if (eligibility.outletIds && Array.isArray(eligibility.outletIds)) {
      if (!eligibility.outletIds.includes(outletId)) {
        return {
          code: cleanCode,
          isValid: false,
          discountPaise: 0,
          formattedDiscount: '₹0',
          message: 'This promo code is not valid for the selected street food stall',
        };
      }
    }

    // 4. Validate customer usage limit
    const redemptionsCount = await this.prisma.promotionRedemption.count({
      where: {
        promotionId: promo.id,
        userId,
        status: { in: ['RESERVED', 'COMMITTED'] },
      },
    });

    if (redemptionsCount >= promo.perCustomerLimit) {
      return {
        code: cleanCode,
        isValid: false,
        discountPaise: 0,
        formattedDiscount: '₹0',
        message: `You have reached the maximum redemption limit (${promo.perCustomerLimit}) for this offer`,
      };
    }

    // 5. Calculate discount paise
    let discountPaise = 0;
    if (rules.type === 'percentage') {
      const percent = rules.percent || 10;
      const rawDiscount = Math.round((foodSubtotalPaise * percent) / 100);
      const capPaise = rules.maxDiscountPaise || 5000;
      discountPaise = Math.min(rawDiscount, capPaise);
    } else if (rules.type === 'flat') {
      discountPaise = rules.discountPaise || 3000;
    } else {
      discountPaise = Math.min(Math.round((foodSubtotalPaise * 10) / 100), 5000);
    }

    // Discount cannot exceed food subtotal
    discountPaise = Math.min(discountPaise, foodSubtotalPaise);

    return {
      code: cleanCode,
      isValid: true,
      discountPaise,
      formattedDiscount: formatPaiseToInr(discountPaise),
      message: `Promo code ${cleanCode} applied! Saved ${formatPaiseToInr(discountPaise)}`,
    };
  }

  /**
   * Built-in pilot promotion evaluator for developer testing.
   */
  private evaluatePilotPromotion(code: string, foodSubtotalPaise: number): PromotionResultDto {
    switch (code) {
      case 'LOCAL10': {
        const minOrder = 10000; // ₹100
        if (foodSubtotalPaise < minOrder) {
          return {
            code,
            isValid: false,
            discountPaise: 0,
            formattedDiscount: '₹0',
            message: `Minimum order of ₹100 required for LOCAL10`,
          };
        }
        const discount = Math.min(Math.round((foodSubtotalPaise * 10) / 100), 5000); // 10% up to ₹50
        return {
          code,
          isValid: true,
          discountPaise: discount,
          formattedDiscount: formatPaiseToInr(discount),
          message: `10% discount applied! You saved ${formatPaiseToInr(discount)}`,
        };
      }

      case 'STREETFEAST': {
        const minOrder = 15000; // ₹150
        if (foodSubtotalPaise < minOrder) {
          return {
            code,
            isValid: false,
            discountPaise: 0,
            formattedDiscount: '₹0',
            message: `Minimum order of ₹150 required for STREETFEAST`,
          };
        }
        const discount = Math.min(3000, foodSubtotalPaise); // ₹30 flat
        return {
          code,
          isValid: true,
          discountPaise: discount,
          formattedDiscount: formatPaiseToInr(discount),
          message: `Flat ₹30 discount applied!`,
        };
      }

      default:
        return {
          code,
          isValid: false,
          discountPaise: 0,
          formattedDiscount: '₹0',
          message: `Invalid or expired coupon code: ${code}`,
        };
    }
  }
}
