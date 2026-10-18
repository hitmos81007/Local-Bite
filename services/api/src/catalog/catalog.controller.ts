import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthenticatedUser } from '@localbite/shared-types';
import {
  CreateMenuCategory,
  UpdateMenuCategory,
  CreateMenuItem,
  UpdateMenuItem,
  MenuItemAvailability,
  CreateOptionGroup,
  CreateOption,
} from '@localbite/shared-validation';

@Controller('v1/vendor/catalog')
@UseGuards(FirebaseAuthGuard)
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  // 1. Categories
  @Post('categories')
  async createCategory(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateMenuCategory,
  ) {
    return this.catalogService.createCategory(user, body);
  }

  @Get('categories')
  async listCategories(
    @CurrentUser() user: AuthenticatedUser,
    @Query('outlet_id') outletId: string,
  ) {
    return this.catalogService.listCategories(user, outletId);
  }

  @Patch('categories/:categoryId')
  async updateCategory(
    @CurrentUser() user: AuthenticatedUser,
    @Param('categoryId') categoryId: string,
    @Body() body: UpdateMenuCategory,
  ) {
    return this.catalogService.updateCategory(user, categoryId, body);
  }

  @Delete('categories/:categoryId')
  async deleteCategory(
    @CurrentUser() user: AuthenticatedUser,
    @Param('categoryId') categoryId: string,
  ) {
    return this.catalogService.deleteCategory(user, categoryId);
  }

  // 2. Items
  @Post('items')
  async createItem(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateMenuItem,
  ) {
    return this.catalogService.createItem(user, body);
  }

  @Get('items')
  async listItems(
    @CurrentUser() user: AuthenticatedUser,
    @Query('outlet_id') outletId: string,
    @Query('category_id') categoryId?: string,
    @Query('search') search?: string,
  ) {
    return this.catalogService.listItems(user, outletId, categoryId, search);
  }

  @Get('items/:itemId')
  async getItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId') itemId: string,
  ) {
    return this.catalogService.getItem(user, itemId);
  }

  @Patch('items/:itemId')
  async updateItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId') itemId: string,
    @Body() body: UpdateMenuItem,
  ) {
    return this.catalogService.updateItem(user, itemId, body);
  }

  @Post('items/:itemId/availability')
  async updateAvailability(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId') itemId: string,
    @Body() body: MenuItemAvailability,
  ) {
    return this.catalogService.updateItemAvailability(user, itemId, body.available);
  }

  @Post('items/:itemId/archive')
  async archiveItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId') itemId: string,
  ) {
    return this.catalogService.archiveItem(user, itemId);
  }

  // 3. Option Groups & Options
  @Post('option-groups')
  async createOptionGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateOptionGroup,
  ) {
    return this.catalogService.createOptionGroup(user, body);
  }

  @Delete('option-groups/:groupId')
  async deleteOptionGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId') groupId: string,
  ) {
    return this.catalogService.deleteOptionGroup(user, groupId);
  }

  @Post('options')
  async createOption(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateOption,
  ) {
    return this.catalogService.createOption(user, body);
  }

  @Delete('options/:optionId')
  async deleteOption(
    @CurrentUser() user: AuthenticatedUser,
    @Param('optionId') optionId: string,
  ) {
    return this.catalogService.deleteOption(user, optionId);
  }
}
