import { Module } from '@nestjs/common';
import { PublicCatalogService } from './public-catalog.service';
import { PublicCatalogController } from './public-catalog.controller';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [DatabaseModule],
  controllers: [PublicCatalogController],
  providers: [PublicCatalogService],
  exports: [PublicCatalogService],
})
export class PublicCatalogModule {}
