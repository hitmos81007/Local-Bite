import { SetMetadata } from '@nestjs/common';

export const REQUIRE_VENDOR_KEY = 'requireVendor';
export const RequireVendorAccess = () => SetMetadata(REQUIRE_VENDOR_KEY, true);
