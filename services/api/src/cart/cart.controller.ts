import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Headers,
  UseGuards,
} from '@nestjs/common';
import { CartService } from './cart.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { Public } from '../auth/decorators/public.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthenticatedUser } from '@localbite/shared-types';
import {
  AddCartItemSchema,
  UpdateCartItemSchema,
  ReplaceCartOutletSchema,
  MergeCartSchema,
} from '@localbite/shared-validation';

@Controller('v1/cart')
@UseGuards(FirebaseAuthGuard)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @Public()
  async getCart(
    @CurrentUser() user?: AuthenticatedUser,
    @Headers('x-guest-token') guestToken?: string,
  ) {
    const userId = user ? user.id : null;
    return this.cartService.getActiveCart(userId, guestToken);
  }

  @Post('items')
  @Public()
  async addItem(
    @Body() body: unknown,
    @CurrentUser() user?: AuthenticatedUser,
    @Headers('x-guest-token') guestToken?: string,
  ) {
    const dto = AddCartItemSchema.parse(body);
    const userId = user ? user.id : null;
    return this.cartService.addItem(dto, userId, guestToken);
  }

  @Patch('items/:cartItemId')
  @Public()
  async updateItem(
    @Param('cartItemId') cartItemId: string,
    @Body() body: unknown,
    @CurrentUser() user?: AuthenticatedUser,
    @Headers('x-guest-token') guestToken?: string,
  ) {
    const dto = UpdateCartItemSchema.parse(body);
    const userId = user ? user.id : null;
    return this.cartService.updateItem(cartItemId, dto, userId, guestToken);
  }

  @Delete('items/:cartItemId')
  @Public()
  async removeItem(
    @Param('cartItemId') cartItemId: string,
    @CurrentUser() user?: AuthenticatedUser,
    @Headers('x-guest-token') guestToken?: string,
  ) {
    const userId = user ? user.id : null;
    return this.cartService.removeItem(cartItemId, userId, guestToken);
  }

  @Post('replace-outlet')
  @Public()
  async replaceOutletCart(
    @Body() body: unknown,
    @CurrentUser() user?: AuthenticatedUser,
    @Headers('x-guest-token') guestToken?: string,
  ) {
    const dto = ReplaceCartOutletSchema.parse(body);
    const userId = user ? user.id : null;
    return this.cartService.replaceOutletCart(dto, userId, guestToken);
  }

  @Post('validate')
  @Public()
  async validateCart(
    @CurrentUser() user?: AuthenticatedUser,
    @Headers('x-guest-token') guestToken?: string,
  ) {
    const userId = user ? user.id : null;
    return this.cartService.validateCart(userId, guestToken);
  }

  @Delete()
  @Public()
  async clearCart(
    @CurrentUser() user?: AuthenticatedUser,
    @Headers('x-guest-token') guestToken?: string,
  ) {
    const userId = user ? user.id : null;
    return this.cartService.clearCart(userId, guestToken);
  }

  @Post('merge')
  async mergeGuestCart(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ) {
    const parsed = MergeCartSchema.parse(body);
    return this.cartService.mergeGuestCart(user.id, parsed.guest_token);
  }
}
