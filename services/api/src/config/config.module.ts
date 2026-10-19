import { Module, Global } from '@nestjs/common';
import { FinancialSafetyService } from './financial-safety.service';

@Global()
@Module({
  providers: [FinancialSafetyService],
  exports: [FinancialSafetyService],
})
export class ConfigModule {}
