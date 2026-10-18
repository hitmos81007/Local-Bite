import { Module } from '@nestjs/common';
import { PromotionsService } from './promotions.service';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [DatabaseModule],
  providers: [PromotionsService],
  exports: [PromotionsService],
})
export class PromotionsModule {}
