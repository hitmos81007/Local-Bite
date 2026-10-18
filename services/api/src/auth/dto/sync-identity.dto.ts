export interface SyncIdentityDto {
  phone_e164?: string;
  email?: string;
  display_name?: string;
  role_hint?: 'customer' | 'rider';
}
