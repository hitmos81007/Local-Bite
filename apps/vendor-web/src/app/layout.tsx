import React from 'react';

export const metadata = {
  title: 'LocalBite Vendor Portal',
  description: 'Manage your street-food stall orders, preparation, and menu on LocalBite',
};

import { VendorAuthProvider } from '../auth/VendorAuthContext';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          padding: 0,
          fontFamily: 'system-ui, sans-serif',
          backgroundColor: '#FFFCF7',
        }}
      >
        <VendorAuthProvider>{children}</VendorAuthProvider>
      </body>
    </html>
  );
}
