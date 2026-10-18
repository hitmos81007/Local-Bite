/**
 * Client-Side Firebase & API Adapter for Customer Mobile
 * Follows 02_TRD_Architecture.md and AGENTS.md:
 * - Never expose backend secrets (FIREBASE_PRIVATE_KEY) to client code.
 * - Only uses public config (EXPO_PUBLIC_FIREBASE_*).
 */

declare const process: any;

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
}

export const getPublicFirebaseConfig = (): FirebaseClientConfig => ({
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'localbite-dev.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'localbite-dev',
});

export const getApiBaseUrl = (): string => {
  return process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000';
};
