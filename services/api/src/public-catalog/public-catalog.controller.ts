import { Controller, Get, Param, Query } from '@nestjs/common';
import { PublicCatalogService } from './public-catalog.service';

@Controller()
export class PublicCatalogController {
  constructor(private readonly publicCatalogService: PublicCatalogService) {}

  @Get(['v1/public/outlets', 'v1/outlets'])
  async discoverOutlets(
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('radius_km') radiusKm?: string,
    @Query('search') search?: string,
    @Query('query') query?: string,
    @Query('cuisine') cuisine?: string,
    @Query('veg_only') vegOnly?: string,
    @Query('open_now') openNow?: string,
    @Query('sort') sort?: 'distance' | 'prep_time' | 'name',
  ) {
    return this.publicCatalogService.discoverOutlets({
      lat: lat ? parseFloat(lat) : undefined,
      lng: lng ? parseFloat(lng) : undefined,
      radius_km: radiusKm ? parseFloat(radiusKm) : undefined,
      search,
      query,
      cuisine,
      veg_only: vegOnly === 'true' || vegOnly === '1',
      open_now: openNow === 'true' || openNow === '1',
      sort,
    });
  }

  @Get(['v1/public/search', 'v1/search'])
  async searchCatalog(
    @Query('q') q?: string,
    @Query('search') search?: string,
    @Query('query') query?: string,
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('radius_km') radiusKm?: string,
    @Query('cuisine') cuisine?: string,
    @Query('veg_only') vegOnly?: string,
    @Query('open_now') openNow?: string,
  ) {
    return this.publicCatalogService.searchCatalog({
      search: search || query || q,
      lat: lat ? parseFloat(lat) : undefined,
      lng: lng ? parseFloat(lng) : undefined,
      radius_km: radiusKm ? parseFloat(radiusKm) : undefined,
      cuisine,
      veg_only: vegOnly === 'true' || vegOnly === '1',
      open_now: openNow === 'true' || openNow === '1',
    });
  }

  @Get(['v1/public/outlets/:outletId', 'v1/outlets/:outletId'])
  async getOutlet(@Param('outletId') outletId: string) {
    return this.publicCatalogService.getPublicOutlet(outletId);
  }

  @Get(['v1/public/outlets/:outletId/menu', 'v1/outlets/:outletId/menu'])
  async getMenu(@Param('outletId') outletId: string) {
    return this.publicCatalogService.getPublicMenu(outletId);
  }
}
