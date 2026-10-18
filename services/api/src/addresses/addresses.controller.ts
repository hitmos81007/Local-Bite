import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { AddressesService } from './addresses.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreateAddressSchema, UpdateAddressSchema } from '@localbite/shared-validation';

@Controller('v1/me/addresses')
@UseGuards(FirebaseAuthGuard, RolesGuard)
export class AddressesController {
  constructor(private readonly addressesService: AddressesService) {}

  @Get()
  async getAddresses(@Req() req: any) {
    const userId = req.user.id;
    return this.addressesService.getAddresses(userId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createAddress(@Req() req: any, @Body() body: unknown) {
    const parsed = CreateAddressSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'Invalid address data',
        details: parsed.error.format(),
      });
    }

    const userId = req.user.id;
    return this.addressesService.createAddress(userId, parsed.data);
  }

  @Patch(':id')
  async updateAddress(@Req() req: any, @Param('id') addressId: string, @Body() body: unknown) {
    const parsed = UpdateAddressSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'Invalid address update data',
        details: parsed.error.format(),
      });
    }

    const userId = req.user.id;
    return this.addressesService.updateAddress(userId, addressId, parsed.data);
  }

  @Delete(':id')
  async deleteAddress(@Req() req: any, @Param('id') addressId: string) {
    const userId = req.user.id;
    return this.addressesService.deleteAddress(userId, addressId);
  }
}
