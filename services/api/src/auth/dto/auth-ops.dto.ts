export interface UpdateProfileDto {
  display_name: string;
  email?: string;
  locale?: string;
}

export interface VendorInviteDto {
  vendor_id: string;
  email: string;
  role: 'manager' | 'staff';
}

export interface AcceptVendorInviteDto {
  token: string;
}

export interface RiderReviewDto {
  status: 'approved' | 'suspended' | 'rejected';
  reason: string;
}

export interface UserStatusUpdateDto {
  status: 'active' | 'suspended' | 'closed';
  reason: string;
}
