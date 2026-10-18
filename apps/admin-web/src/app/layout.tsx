import React from 'react';
import { AdminAuthProvider } from '../auth/AdminAuthContext';

export const metadata = {
  title: 'LocalBite Admin & Operations',
  description: 'Operations dispatch board, compliance moderation, and platform security',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          padding: 0,
          fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
          backgroundColor: '#F8F9FA',
          color: '#1B2420',
        }}
      >
        <AdminAuthProvider>{children}</AdminAuthProvider>
      </body>
    </html>
  );
}
