import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../auth/audit.service';
import { AuthenticatedUser, canAccessVendor } from '@localbite/shared-types';
import {
  CreateMenuCategory,
  CreateMenuCategorySchema,
  UpdateMenuCategory,
  UpdateMenuCategorySchema,
  CreateMenuItem,
  CreateMenuItemSchema,
  UpdateMenuItem,
  UpdateMenuItemSchema,
  CreateOptionGroup,
  CreateOptionGroupSchema,
  CreateOption,
  CreateOptionSchema,
} from '@localbite/shared-validation';

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Helper to verify user has access to the vendor that owns this outlet
   */
  private async verifyOutletAccess(user: AuthenticatedUser, outletId: string) {
    const outlet = await this.prisma.outlet.findUnique({
      where: { id: outletId },
      select: { id: true, vendorId: true, name: true },
    });

    if (!outlet) {
      throw new NotFoundException({
        code: 'OUTLET_NOT_FOUND',
        message: `Outlet '${outletId}' not found`,
      });
    }

    if (!canAccessVendor(user, outlet.vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to manage menu for this outlet',
      });
    }

    return outlet;
  }

  /**
   * =========================================================================
   * MENU CATEGORIES
   * =========================================================================
   */

  async createCategory(user: AuthenticatedUser, input: CreateMenuCategory) {
    const validated = CreateMenuCategorySchema.parse(input);
    await this.verifyOutletAccess(user, validated.outlet_id);

    const category = await this.prisma.menuCategory.create({
      data: {
        outletId: validated.outlet_id,
        name: validated.name,
        description: validated.description,
        sortOrder: validated.sort_order,
        isActive: validated.isActive,
      },
    });

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: 'MENU_CATEGORY_CREATED',
      resourceType: 'menu_category',
      resourceId: category.id,
      diff: { name: category.name, outletId: category.outletId },
    });

    return category;
  }

  async listCategories(user: AuthenticatedUser, outletId: string) {
    await this.verifyOutletAccess(user, outletId);

    const categories = await this.prisma.menuCategory.findMany({
      where: { outletId },
      include: {
        items: {
          where: { isArchived: false },
          include: {
            optionGroups: {
              include: {
                options: true,
              },
            },
          },
          orderBy: { name: 'asc' },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });

    // Format BigInt prices to numbers for JSON serialization
    return categories.map((cat) => ({
      ...cat,
      items: cat.items.map((item) => ({
        ...item,
        basePricePaise: Number(item.basePricePaise),
        optionGroups: item.optionGroups.map((group) => ({
          ...group,
          options: group.options.map((opt) => ({
            ...opt,
            deltaPricePaise: Number(opt.deltaPricePaise),
          })),
        })),
      })),
    }));
  }

  async updateCategory(user: AuthenticatedUser, categoryId: string, input: UpdateMenuCategory) {
    const category = await this.prisma.menuCategory.findUnique({
      where: { id: categoryId },
    });
    if (!category) {
      throw new NotFoundException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'Menu category not found',
      });
    }

    await this.verifyOutletAccess(user, category.outletId);
    const validated = UpdateMenuCategorySchema.parse(input);

    const updated = await this.prisma.menuCategory.update({
      where: { id: categoryId },
      data: {
        name: validated.name ?? undefined,
        description: validated.description !== undefined ? validated.description : undefined,
        sortOrder: validated.sort_order ?? undefined,
        isActive: validated.isActive ?? undefined,
      },
    });

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: 'MENU_CATEGORY_UPDATED',
      resourceType: 'menu_category',
      resourceId: categoryId,
      diff: validated as any,
    });

    return updated;
  }

  async deleteCategory(user: AuthenticatedUser, categoryId: string) {
    const category = await this.prisma.menuCategory.findUnique({
      where: { id: categoryId },
      include: { items: true },
    });
    if (!category) {
      throw new NotFoundException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'Menu category not found',
      });
    }

    await this.verifyOutletAccess(user, category.outletId);

    // If active items exist, safe soft-deactivate instead of breaking relations
    if (category.items && category.items.some((item) => !item.isArchived)) {
      return this.prisma.menuCategory.update({
        where: { id: categoryId },
        data: { isActive: false },
      });
    }

    return this.prisma.menuCategory.delete({
      where: { id: categoryId },
    });
  }

  /**
   * =========================================================================
   * MENU ITEMS
   * =========================================================================
   */

  async createItem(user: AuthenticatedUser, input: CreateMenuItem) {
    const validated = CreateMenuItemSchema.parse(input);
    await this.verifyOutletAccess(user, validated.outlet_id);

    // Verify category belongs to this outlet
    const category = await this.prisma.menuCategory.findFirst({
      where: { id: validated.category_id, outletId: validated.outlet_id },
    });
    if (!category) {
      throw new BadRequestException({
        code: 'INVALID_CATEGORY',
        message: 'Selected category does not exist or does not belong to this outlet',
      });
    }

    const item = await this.prisma.menuItem.create({
      data: {
        outletId: validated.outlet_id,
        categoryId: validated.category_id,
        name: validated.name,
        description: validated.description,
        basePricePaise: BigInt(validated.base_price_paise),
        vegKind: validated.veg_kind.toUpperCase() as any,
        available: validated.available,
        isArchived: false,
        maxQtyPerOrder: validated.max_qty_per_order,
        imageObjectKey: validated.image_object_key,
        preparationMinutes: validated.preparation_minutes,
        taxCategoryCode: validated.tax_category_code,
      },
    });

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: 'MENU_ITEM_CREATED',
      resourceType: 'menu_item',
      resourceId: item.id,
      diff: { name: item.name, basePricePaise: validated.base_price_paise },
    });

    return {
      ...item,
      basePricePaise: Number(item.basePricePaise),
    };
  }

  async listItems(
    user: AuthenticatedUser,
    outletId: string,
    categoryId?: string,
    search?: string,
  ) {
    await this.verifyOutletAccess(user, outletId);

    const where: any = {
      outletId,
      isArchived: false,
    };

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (search && search.trim()) {
      where.name = { contains: search.trim(), mode: 'insensitive' };
    }

    const items = await this.prisma.menuItem.findMany({
      where,
      include: {
        category: true,
        optionGroups: {
          include: {
            options: true,
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    return items.map((item) => ({
      ...item,
      basePricePaise: Number(item.basePricePaise),
      optionGroups: item.optionGroups.map((group) => ({
        ...group,
        options: group.options.map((opt) => ({
          ...opt,
          deltaPricePaise: Number(opt.deltaPricePaise),
        })),
      })),
    }));
  }

  async getItem(user: AuthenticatedUser, itemId: string) {
    const item = await this.prisma.menuItem.findUnique({
      where: { id: itemId },
      include: {
        category: true,
        optionGroups: {
          include: {
            options: true,
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });

    if (!item) {
      throw new NotFoundException({
        code: 'ITEM_NOT_FOUND',
        message: `Menu item '${itemId}' not found`,
      });
    }

    await this.verifyOutletAccess(user, item.outletId);

    return {
      ...item,
      basePricePaise: Number(item.basePricePaise),
      optionGroups: item.optionGroups.map((group) => ({
        ...group,
        options: group.options.map((opt) => ({
          ...opt,
          deltaPricePaise: Number(opt.deltaPricePaise),
        })),
      })),
    };
  }

  async updateItem(user: AuthenticatedUser, itemId: string, input: UpdateMenuItem) {
    const existing = await this.prisma.menuItem.findUnique({
      where: { id: itemId },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'ITEM_NOT_FOUND',
        message: 'Menu item not found',
      });
    }

    await this.verifyOutletAccess(user, existing.outletId);
    const validated = UpdateMenuItemSchema.parse(input);

    const updated = await this.prisma.menuItem.update({
      where: { id: itemId },
      data: {
        name: validated.name ?? undefined,
        description: validated.description !== undefined ? validated.description : undefined,
        basePricePaise:
          validated.base_price_paise !== undefined
            ? BigInt(validated.base_price_paise)
            : undefined,
        vegKind: validated.veg_kind ? (validated.veg_kind.toUpperCase() as any) : undefined,
        available: validated.available !== undefined ? validated.available : undefined,
        isArchived: validated.is_archived !== undefined ? validated.is_archived : undefined,
        maxQtyPerOrder: validated.max_qty_per_order ?? undefined,
        imageObjectKey:
          validated.image_object_key !== undefined ? validated.image_object_key : undefined,
        preparationMinutes: validated.preparation_minutes ?? undefined,
        taxCategoryCode: validated.tax_category_code ?? undefined,
        itemVersion: { increment: 1 },
      },
    });

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: 'MENU_ITEM_UPDATED',
      resourceType: 'menu_item',
      resourceId: itemId,
      diff: validated as any,
    });

    return {
      ...updated,
      basePricePaise: Number(updated.basePricePaise),
    };
  }

  async updateItemAvailability(user: AuthenticatedUser, itemId: string, available: boolean) {
    const existing = await this.prisma.menuItem.findUnique({
      where: { id: itemId },
    });

    if (!existing) {
      throw new NotFoundException({ code: 'ITEM_NOT_FOUND', message: 'Item not found' });
    }

    await this.verifyOutletAccess(user, existing.outletId);

    const updated = await this.prisma.menuItem.update({
      where: { id: itemId },
      data: { available },
    });

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: available ? 'MENU_ITEM_MARKED_AVAILABLE' : 'MENU_ITEM_MARKED_SOLD_OUT',
      resourceType: 'menu_item',
      resourceId: itemId,
      diff: { available },
    });

    return {
      ...updated,
      basePricePaise: Number(updated.basePricePaise),
    };
  }

  async archiveItem(user: AuthenticatedUser, itemId: string) {
    const existing = await this.prisma.menuItem.findUnique({
      where: { id: itemId },
    });

    if (!existing) {
      throw new NotFoundException({ code: 'ITEM_NOT_FOUND', message: 'Item not found' });
    }

    await this.verifyOutletAccess(user, existing.outletId);

    const updated = await this.prisma.menuItem.update({
      where: { id: itemId },
      data: { isArchived: true, available: false },
    });

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: 'MENU_ITEM_ARCHIVED',
      resourceType: 'menu_item',
      resourceId: itemId,
    });

    return {
      ...updated,
      basePricePaise: Number(updated.basePricePaise),
    };
  }

  /**
   * =========================================================================
   * VARIANTS AND ADD-ONS
   * =========================================================================
   */

  async createOptionGroup(user: AuthenticatedUser, input: CreateOptionGroup) {
    const validated = CreateOptionGroupSchema.parse(input);

    const item = await this.prisma.menuItem.findUnique({
      where: { id: validated.menu_item_id },
    });
    if (!item) {
      throw new NotFoundException({ code: 'ITEM_NOT_FOUND', message: 'Menu item not found' });
    }

    await this.verifyOutletAccess(user, item.outletId);

    return this.prisma.menuOptionGroup.create({
      data: {
        menuItemId: validated.menu_item_id,
        name: validated.name,
        minSelect: validated.min_select,
        maxSelect: validated.max_select,
        sortOrder: validated.sort_order,
        required: validated.required,
      },
    });
  }

  async createOption(user: AuthenticatedUser, input: CreateOption) {
    const validated = CreateOptionSchema.parse(input);

    const group = await this.prisma.menuOptionGroup.findUnique({
      where: { id: validated.group_id },
      include: { menuItem: true },
    });
    if (!group) {
      throw new NotFoundException({
        code: 'GROUP_NOT_FOUND',
        message: 'Option group not found',
      });
    }

    await this.verifyOutletAccess(user, group.menuItem.outletId);

    const option = await this.prisma.menuOption.create({
      data: {
        groupId: validated.group_id,
        name: validated.name,
        deltaPricePaise: BigInt(validated.delta_price_paise),
        available: validated.available,
      },
    });

    return {
      ...option,
      deltaPricePaise: Number(option.deltaPricePaise),
    };
  }

  async deleteOptionGroup(user: AuthenticatedUser, groupId: string) {
    const group = await this.prisma.menuOptionGroup.findUnique({
      where: { id: groupId },
      include: { menuItem: true },
    });
    if (!group) {
      throw new NotFoundException({ code: 'GROUP_NOT_FOUND', message: 'Group not found' });
    }

    await this.verifyOutletAccess(user, group.menuItem.outletId);

    return this.prisma.menuOptionGroup.delete({
      where: { id: groupId },
    });
  }

  async deleteOption(user: AuthenticatedUser, optionId: string) {
    const option = await this.prisma.menuOption.findUnique({
      where: { id: optionId },
      include: { group: { include: { menuItem: true } } },
    });
    if (!option) {
      throw new NotFoundException({ code: 'OPTION_NOT_FOUND', message: 'Option not found' });
    }

    await this.verifyOutletAccess(user, option.group.menuItem.outletId);

    return this.prisma.menuOption.delete({
      where: { id: optionId },
    });
  }
}
