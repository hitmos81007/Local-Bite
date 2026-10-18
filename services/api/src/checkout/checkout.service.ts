import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../database/prisma.service';
import { PricingService } from '../pricing/pricing.service';
import { PromotionsService } from '../promotions/promotions.service';
import { RazorpayAdapter } from '../payments/razorpay.adapter';
import {
  AddressDto,
  CheckoutQuoteDto,
  InitiateCheckoutResponseDto,
  QuoteItemDto,
  VegKind,
  formatPaiseToInr,
} from '@localbite/shared-types';

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingService: PricingService,
    private readonly promotionsService: PromotionsService,
    private readonly razorpayAdapter: RazorpayAdapter,
  ) {}

  /**
   * Calculates straight-line distance between two coordinates in kilometers (Haversine formula).
   */
  private calculateDistanceKm(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371; // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  /**
   * Generates a server-authoritative checkout quote for the customer's active cart.
   */
  async createQuote(
    userId: string,
    dto: { address_id?: string; addressId?: string; promo_code?: string; promoCode?: string },
  ): Promise<CheckoutQuoteDto> {
    const targetAddressId = dto.addressId || dto.address_id;
    if (!targetAddressId) {
      throw new BadRequestException({
        code: 'ADDRESS_REQUIRED',
        message: 'Delivery address ID is required',
      });
    }

    // 1. Verify customer address ownership and existence
    const address = await this.prisma.address.findFirst({
      where: { id: targetAddressId, userId },
    });

    if (!address) {
      throw new NotFoundException({
        code: 'ADDRESS_NOT_FOUND',
        message: 'Delivery address not found or does not belong to you',
      });
    }

    // 2. Fetch customer's active cart with outlet and menu items
    const cart = await this.prisma.cart.findFirst({
      where: { userId, status: 'ACTIVE' },
      include: {
        outlet: {
          include: { vendor: true },
        },
        items: {
          include: {
            menuItem: {
              include: {
                optionGroups: {
                  include: { options: true },
                },
              },
            },
          },
          orderBy: { id: 'asc' },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new BadRequestException({
        code: 'CART_EMPTY',
        message: 'Cannot generate checkout quote for an empty cart',
      });
    }

    // 3. Re-verify outlet availability & operational status
    if (
      cart.outlet.isPaused ||
      !cart.outlet.isActive ||
      cart.outlet.verificationState !== 'VERIFIED' ||
      cart.outlet.vendor.status !== 'APPROVED'
    ) {
      throw new ConflictException({
        code: 'OUTLET_UNAVAILABLE',
        message: `Outlet "${cart.outlet.name}" is currently not accepting orders`,
      });
    }

    // 4. Validate serviceability distance
    const distanceKm = this.calculateDistanceKm(
      address.latitude,
      address.longitude,
      cart.outlet.latitude,
      cart.outlet.longitude,
    );

    const radiusCap = cart.outlet.serviceRadiusKmCap || 5.0;
    if (distanceKm > radiusCap) {
      throw new BadRequestException({
        code: 'ADDRESS_NOT_SERVICEABLE',
        message: `Delivery address is ${distanceKm.toFixed(1)} km away, which exceeds the outlet service limit of ${radiusCap.toFixed(1)} km`,
      });
    }

    // 5. Revalidate each cart item (availability, price, option deltas)
    let foodSubtotalPaise = 0n;
    const quoteItems: QuoteItemDto[] = [];

    for (const cartItem of cart.items) {
      const item = cartItem.menuItem;
      if (!item.available || item.isArchived) {
        throw new ConflictException({
          code: 'ITEM_UNAVAILABLE',
          message: `Item "${item.name}" is currently sold out or unavailable`,
        });
      }

      let unitPricePaise = item.basePricePaise;
      const selectedOpts = (cartItem.selectedOptionsJson as any[]) || [];

      for (const sel of selectedOpts) {
        const opt = item.optionGroups
          .flatMap((g) => g.options)
          .find((o) => o.id === sel.optionId);
        if (opt) {
          unitPricePaise += opt.deltaPricePaise;
        }
      }

      const lineTotalPaise = unitPricePaise * BigInt(cartItem.quantity);
      foodSubtotalPaise += lineTotalPaise;

      quoteItems.push({
        menuItemId: cartItem.menuItemId,
        name: item.name,
        quantity: cartItem.quantity,
        basePricePaise: Number(item.basePricePaise),
        unitPricePaise: Number(unitPricePaise),
        lineTotalPaise: Number(lineTotalPaise),
        vegKind: item.vegKind.toLowerCase() as VegKind,
        selectedOptions: selectedOpts,
        note: cartItem.note,
      });
    }

    // 6. Validate promotion if promo_code is provided
    let discountPaise = 0n;
    let appliedPromoCode: string | null = null;
    const rawPromoCode = dto.promoCode || dto.promo_code;

    if (rawPromoCode && rawPromoCode.trim()) {
      const promoResult = await this.promotionsService.validatePromotion(
        userId,
        rawPromoCode.trim(),
        cart.outletId,
        Number(foodSubtotalPaise),
      );

      if (promoResult.isValid) {
        discountPaise = BigInt(promoResult.discountPaise);
        appliedPromoCode = promoResult.code;
      } else {
        throw new BadRequestException({
          code: 'INVALID_PROMOTION',
          message: promoResult.message || 'Promotion code is not applicable',
        });
      }
    }

    // 7. Calculate authoritative price breakdown via PricingService
    const pricingItems = cart.items.map((cartItem) => {
      const selectedOpts = (cartItem.selectedOptionsJson as any[]) || [];
      const optionDeltas = selectedOpts.map((sel) => {
        const opt = cartItem.menuItem.optionGroups
          .flatMap((g) => g.options)
          .find((o) => o.id === sel.optionId);
        return opt ? Number(opt.deltaPricePaise) : 0;
      });

      return {
        menuItemId: cartItem.menuItemId,
        name: cartItem.menuItem.name,
        basePricePaise: Number(cartItem.menuItem.basePricePaise),
        quantity: cartItem.quantity,
        selectedOptionDeltasPaise: optionDeltas,
      };
    });

    const pricing = this.pricingService.calculateQuotePricing({
      items: pricingItems,
      distanceKm,
      discountPaise: Number(discountPaise),
    });

    // 8. Construct immutable snapshots
    const addressSnapshot: AddressDto = {
      id: address.id,
      userId: address.userId,
      label: address.label,
      recipientName: address.recipientName,
      phoneE164: address.phoneE164,
      line1: address.line1,
      line2: address.line2,
      landmark: address.landmark,
      locality: address.locality,
      city: address.city,
      postcode: address.postcode,
      latitude: address.latitude,
      longitude: address.longitude,
      serviceNote: address.serviceNote,
      isDefault: address.isDefault,
      createdAt: address.createdAt.toISOString(),
    };

    const outletSnapshot = {
      id: cart.outlet.id,
      name: cart.outlet.name,
      pickup_address: cart.outlet.pickupAddress,
      vendor_display_name: cart.outlet.vendor.displayName,
      contact_phone: cart.outlet.contactPhone,
    };

    const fullSnapshot = {
      outlet: outletSnapshot,
      address: addressSnapshot,
      items: quoteItems,
      pricing,
      applied_promo_code: appliedPromoCode,
      distance_km: Math.round(distanceKm * 10) / 10,
    };

    const contentHash = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          cartId: cart.id,
          outletId: cart.outletId,
          addressId: address.id,
          payablePaise: pricing.payablePaise,
          items: quoteItems.map((i) => ({ id: i.menuItemId, q: i.quantity })),
        }),
      )
      .digest('hex');

    // 9. Persist Quote with 15-minute expiration
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    const quote = await this.prisma.checkoutQuote.create({
      data: {
        userId,
        outletId: cart.outletId,
        addressId: address.id,
        cartId: cart.id,
        contentHash,
        snapshot: fullSnapshot as any,
        foodSubtotalPaise: BigInt(pricing.foodSubtotalPaise),
        packagingPaise: BigInt(pricing.packagingPaise),
        deliveryFeePaise: BigInt(pricing.deliveryFeePaise),
        platformFeePaise: BigInt(pricing.platformFeePaise),
        discountPaise: BigInt(pricing.discountPaise),
        taxTotalPaise: BigInt(pricing.taxTotalPaise),
        payablePaise: BigInt(pricing.payablePaise),
        expiresAt,
        status: 'ACTIVE',
      },
      include: {
        outlet: { include: { vendor: true } },
      },
    });

    return this.mapQuoteToDto(quote, quoteItems, fullSnapshot, pricing, addressSnapshot);
  }

  /**
   * Retrieves an existing quote by ID, enforcing customer ownership.
   */
  async getQuote(userId: string, quoteId: string): Promise<CheckoutQuoteDto> {
    const quote = await this.prisma.checkoutQuote.findFirst({
      where: { id: quoteId, userId },
      include: { outlet: { include: { vendor: true } } },
    });

    if (!quote) {
      throw new NotFoundException({
        code: 'QUOTE_NOT_FOUND',
        message: 'Checkout quote not found',
      });
    }

    // Auto-expire if time has passed and still ACTIVE
    if (quote.expiresAt < new Date() && quote.status === 'ACTIVE') {
      await this.prisma.checkoutQuote.update({
        where: { id: quote.id },
        data: { status: 'EXPIRED' },
      });
      quote.status = 'EXPIRED';
    }

    const snapshot = quote.snapshot as any;
    const items = snapshot?.items || [];
    const addressSnapshot = snapshot?.address || ({} as AddressDto);
    const pricing = snapshot?.pricing || {
      food_subtotal_paise: Number(quote.foodSubtotalPaise),
      packaging_fee_paise: Number(quote.packagingPaise),
      delivery_fee_paise: Number(quote.deliveryFeePaise),
      platform_fee_paise: Number(quote.platformFeePaise),
      discount_paise: Number(quote.discountPaise),
      tax_total_paise: Number(quote.taxTotalPaise),
      total_payable_paise: Number(quote.payablePaise),
      currency: 'INR',
      tax_lines: [],
    };

    return this.mapQuoteToDto(quote, items, snapshot, pricing, addressSnapshot);
  }

  /**
   * Initiates payment for a valid quote, creates Razorpay Order & internal pending Order.
   */
  async initiateCheckout(
    userId: string,
    dto: { quote_id?: string; quoteId?: string; idempotency_key?: string; idempotencyKey?: string },
  ): Promise<InitiateCheckoutResponseDto> {
    const targetQuoteId = dto.quoteId || dto.quote_id;
    if (!targetQuoteId) {
      throw new BadRequestException({
        code: 'QUOTE_ID_REQUIRED',
        message: 'Quote ID is required to initiate checkout',
      });
    }

    const quote = await this.prisma.checkoutQuote.findFirst({
      where: { id: targetQuoteId, userId },
      include: {
        outlet: { include: { vendor: true } },
        user: true,
      },
    });

    if (!quote) {
      throw new NotFoundException({
        code: 'QUOTE_NOT_FOUND',
        message: 'Checkout quote not found',
      });
    }

    // Check expiration
    if (quote.expiresAt < new Date() || quote.status === 'EXPIRED') {
      throw new BadRequestException({
        code: 'QUOTE_EXPIRED',
        message: 'This checkout quote has expired. Please review an updated quote.',
      });
    }

    if (quote.status === 'ORDERED') {
      throw new ConflictException({
        code: 'ALREADY_ORDERED',
        message: 'An order has already been confirmed for this checkout quote.',
      });
    }

    // 1. Check for existing payment attempts on this quote (Idempotency)
    const existingAttempt = await this.prisma.paymentAttempt.findFirst({
      where: { quoteId: quote.id },
      include: { order: true },
      orderBy: { createdAt: 'desc' },
    });

    if (existingAttempt) {
      if (existingAttempt.status === 'CAPTURED') {
        throw new ConflictException({
          code: 'ALREADY_PAID',
          message: 'Payment has already been captured for this quote.',
        });
      }

      // If pending/created, reuse existing attempt idempotently
      if (existingAttempt.status === 'CREATED' && existingAttempt.order) {
        return {
          quoteId: quote.id,
          paymentAttemptId: existingAttempt.id,
          provider: 'RAZORPAY',
          providerOrderId: existingAttempt.providerOrderId,
          keyId: this.razorpayAdapter.getKeyId(),
          amountPaise: Number(existingAttempt.amountPaise),
          formattedAmount: formatPaiseToInr(existingAttempt.amountPaise),
          currency: existingAttempt.currency,
          orderId: existingAttempt.order.id,
          publicOrderNo: existingAttempt.order.publicOrderNo,
          customerName: quote.user.displayName || 'LocalBite Customer',
          customerPhone: quote.user.phoneE164 || undefined,
          customerEmail: quote.user.email || undefined,
        };
      }
    }

    // 2. Create Razorpay Payment Order via Adapter in Test Mode
    const razorpayOrder = await this.razorpayAdapter.createOrder({
      amountPaise: quote.payablePaise,
      currency: 'INR',
      receipt: `LB-Q-${quote.id.substring(0, 8)}`,
      notes: {
        quote_id: quote.id,
        user_id: userId,
        outlet_id: quote.outletId,
      },
    });

    // 3. Atomically persist PaymentAttempt and pending Order
    const snapshot = quote.snapshot as any;
    const publicOrderNo = `LB-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const { paymentAttempt, order } = await this.prisma.runInTransaction(
      async (tx) => {
        // Create pending Order reservation
        const pendingOrder = await tx.order.create({
          data: {
            publicOrderNo,
            customerId: userId,
            outletId: quote.outletId,
            quoteId: quote.id,
            vendorSnapshot: (snapshot?.outlet || {}) as any,
            addressSnapshot: (snapshot?.address || {}) as any,
            pricingSnapshot: (snapshot?.pricing || {}) as any,
            status: 'PLACED',
            paymentStatus: 'PENDING',
            fulfillmentStatus: 'PENDING',
            foodSubtotalPaise: quote.foodSubtotalPaise,
            packagingPaise: quote.packagingPaise,
            deliveryFeePaise: quote.deliveryFeePaise,
            platformFeePaise: quote.platformFeePaise,
            discountPaise: quote.discountPaise,
            taxTotalPaise: quote.taxTotalPaise,
            totalPaise: quote.payablePaise,
            commissionBps: 1000, // 10% introductory commission
            items: {
              create: (snapshot?.items || []).map((item: QuoteItemDto) => ({
                menuItemId: item.menuItemId,
                itemNameSnapshot: item.name,
                optionsSnapshot: (item.selectedOptions || []) as any,
                quantity: item.quantity,
                unitPricePaise: BigInt(item.unitPricePaise),
                lineTotalPaise: BigInt(item.lineTotalPaise),
                note: item.note || null,
              })),
            },
          },
        });

        // Record initial status event
        await tx.orderStatusEvent.create({
          data: {
            orderId: pendingOrder.id,
            fromStatus: null,
            toStatus: 'PENDING_PAYMENT',
            actorId: userId,
            actorKind: 'CUSTOMER',
            reasonCode: 'CHECKOUT_INITIATED',
          },
        });

        // Create PaymentAttempt record linked to pending order
        const attempt = await tx.paymentAttempt.create({
          data: {
            quoteId: quote.id,
            orderId: pendingOrder.id,
            provider: 'RAZORPAY',
            providerOrderId: razorpayOrder.id,
            status: 'CREATED',
            amountPaise: quote.payablePaise,
            currency: 'INR',
          },
        });

        return { paymentAttempt: attempt, order: pendingOrder };
      },
    );

    return {
      quoteId: quote.id,
      paymentAttemptId: paymentAttempt.id,
      provider: 'RAZORPAY',
      providerOrderId: razorpayOrder.id,
      keyId: this.razorpayAdapter.getKeyId(),
      amountPaise: Number(quote.payablePaise),
      formattedAmount: formatPaiseToInr(quote.payablePaise),
      currency: 'INR',
      orderId: order.id,
      publicOrderNo: order.publicOrderNo,
      customerName: quote.user.displayName || 'LocalBite Customer',
      customerPhone: quote.user.phoneE164 || undefined,
      customerEmail: quote.user.email || undefined,
    };
  }

  private mapQuoteToDto(
    quote: any,
    items: QuoteItemDto[],
    snapshot: any,
    pricing: any,
    addressSnapshot: AddressDto,
  ): CheckoutQuoteDto {
    return {
      id: quote.id,
      userId: quote.userId,
      outletId: quote.outletId,
      outletName: snapshot?.outlet?.name || quote.outlet?.name || '',
      addressId: quote.addressId,
      addressSnapshot,
      cartId: quote.cartId,
      contentHash: quote.contentHash,
      foodSubtotalPaise: Number(quote.foodSubtotalPaise),
      packagingPaise: Number(quote.packagingPaise),
      deliveryFeePaise: Number(quote.deliveryFeePaise),
      platformFeePaise: Number(quote.platformFeePaise),
      discountPaise: Number(quote.discountPaise),
      taxTotalPaise: Number(quote.taxTotalPaise),
      payablePaise: Number(quote.payablePaise),
      formattedPayable: formatPaiseToInr(quote.payablePaise),
      currency: 'INR',
      expiresAt: quote.expiresAt.toISOString(),
      status: quote.status,
      taxLines: pricing.tax_lines || [],
      items,
      promoCode: snapshot?.applied_promo_code || null,
      warnings: [],
      createdAt: quote.createdAt.toISOString(),
    };
  }
}
