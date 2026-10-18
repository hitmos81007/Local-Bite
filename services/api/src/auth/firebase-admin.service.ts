import { Injectable, Logger, OnModuleInit, UnauthorizedException } from '@nestjs/common';

export interface DecodedFirebaseToken {
  uid: string;
  phone_number?: string | null;
  email?: string | null;
  name?: string | null;
}

@Injectable()
export class FirebaseAdminService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseAdminService.name);
  private firebaseApp: any = null;
  private isConfigured = false;
  private authModule: any = null;

  onModuleInit() {
    this.initializeFirebase();
  }

  private initializeFirebase() {
    const projectId = process.env.FIREBASE_PROJECT_ID || 'localbite-dev';
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

    if (clientEmail && privateKey && !privateKey.includes('...')) {
      try {
        const { initializeApp, getApps, cert } = require('firebase-admin/app');
        this.authModule = require('firebase-admin/auth');

        const apps = getApps();
        if (apps.length > 0) {
          this.firebaseApp = apps[0];
        } else {
          this.firebaseApp = initializeApp({
            credential: cert({
              projectId,
              clientEmail,
              privateKey,
            }),
          });
        }
        this.isConfigured = true;
        this.logger.log(`Firebase Admin SDK successfully initialized for project: ${projectId}`);
      } catch (err: unknown) {
        this.logger.error(`Failed to initialize Firebase Admin SDK: ${(err as Error).message}`);
        this.isConfigured = false;
      }
    } else {
      if (process.env.NODE_ENV === 'production') {
        throw new Error(
          'CRITICAL SECURITY ERROR: Valid FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY are mandatory in production environment!',
        );
      }
      this.logger.warn(
        `Firebase Admin SDK running in DEVELOPMENT/MOCK mode (live credentials not provided in .env)`,
      );
      this.isConfigured = false;
    }
  }

  /**
   * Verifies a Firebase ID token.
   * Performs cryptographic signature, expiration, issuer, and audience validation.
   */
  async verifyIdToken(idToken: string): Promise<DecodedFirebaseToken> {
    if (!idToken || typeof idToken !== 'string') {
      throw new UnauthorizedException('Authentication token is required');
    }

    // In non-production environments, support test tokens for unit/integration tests
    if (process.env.NODE_ENV !== 'production' && idToken.startsWith('test-token:')) {
      return this.decodeDevelopmentTestToken(idToken);
    }

    if (!this.isConfigured || !this.firebaseApp || !this.authModule) {
      if (process.env.NODE_ENV === 'production') {
        throw new UnauthorizedException('Firebase authentication is not configured in production');
      }
      // In dev with mock token format
      return this.decodeDevelopmentTestToken(idToken);
    }

    try {
      const decoded = await this.authModule.getAuth(this.firebaseApp).verifyIdToken(idToken, true);
      return {
        uid: decoded.uid,
        phone_number: decoded.phone_number || null,
        email: decoded.email || null,
        name: decoded.name || null,
      };
    } catch (error: unknown) {
      const err = error as { code?: string; message?: string };
      this.logger.warn(`Firebase token verification failed: ${err.message || 'Unknown error'}`);

      if (err.code === 'auth/id-token-expired') {
        throw new UnauthorizedException({
          code: 'AUTH_TOKEN_EXPIRED',
          message: 'Authentication token has expired. Please refresh your session.',
        });
      }
      if (err.code === 'auth/id-token-revoked') {
        throw new UnauthorizedException({
          code: 'AUTH_TOKEN_REVOKED',
          message: 'Authentication token was revoked.',
        });
      }
      throw new UnauthorizedException({
        code: 'AUTH_INVALID_TOKEN',
        message: 'Invalid or forged authentication token.',
      });
    }
  }

  /**
   * Parse test tokens in dev/test mode.
   * Format: test-token:uid[:phone[:email[:displayName]]]
   */
  private decodeDevelopmentTestToken(token: string): DecodedFirebaseToken {
    if (token === 'expired-token') {
      throw new UnauthorizedException({
        code: 'AUTH_TOKEN_EXPIRED',
        message: 'Authentication token has expired.',
      });
    }
    if (token === 'revoked-token') {
      throw new UnauthorizedException({
        code: 'AUTH_TOKEN_REVOKED',
        message: 'Authentication token was revoked.',
      });
    }
    if (token === 'malformed-token' || token === 'invalid') {
      throw new UnauthorizedException({
        code: 'AUTH_INVALID_TOKEN',
        message: 'Invalid or forged authentication token.',
      });
    }

    const cleaned = token.startsWith('test-token:') ? token.substring('test-token:'.length) : token;
    const parts = cleaned.split(':');
    const uid = parts[0] || 'dev-test-uid';
    const phone = parts[1] || '+919876543210';
    const email = parts[2] || `${uid}@localbite.in`;
    const name = parts[3] || 'Test User';

    return {
      uid,
      phone_number: phone,
      email,
      name,
    };
  }

  getIsConfigured(): boolean {
    return this.isConfigured;
  }
}
