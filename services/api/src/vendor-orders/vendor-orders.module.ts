import { Module } from '@nestjs/common';
import { VendorOrdersService } from './vendor-orders.service';
import { VendorOrdersController } from './vendor-orders.controller';
import { AdminOrdersController } from './admin-orders.controller';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { RealtimeModule } from '../realtime/realtime.module';

@Module({
  imports: [DatabaseModule, AuthModule, RealtimeModule],
  controllers: [VendorOrdersController, AdminOrdersController],
  providers: [VendorOrdersService],
  exports: [VendorOrdersService],
})
export class VendorOrdersModule {}
