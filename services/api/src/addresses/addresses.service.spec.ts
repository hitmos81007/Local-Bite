import {
  NotFoundException,
} from '@nestjs/common';
import { AddressesService } from './addresses.service';

describe('AddressesService', () => {
  let service: AddressesService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      address: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
      },
      runInTransaction: jest.fn(async (cb) => cb(mockPrisma)),
    };

    service = new AddressesService(mockPrisma);
  });

  describe('createAddress', () => {
    it('automatically sets isDefault: true when customer creates their first address', async () => {
      mockPrisma.address.count.mockResolvedValue(0); // 0 existing addresses
      mockPrisma.address.create.mockResolvedValue({
        id: 'addr-1',
        userId: 'user-1',
        label: 'Home',
        recipientName: 'Mohit',
        line1: '100ft Road',
        city: 'Bengaluru',
        latitude: 12.9716,
        longitude: 77.5946,
        isDefault: true,
        createdAt: new Date(),
      });

      const result = await service.createAddress('user-1', {
        recipient_name: 'Mohit',
        line1: '100ft Road',
        city: 'Bengaluru',
        latitude: 12.9716,
        longitude: 77.5946,
        is_default: false,
      });

      expect(mockPrisma.address.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ isDefault: true }),
        }),
      );
      expect(result.isDefault).toBe(true);
    });

    it('unsets prior default addresses when a new address is marked default', async () => {
      mockPrisma.address.create.mockResolvedValue({
        id: 'addr-2',
        userId: 'user-1',
        label: 'Office',
        recipientName: 'Mohit',
        line1: 'MG Road',
        city: 'Bengaluru',
        latitude: 12.975,
        longitude: 77.6,
        isDefault: true,
        createdAt: new Date(),
      });

      await service.createAddress('user-1', {
        recipient_name: 'Mohit',
        line1: 'MG Road',
        city: 'Bengaluru',
        latitude: 12.975,
        longitude: 77.6,
        is_default: true,
      });

      expect(mockPrisma.address.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', isDefault: true },
        data: { isDefault: false },
      });
    });
  });

  describe('updateAddress', () => {
    it('throws NotFoundException when address does not belong to user', async () => {
      mockPrisma.address.findFirst.mockResolvedValue(null);

      await expect(
        service.updateAddress('user-1', 'addr-other', { line1: 'New Line' }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
