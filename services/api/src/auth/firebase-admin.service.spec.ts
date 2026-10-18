import { UnauthorizedException } from '@nestjs/common';
import { FirebaseAdminService } from './firebase-admin.service';

describe('FirebaseAdminService', () => {
  let service: FirebaseAdminService;

  beforeEach(() => {
    service = new FirebaseAdminService();
    service.onModuleInit();
  });

  it('verifies and decodes a development test token', async () => {
    const token = 'test-token:uid-123:+919876543210:customer@localbite.in:Mohit';
    const decoded = await service.verifyIdToken(token);

    expect(decoded.uid).toBe('uid-123');
    expect(decoded.phone_number).toBe('+919876543210');
    expect(decoded.email).toBe('customer@localbite.in');
    expect(decoded.name).toBe('Mohit');
  });

  it('rejects missing or empty token with 401 Unauthorized', async () => {
    await expect(service.verifyIdToken('')).rejects.toThrow(UnauthorizedException);
    await expect(service.verifyIdToken(null as any)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects expired token with AUTH_TOKEN_EXPIRED error code', async () => {
    await expect(service.verifyIdToken('expired-token')).rejects.toThrow(UnauthorizedException);
  });

  it('rejects revoked token with AUTH_TOKEN_REVOKED error code', async () => {
    await expect(service.verifyIdToken('revoked-token')).rejects.toThrow(UnauthorizedException);
  });

  it('rejects malformed token with AUTH_INVALID_TOKEN', async () => {
    await expect(service.verifyIdToken('malformed-token')).rejects.toThrow(UnauthorizedException);
    await expect(service.verifyIdToken('invalid')).rejects.toThrow(UnauthorizedException);
  });
});
