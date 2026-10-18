import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../database/prisma.service';
import {
  CartDto,
  CartItemDto,
  CartItemOptionSelection,
  DifferentOutletConflictDto,
  formatPaiseToInr,
  VegKind,
} from '@localbite/shared-types';
import { AddCartItem, UpdateCartItem } from '@localbite/shared-validation';

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Hashes guest token to prevent plaintext storage
   */
  hashGuestToken(guestToken: string): string {
    return crypto.createHash('sha256').update(guestToken.trim()).digest('hex');
  }

  /**
   * Find or create active cart for user or guest
   */
  async getActiveCart(
    userId?: string | null,
    guestToken?: string | null,
  ): Promise<CartDto | null> {
    const cart = await this.findActiveCartRecord(userId, guestToken);
    if (!cart) {
      return null;
    }

    return this.formatCartDto(cart);
  }

  /**
   * Add item to active cart. Enforces single-outlet constraint.
   */
  async addItem(
    dto: AddCartItem,
    userId?: string | null,
    guestToken?: string | null,
  ): Promise<CartDto> {
    if (!userId && !guestToken) {
      throw new BadRequestException({
        code: 'IDENTITY_REQUIRED',
        message: 'Must provide either authenticated user or guest token',
      });
    }

    // 1. Validate target outlet exists, is verified, active, and vendor is approved
    const targetOutlet = await this.prisma.outlet.findFirst({
      where: {
        id: dto.outlet_id,
        isActive: true,
        verificationState: 'VERIFIED',
        vendor: {
          status: 'APPROVED',
          onboardingStatus: 'APPROVED',
        },
      },
      include: {
        vendor: true,
      },
    });

    if (!targetOutlet) {
      throw new NotFoundException({
        code: 'OUTLET_NOT_FOUND',
        message: 'The selected street food outlet is not available for orders',
      });
    }

    // 2. Validate menu item exists, belongs to outlet, is not archived, and is available
    const menuItem = await this.prisma.menuItem.findFirst({
      where: {
        id: dto.menu_item_id,
        outletId: dto.outlet_id,
        isArchived: false,
      },
      include: {
        optionGroups: {
          include: {
            options: true,
          },
        },
      },
    });

    if (!menuItem) {
      throw new NotFoundException({
        code: 'ITEM_NOT_FOUND',
        message: 'Menu item not found in this stall',
      });
    }

    if (!menuItem.available) {
      throw new BadRequestException({
        code: 'ITEM_SOLD_OUT',
        message: `"${menuItem.name}" is currently sold out`,
      });
    }

    // 3. Validate customization options
    const selectedOptionsData: CartItemOptionSelection[] = [];
    const selectedOptionIdsSet = new Set(dto.selected_option_ids || []);

    for (const group of menuItem.optionGroups) {
      const selectedInGroup = group.options.filter((opt) => selectedOptionIdsSet.has(opt.id));

      if (group.required && selectedInGroup.length < group.minSelect) {
        throw new BadRequestException({
          code: 'REQUIRED_OPTION_MISSING',
          message: `Please select at least ${group.minSelect} option(s) for "${group.name}"`,
        });
      }

      if (selectedInGroup.length > group.maxSelect) {
        throw new BadRequestException({
          code: 'MAX_OPTIONS_EXCEEDED',
          message: `You can select at most ${group.maxSelect} option(s) for "${group.name}"`,
        });
      }

      for (const opt of selectedInGroup) {
        if (!opt.available) {
          throw new BadRequestException({
            code: 'OPTION_UNAVAILABLE',
            message: `Selected option "${opt.name}" is currently unavailable`,
          });
        }

        selectedOptionsData.push({
          optionId: opt.id,
          groupId: group.id,
          groupName: group.name,
          optionName: opt.name,
          deltaPricePaise: Number(opt.deltaPricePaise),
        });
      }
    }

    // 4. Check existing active cart
    const existingCart = await this.findActiveCartRecord(userId, guestToken);

    if (existingCart) {
      // Single-outlet rule enforcement!
      if (existingCart.outletId !== dto.outlet_id && existingCart.items.length > 0) {
        const conflict: DifferentOutletConflictDto = {
          currentOutletId: existingCart.outletId,
          currentOutletName: existingCart.outlet.name,
          newOutletId: targetOutlet.id,
          newOutletName: targetOutlet.name,
          newItemName: menuItem.name,
        };

        throw new ConflictException({
          code: 'DIFFERENT_OUTLET_CONFLICT',
          message: `Your cart contains items from ${existingCart.outlet.name}. You can only order from one stall at a time.`,
          details: conflict,
        });
      }

      // If switching outlet on an empty cart, update outletId
      if (existingCart.outletId !== dto.outlet_id && existingCart.items.length === 0) {
        await this.prisma.cart.update({
          where: { id: existingCart.id },
          data: { outletId: dto.outlet_id },
        });
      }
    }

    // 5. Run transactional creation or item aggregation
    const guestHash = guestToken ? this.hashGuestToken(guestToken) : null;

    const updatedCart = await this.prisma.$transaction(async (tx) => {
      let cart = existingCart;
      if (!cart) {
        cart = await tx.cart.create({
          data: {
            userId: userId || null,
            guestTokenHash: userId ? null : guestHash,
            outletId: dto.outlet_id,
            status: 'ACTIVE',
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
          },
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
            },
          },
        });
      }

      // Check if identical item with identical options already exists in cart
      const sortedNewOptIds = (dto.selected_option_ids || []).slice().sort().join(',');
      const existingLineItem = cart.items.find((item) => {
        if (item.menuItemId !== dto.menu_item_id) return false;
        if ((item.note || '') !== (dto.note || '')) return false;

        const itemOpts = (item.selectedOptionsJson as unknown) as CartItemOptionSelection[];
        const sortedExistingOptIds = (itemOpts || [])
          .map((o) => o.optionId)
          .sort()
          .join(',');
        return sortedExistingOptIds === sortedNewOptIds;
      });

      if (existingLineItem) {
        const newQty = Math.min(
          existingLineItem.quantity + dto.quantity,
          menuItem.maxQtyPerOrder,
        );
        await tx.cartItem.update({
          where: { id: existingLineItem.id },
          data: {
            quantity: newQty,
            observedMenuVersion: menuItem.itemVersion,
          },
        });
      } else {
        await tx.cartItem.create({
          data: {
            cartId: cart.id,
            menuItemId: dto.menu_item_id,
            quantity: Math.min(dto.quantity, menuItem.maxQtyPerOrder),
            selectedOptionsJson: (selectedOptionsData as unknown) as any,
            note: dto.note || null,
            observedMenuVersion: menuItem.itemVersion,
          },
        });
      }

      // Re-fetch fresh cart record
      return tx.cart.findUniqueOrThrow({
        where: { id: cart.id },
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
    });

    return this.formatCartDto(updatedCart);
  }

  /**
   * Update quantity or special instructions of a cart item
   */
  async updateItem(
    cartItemId: string,
    dto: UpdateCartItem,
    userId?: string | null,
    guestToken?: string | null,
  ): Promise<CartDto> {
    const cart = await this.findActiveCartRecord(userId, guestToken);
    if (!cart) {
      throw new NotFoundException({ code: 'CART_NOT_FOUND', message: 'No active cart found' });
    }

    const item = cart.items.find((i) => i.id === cartItemId);
    if (!item) {
      throw new NotFoundException({
        code: 'CART_ITEM_NOT_FOUND',
        message: 'Item not found in your cart',
      });
    }

    if (dto.quantity !== undefined && dto.quantity <= 0) {
      // Remove item
      await this.prisma.cartItem.delete({
        where: { id: cartItemId },
      });
    } else {
      await this.prisma.cartItem.update({
        where: { id: cartItemId },
        data: {
          ...(dto.quantity !== undefined
            ? { quantity: Math.min(dto.quantity, item.menuItem.maxQtyPerOrder) }
            : {}),
          ...(dto.note !== undefined ? { note: dto.note || null } : {}),
        },
      });
    }

    const refreshed = await this.prisma.cart.findUniqueOrThrow({
      where: { id: cart.id },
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

    return this.formatCartDto(refreshed);
  }

  /**
   * Remove item from cart
   */
  async removeItem(
    cartItemId: string,
    userId?: string | null,
    guestToken?: string | null,
  ): Promise<CartDto> {
    return this.updateItem(cartItemId, { quantity: 0 }, userId, guestToken);
  }

  /**
   * Atomically replace prior outlet cart with a new outlet cart and add selected item
   */
  async replaceOutletCart(
    dto: AddCartItem,
    userId?: string | null,
    guestToken?: string | null,
  ): Promise<CartDto> {
    if (!userId && !guestToken) {
      throw new BadRequestException({
        code: 'IDENTITY_REQUIRED',
        message: 'Must provide either authenticated user or guest token',
      });
    }

    const existingCart = await this.findActiveCartRecord(userId, guestToken);

    // Run atomically: abandon prior cart and add item
    await this.prisma.$transaction(async (tx) => {
      if (existingCart) {
        await tx.cart.update({
          where: { id: existingCart.id },
          data: { status: 'ABANDONED' },
        });
      }
    });

    // Now add item fresh
    return this.addItem(dto, userId, guestToken);
  }

  /**
   * Revalidate active cart against current catalog availability, prices, and options
   */
  async validateCart(
    userId?: string | null,
    guestToken?: string | null,
  ): Promise<{
    isValid: boolean;
    warnings: string[];
    cart: CartDto | null;
  }> {
    const cart = await this.findActiveCartRecord(userId, guestToken);
    if (!cart) {
      return { isValid: true, warnings: [], cart: null };
    }

    const formatted = this.formatCartDto(cart);
    return {
      isValid: formatted.isValid,
      warnings: formatted.warnings,
      cart: formatted,
    };
  }

  /**
   * Clear active cart
   */
  async clearCart(
    userId?: string | null,
    guestToken?: string | null,
  ): Promise<{ success: boolean }> {
    const cart = await this.findActiveCartRecord(userId, guestToken);
    if (cart) {
      await this.prisma.cartItem.deleteMany({
        where: { cartId: cart.id },
      });
    }
    return { success: true };
  }

  /**
   * Merge guest cart into authenticated user cart upon login
   */
  async mergeGuestCart(userId: string, guestToken: string): Promise<CartDto | null> {
    const guestHash = this.hashGuestToken(guestToken);
    const guestCart = await this.prisma.cart.findFirst({
      where: {
        guestTokenHash: guestHash,
        status: 'ACTIVE',
      },
      include: {
        outlet: { include: { vendor: true } },
        items: {
          include: {
            menuItem: {
              include: { optionGroups: { include: { options: true } } },
            },
          },
        },
      },
    });

    if (!guestCart || guestCart.items.length === 0) {
      // Nothing to merge, return user's active cart if any
      return this.getActiveCart(userId, null);
    }

    const userCart = await this.prisma.cart.findFirst({
      where: {
        userId,
        status: 'ACTIVE',
      },
      include: {
        outlet: { include: { vendor: true } },
        items: {
          include: {
            menuItem: {
              include: { optionGroups: { include: { options: true } } },
            },
          },
        },
      },
    });

    if (!userCart || userCart.items.length === 0) {
      // User has no cart items: transfer guest cart ownership directly to user
      await this.prisma.cart.update({
        where: { id: guestCart.id },
        data: {
          userId,
          guestTokenHash: null,
        },
      });

      return this.getActiveCart(userId, null);
    }

    // Both user cart and guest cart have items:
    // If same outlet, merge items; if different outlet, preserve user cart and abandon guest cart
    if (userCart.outletId === guestCart.outletId) {
      await this.prisma.$transaction(async (tx) => {
        for (const guestItem of guestCart.items) {
          const userItem = userCart.items.find(
            (i) => i.menuItemId === guestItem.menuItemId,
          );
          if (userItem) {
            await tx.cartItem.update({
              where: { id: userItem.id },
              data: {
                quantity: Math.min(
                  userItem.quantity + guestItem.quantity,
                  userItem.menuItem.maxQtyPerOrder,
                ),
              },
            });
          } else {
            await tx.cartItem.create({
              data: {
                cartId: userCart.id,
                menuItemId: guestItem.menuItemId,
                quantity: guestItem.quantity,
                selectedOptionsJson: guestItem.selectedOptionsJson as any,
                note: guestItem.note,
                observedMenuVersion: guestItem.observedMenuVersion,
              },
            });
          }
        }

        await tx.cart.update({
          where: { id: guestCart.id },
          data: { status: 'ABANDONED' },
        });
      });
    } else {
      // Different outlets: Keep user's account cart, discard guest cart
      await this.prisma.cart.update({
        where: { id: guestCart.id },
        data: { status: 'ABANDONED' },
      });
    }

    return this.getActiveCart(userId, null);
  }

  /**
   * Internal helper to query active cart record with all relational data
   */
  private async findActiveCartRecord(
    userId?: string | null,
    guestToken?: string | null,
  ) {
    if (!userId && !guestToken) {
      return null;
    }

    const where = userId
      ? { userId, status: 'ACTIVE' as const }
      : {
          guestTokenHash: this.hashGuestToken(guestToken!),
          status: 'ACTIVE' as const,
        };

    return this.prisma.cart.findFirst({
      where,
      include: {
        outlet: {
          include: {
            vendor: true,
          },
        },
        items: {
          include: {
            menuItem: {
              include: {
                optionGroups: {
                  include: {
                    options: true,
                  },
                },
              },
            },
          },
          orderBy: { id: 'asc' },
        },
      },
    });
  }

  /**
   * Formats database cart record into type-safe CartDto with server-calculated integer paise totals
   */
  private formatCartDto(cart: any): CartDto {
    const warnings: string[] = [];

    if (cart.outlet.isPaused) {
      warnings.push(`"${cart.outlet.name}" is temporarily paused and not accepting new orders.`);
    }

    let foodSubtotalPaise = 0;
    let totalQuantity = 0;

    const items: CartItemDto[] = cart.items.map((item: any) => {
      const selectedOpts = (item.selectedOptionsJson || []) as CartItemOptionSelection[];
      const basePrice = Number(item.menuItem.basePricePaise);
      const optionsDelta = selectedOpts.reduce((sum, opt) => sum + (opt.deltaPricePaise || 0), 0);
      const unitPricePaise = basePrice + optionsDelta;
      const lineTotalPaise = unitPricePaise * item.quantity;

      foodSubtotalPaise += lineTotalPaise;
      totalQuantity += item.quantity;

      let itemWarning: string | null = null;
      if (item.menuItem.isArchived) {
        itemWarning = `"${item.menuItem.name}" is no longer on the menu.`;
        warnings.push(itemWarning);
      } else if (!item.menuItem.available) {
        itemWarning = `"${item.menuItem.name}" is currently sold out.`;
        warnings.push(itemWarning);
      } else if (item.observedMenuVersion < item.menuItem.itemVersion) {
        itemWarning = `"${item.menuItem.name}" details or price have been updated.`;
        warnings.push(itemWarning);
      }

      return {
        id: item.id,
        cartId: item.cartId,
        menuItemId: item.menuItemId,
        name: item.menuItem.name,
        description: item.menuItem.description,
        basePricePaise: basePrice,
        vegKind: item.menuItem.vegKind.toLowerCase() as VegKind,
        imageUrl: item.menuItem.imageObjectKey ? `/v1/media/${item.menuItem.imageObjectKey}` : null,
        quantity: item.quantity,
        selectedOptions: selectedOpts,
        unitPricePaise,
        lineTotalPaise,
        note: item.note,
        observedMenuVersion: item.observedMenuVersion,
        available: item.menuItem.available && !item.menuItem.isArchived,
        warning: itemWarning,
      };
    });

    const isValid = warnings.length === 0 && !cart.outlet.isPaused && items.length > 0;

    return {
      id: cart.id,
      outletId: cart.outletId,
      outletName: cart.outlet.name,
      vendorDisplayName: cart.outlet.vendor.displayName,
      vendorLogoUrl: cart.outlet.vendor.logoObjectKey
        ? `/v1/media/${cart.outlet.vendor.logoObjectKey}`
        : null,
      outletPickupAddress: cart.outlet.pickupAddress,
      prepMinutes: cart.outlet.prepMinutes,
      isPaused: cart.outlet.isPaused,
      items,
      totalQuantity,
      foodSubtotalPaise,
      formattedFoodSubtotal: formatPaiseToInr(foodSubtotalPaise),
      itemCount: items.length,
      isValid,
      warnings,
      updatedAt: cart.updatedAt ? cart.updatedAt.toISOString() : new Date().toISOString(),
    };
  }
}
