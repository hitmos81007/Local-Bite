import { Controller, Get, Query } from '@nestjs/common';
import { LocationsService } from './locations.service';
import { ServiceabilityQuerySchema } from '@localbite/shared-validation';

@Controller()
export class LocationsController {
  constructor(private readonly locationsService: LocationsService) {}

  @Get('v1/locations/serviceability')
  async checkServiceability(
    @Query('lat') rawLat: string,
    @Query('lng') rawLng: string,
  ) {
    const parsed = ServiceabilityQuerySchema.parse({
      lat: rawLat,
      lng: rawLng,
    });
    return this.locationsService.checkServiceability(parsed.lat, parsed.lng);
  }

  @Get('v1/locations/pilot-areas')
  getPilotAreas() {
    return this.locationsService.getPilotAreas();
  }

  @Get('v1/config/public')
  getPublicConfig() {
    return this.locationsService.getPublicConfig();
  }
}
