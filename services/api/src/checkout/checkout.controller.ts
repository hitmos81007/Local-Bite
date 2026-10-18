import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { CheckoutService } from './checkout.service';
import { PromotionsService } from '../promotions/promotions.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  CreateCheckoutQuoteSchema,
  InitiateCheckoutSchema,
  ValidatePromotionSchema,
} from '@localbite/shared-validation';

@Controller('v1/checkout')
@UseGuards(FirebaseAuthGuard, RolesGuard)
export class CheckoutController {
  constructor(
    private readonly checkoutService: CheckoutService,
    private readonly promotionsService: PromotionsService,
  ) {}

  @Post('quote')
  @HttpCode(HttpStatus.CREATED)
  async createQuote(@Req() req: any, @Body() body: unknown) {
    const parsed = CreateCheckoutQuoteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'Invalid quote request parameters',
        details: parsed.error.format(),
      });
    }

    return this.checkoutService.createQuote(req.user.id, parsed.data);
  }

  @Get('quotes/:quoteId')
  async getQuote(@Req() req: any, @Param('quoteId') quoteId: string) {
    return this.checkoutService.getQuote(req.user.id, quoteId);
  }

  @Post('initiate')
  @HttpCode(HttpStatus.OK)
  async initiateCheckout(@Req() req: any, @Body() body: unknown) {
    const parsed = InitiateCheckoutSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'Invalid checkout initiation parameters',
        details: parsed.error.format(),
      });
    }

    return this.checkoutService.initiateCheckout(req.user.id, parsed.data);
  }

  @Post('promotions/validate')
  @HttpCode(HttpStatus.OK)
  async validatePromotion(@Req() req: any, @Body() body: unknown) {
    const parsed = ValidatePromotionSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'Invalid promotion validation parameters',
        details: parsed.error.format(),
      });
    }

    return this.promotionsService.validatePromotion(
      req.user.id,
      parsed.data.code,
      parsed.data.outletId,
      parsed.data.foodSubtotalPaise,
    );
  }
}
