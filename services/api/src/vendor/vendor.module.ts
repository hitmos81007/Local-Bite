import { Module } from '@nestjs/common';
import { VendorService } from './vendor.service';
import { VendorOnboardingController } from './vendor-onboarding.controller';
import { VendorOutletController } from './vendor-outlet.controller';
import { AdminVendorController } from './admin-vendor.controller';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [
    VendorOnboardingController,
    VendorOutletController,
    AdminVendorController,
  ],
  providers: [VendorService],
  exports: [VendorService],
})
export class VendorModule {}
