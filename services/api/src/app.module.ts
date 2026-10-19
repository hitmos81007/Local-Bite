import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { DatabaseModule } from './database/database.module';
import { ConfigModule } from './config/config.module';
import { AuthModule } from './auth/auth.module';
import { MediaModule } from './media/media.module';
import { VendorModule } from './vendor/vendor.module';
import { CatalogModule } from './catalog/catalog.module';
import { PublicCatalogModule } from './public-catalog/public-catalog.module';
import { LocationsModule } from './locations/locations.module';
import { CartModule } from './cart/cart.module';
import { AddressesModule } from './addresses/addresses.module';
import { PricingModule } from './pricing/pricing.module';
import { PromotionsModule } from './promotions/promotions.module';
import { PaymentsModule } from './payments/payments.module';
import { CheckoutModule } from './checkout/checkout.module';
import { OrdersModule } from './orders/orders.module';
import { RealtimeModule } from './realtime/realtime.module';
import { VendorOrdersModule } from './vendor-orders/vendor-orders.module';
import { DeliveryModule } from './delivery/delivery.module';
import { FeatureFlagsModule } from './feature-flags/feature-flags.module';
import { SupportModule } from './support/support.module';
import { RefundsModule } from './refunds/refunds.module';
import { SettlementsModule } from './settlements/settlements.module';
import { PayoutsModule } from './payouts/payouts.module';
import { ReconciliationModule } from './reconciliation/reconciliation.module';
import { OpsFinanceModule } from './ops-finance/ops-finance.module';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    AuthModule,
    MediaModule,
    VendorModule,
    CatalogModule,
    PublicCatalogModule,
    LocationsModule,
    CartModule,
    AddressesModule,
    PricingModule,
    PromotionsModule,
    PaymentsModule,
    CheckoutModule,
    OrdersModule,
    RealtimeModule,
    VendorOrdersModule,
    DeliveryModule,
    FeatureFlagsModule,
    SupportModule,
    RefundsModule,
    SettlementsModule,
    PayoutsModule,
    ReconciliationModule,
    OpsFinanceModule,
  ],
  controllers: [HealthController],
  providers: [],
})
export class AppModule {}
