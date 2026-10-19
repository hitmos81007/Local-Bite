import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateAddress, UpdateAddress } from '@localbite/shared-validation';
import { AddressDto } from '@localbite/shared-types';

@Injectable()
export class AddressesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List all saved addresses for the authenticated customer.
   */
  async getAddresses(userId: string): Promise<AddressDto[]> {
    const addresses = await this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });

    return addresses.map((a) => this.mapToDto(a));
  }

  /**
   * Get a specific address by ID with customer ownership check.
   */
  async getAddress(userId: string, addressId: string): Promise<AddressDto> {
    const address = await this.prisma.address.findUnique({
      where: { id: addressId },
    });

    if (!address) {
      throw new NotFoundException('Delivery address not found');
    }

    if (address.userId !== userId) {
      throw new ForbiddenException('You do not have permission to access this address');
    }

    return this.mapToDto(address);
  }

  /**
   * Create a new delivery address for the authenticated customer.
   */
  async createAddress(userId: string, dto: CreateAddress): Promise<AddressDto> {
    return this.prisma.runInTransaction(async (tx) => {
      // If marked as default, unset other addresses
      if (dto.is_default) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      } else {
        // If this is the user's first address, make it default automatically
        const count = await tx.address.count({ where: { userId } });
        if (count === 0) {
          dto.is_default = true;
        }
      }

      const address = await tx.address.create({
        data: {
          userId,
          label: dto.label || 'Home',
          recipientName: dto.recipient_name,
          phoneE164: dto.phone_e164,
          line1: dto.line1,
          line2: dto.line2,
          landmark: dto.landmark,
          locality: dto.locality,
          city: dto.city || 'Bengaluru',
          postcode: dto.postcode,
          latitude: dto.latitude,
          longitude: dto.longitude,
          serviceNote: dto.service_note,
          isDefault: dto.is_default ?? false,
        },
      });

      return this.mapToDto(address);
    });
  }

  /**
   * Update an existing delivery address with ownership verification.
   */
  async updateAddress(userId: string, addressId: string, dto: UpdateAddress): Promise<AddressDto> {
    return this.prisma.runInTransaction(async (tx) => {
      const existing = await tx.address.findUnique({
        where: { id: addressId },
      });

      if (!existing) {
        throw new NotFoundException('Delivery address not found');
      }

      if (existing.userId !== userId) {
        throw new ForbiddenException('You do not have permission to modify this address');
      }

      if (dto.is_default) {
        await tx.address.updateMany({
          where: { userId, isDefault: true, id: { not: addressId } },
          data: { isDefault: false },
        });
      }

      const updated = await tx.address.update({
        where: { id: addressId },
        data: {
          label: dto.label !== undefined ? dto.label : existing.label,
          recipientName:
            dto.recipient_name !== undefined ? dto.recipient_name : existing.recipientName,
          phoneE164: dto.phone_e164 !== undefined ? dto.phone_e164 : existing.phoneE164,
          line1: dto.line1 !== undefined ? dto.line1 : existing.line1,
          line2: dto.line2 !== undefined ? dto.line2 : existing.line2,
          landmark: dto.landmark !== undefined ? dto.landmark : existing.landmark,
          locality: dto.locality !== undefined ? dto.locality : existing.locality,
          city: dto.city !== undefined ? dto.city : existing.city,
          postcode: dto.postcode !== undefined ? dto.postcode : existing.postcode,
          latitude: dto.latitude !== undefined ? dto.latitude : existing.latitude,
          longitude: dto.longitude !== undefined ? dto.longitude : existing.longitude,
          serviceNote: dto.service_note !== undefined ? dto.service_note : existing.serviceNote,
          isDefault: dto.is_default !== undefined ? dto.is_default : existing.isDefault,
        },
      });

      return this.mapToDto(updated);
    });
  }

  /**
   * Delete an existing delivery address with ownership verification.
   */
  async deleteAddress(userId: string, addressId: string): Promise<{ success: boolean }> {
    const existing = await this.prisma.address.findUnique({
      where: { id: addressId },
    });

    if (!existing) {
      throw new NotFoundException('Delivery address not found');
    }

    if (existing.userId !== userId) {
      throw new ForbiddenException('You do not have permission to delete this address');
    }

    await this.prisma.address.delete({
      where: { id: addressId },
    });

    return { success: true };
  }

  private mapToDto(address: any): AddressDto {
    return {
      id: address.id,
      userId: address.userId,
      label: address.label,
      recipientName: address.recipientName,
      phoneE164: address.phoneE164,
      line1: address.line1,
      line2: address.line2,
      landmark: address.landmark,
      locality: address.locality,
      city: address.city,
      postcode: address.postcode,
      latitude: address.latitude,
      longitude: address.longitude,
      serviceNote: address.serviceNote,
      isDefault: address.isDefault,
      createdAt: address.createdAt.toISOString(),
    };
  }
}
