import { Module, Global } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { DatabaseHealthService } from './database-health.service';
import { GeospatialHelper } from './geospatial.helper';
import { LedgerService } from './ledger.service';

@Global()
@Module({
  providers: [PrismaService, DatabaseHealthService, GeospatialHelper, LedgerService],
  exports: [PrismaService, DatabaseHealthService, GeospatialHelper, LedgerService],
})
export class DatabaseModule {}
