import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { WebhooksController } from './webhooks.controller';
import { PaymentsService } from './payments.service';
import { RazorpayAdapter } from './razorpay.adapter';
import { LedgerService } from '../database/ledger.service';

@Module({
  controllers: [PaymentsController, WebhooksController],
  providers: [PaymentsService, RazorpayAdapter, LedgerService],
  exports: [PaymentsService, RazorpayAdapter],
})
export class PaymentsModule {}
