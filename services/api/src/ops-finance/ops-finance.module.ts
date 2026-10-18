import { Module } from '@nestjs/common';
import { OpsFinanceService } from './ops-finance.service';
import { OpsFinanceController } from './ops-finance.controller';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [OpsFinanceController],
  providers: [OpsFinanceService],
  exports: [OpsFinanceService],
})
export class OpsFinanceModule {}
