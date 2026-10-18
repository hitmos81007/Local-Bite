import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { DeliveryService } from './delivery.service';
import { RoutingService } from './routing/routing.service';
import { RiderDeliveryController } from './controllers/rider-delivery.controller';
import { DeliveriesController } from './controllers/deliveries.controller';
import { CustomerTrackingController } from './controllers/customer-tracking.controller';
import { AdminDispatchController } from './controllers/admin-dispatch.controller';

@Module({
  imports: [DatabaseModule, RealtimeModule],
  controllers: [
    RiderDeliveryController,
    DeliveriesController,
    CustomerTrackingController,
    AdminDispatchController,
  ],
  providers: [DeliveryService, RoutingService],
  exports: [DeliveryService, RoutingService],
})
export class DeliveryModule {}
