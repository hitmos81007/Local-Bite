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
import { PaymentsService } from './payments.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { VerifyPaymentSchema } from '@localbite/shared-validation';

@Controller('v1/payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('verify')
  @UseGuards(FirebaseAuthGuard, RolesGuard)
  @HttpCode(HttpStatus.OK)
  async verifyPayment(@Req() req: any, @Body() body: unknown) {
    const parsed = VerifyPaymentSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'Invalid payment verification parameters',
        details: parsed.error.format(),
      });
    }

    return this.paymentsService.verifyPayment(req.user.id, parsed.data);
  }

  @Get(':paymentAttemptId/status')
  @UseGuards(FirebaseAuthGuard, RolesGuard)
  async getPaymentStatus(
    @Req() req: any,
    @Param('paymentAttemptId') paymentAttemptId: string,
  ) {
    return this.paymentsService.getPaymentStatus(
      req.user.id,
      paymentAttemptId,
    );
  }
}
