/**
 * LocalBite Customer Mobile API Client
 * Authoritative API client for discovery, search, vendor catalog, and shopping cart.
 */

import {
  CartDto,
  OutletSummaryDto,
  SearchResultsDto,
  ServiceabilityResponseDto,
  PilotAreaDto,
  CustomerOrderTrackingDto,
} from '@localbite/shared-types';
import { AddCartItem, UpdateCartItem } from '@localbite/shared-validation';
import { getApiBaseUrl } from '../auth/firebaseClient';

export interface DiscoverOutletsParams {
  lat?: number;
  lng?: number;
  radius_km?: number;
  search?: string;
  query?: string;
  cuisine?: string;
  veg_only?: boolean;
  open_now?: boolean;
  sort?: 'distance' | 'prep_time' | 'name';
}

export interface SearchCatalogParams {
  search?: string;
  query?: string;
  lat?: number;
  lng?: number;
  radius_km?: number;
  cuisine?: string;
  veg_only?: boolean;
  open_now?: boolean;
}

export class CustomerApiClient {
  private static getHeaders(
    idToken?: string | null,
    guestToken?: string | null,
  ): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
    if (guestToken) {
      headers['x-guest-token'] = guestToken;
    }
    return headers;
  }

  static async getPublicConfig() {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/config/public`);
    if (!res.ok) throw new Error('Failed to fetch public configuration');
    return res.json();
  }

  static async getPilotAreas(): Promise<PilotAreaDto[]> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/locations/pilot-areas`);
    if (!res.ok) throw new Error('Failed to fetch pilot areas');
    return res.json();
  }

  static async checkServiceability(lat: number, lng: number): Promise<ServiceabilityResponseDto> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/locations/serviceability?lat=${lat}&lng=${lng}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to check serviceability');
    }
    return res.json();
  }

  static async discoverOutlets(params: DiscoverOutletsParams): Promise<OutletSummaryDto[]> {
    const apiBase = getApiBaseUrl();
    const searchParams = new URLSearchParams();
    if (params.lat !== undefined) searchParams.append('lat', params.lat.toString());
    if (params.lng !== undefined) searchParams.append('lng', params.lng.toString());
    if (params.radius_km !== undefined)
      searchParams.append('radius_km', params.radius_km.toString());
    if (params.search) searchParams.append('search', params.search);
    if (params.query) searchParams.append('query', params.query);
    if (params.cuisine) searchParams.append('cuisine', params.cuisine);
    if (params.veg_only) searchParams.append('veg_only', 'true');
    if (params.open_now) searchParams.append('open_now', 'true');
    if (params.sort) searchParams.append('sort', params.sort);

    const res = await fetch(`${apiBase}/v1/outlets?${searchParams.toString()}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to discover food outlets');
    }
    return res.json();
  }

  static async searchCatalog(params: SearchCatalogParams): Promise<SearchResultsDto> {
    const apiBase = getApiBaseUrl();
    const searchParams = new URLSearchParams();
    if (params.search) searchParams.append('search', params.search);
    if (params.query) searchParams.append('query', params.query);
    if (params.lat !== undefined) searchParams.append('lat', params.lat.toString());
    if (params.lng !== undefined) searchParams.append('lng', params.lng.toString());
    if (params.cuisine) searchParams.append('cuisine', params.cuisine);
    if (params.veg_only) searchParams.append('veg_only', 'true');
    if (params.open_now) searchParams.append('open_now', 'true');

    const res = await fetch(`${apiBase}/v1/search?${searchParams.toString()}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to search catalog');
    }
    return res.json();
  }

  static async getOutlet(outletId: string) {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/outlets/${outletId}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to fetch outlet details');
    }
    return res.json();
  }

  static async getMenu(outletId: string) {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/outlets/${outletId}/menu`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to fetch menu');
    }
    return res.json();
  }

  static async getCart(
    idToken?: string | null,
    guestToken?: string | null,
  ): Promise<CartDto | null> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/cart`, {
      headers: this.getHeaders(idToken, guestToken),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to fetch cart');
    }
    return res.json();
  }

  static async addItem(
    dto: AddCartItem,
    idToken?: string | null,
    guestToken?: string | null,
  ): Promise<CartDto> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/cart/items`, {
      method: 'POST',
      headers: this.getHeaders(idToken, guestToken),
      body: JSON.stringify(dto),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const error: any = new Error(err.error?.message || 'Failed to add item to cart');
      error.code = err.error?.code;
      error.details = err.error?.details;
      error.status = res.status;
      throw error;
    }

    return res.json();
  }

  static async updateItem(
    cartItemId: string,
    dto: UpdateCartItem,
    idToken?: string | null,
    guestToken?: string | null,
  ): Promise<CartDto> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/cart/items/${cartItemId}`, {
      method: 'PATCH',
      headers: this.getHeaders(idToken, guestToken),
      body: JSON.stringify(dto),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to update cart item');
    }

    return res.json();
  }

  static async removeItem(
    cartItemId: string,
    idToken?: string | null,
    guestToken?: string | null,
  ): Promise<CartDto> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/cart/items/${cartItemId}`, {
      method: 'DELETE',
      headers: this.getHeaders(idToken, guestToken),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to remove item from cart');
    }

    return res.json();
  }

  static async replaceOutletCart(
    dto: AddCartItem,
    idToken?: string | null,
    guestToken?: string | null,
  ): Promise<CartDto> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/cart/replace-outlet`, {
      method: 'POST',
      headers: this.getHeaders(idToken, guestToken),
      body: JSON.stringify(dto),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to replace cart');
    }

    return res.json();
  }

  static async validateCart(
    idToken?: string | null,
    guestToken?: string | null,
  ): Promise<{ isValid: boolean; warnings: string[]; cart: CartDto | null }> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/cart/validate`, {
      method: 'POST',
      headers: this.getHeaders(idToken, guestToken),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to validate cart');
    }

    return res.json();
  }

  static async clearCart(
    idToken?: string | null,
    guestToken?: string | null,
  ): Promise<{ success: boolean }> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/cart`, {
      method: 'DELETE',
      headers: this.getHeaders(idToken, guestToken),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to clear cart');
    }

    return res.json();
  }

  static async mergeCart(guestToken: string, idToken: string): Promise<CartDto | null> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/cart/merge`, {
      method: 'POST',
      headers: this.getHeaders(idToken),
      body: JSON.stringify({ guest_token: guestToken }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to merge guest cart');
    }

    return res.json();
  }

  // =========================================================================
  // PHASE 06: ADDRESSES, CHECKOUT, PAYMENTS & ORDERS
  // =========================================================================

  static async getAddresses(idToken: string): Promise<any[]> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/me/addresses`, {
      headers: this.getHeaders(idToken),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to fetch saved addresses');
    }
    return res.json();
  }

  static async createAddress(dto: any, idToken: string): Promise<any> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/me/addresses`, {
      method: 'POST',
      headers: this.getHeaders(idToken),
      body: JSON.stringify(dto),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to save address');
    }
    return res.json();
  }

  static async createCheckoutQuote(
    dto: { address_id: string; promo_code?: string },
    idToken: string,
  ): Promise<any> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/checkout/quote`, {
      method: 'POST',
      headers: this.getHeaders(idToken),
      body: JSON.stringify(dto),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to generate checkout quote');
    }
    return res.json();
  }

  static async getCheckoutQuote(quoteId: string, idToken: string): Promise<any> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/checkout/quotes/${quoteId}`, {
      headers: this.getHeaders(idToken),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to fetch quote details');
    }
    return res.json();
  }

  static async validatePromotion(
    dto: { code: string; outlet_id: string; subtotal_paise: number },
    idToken: string,
  ): Promise<any> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/checkout/promotions/validate`, {
      method: 'POST',
      headers: this.getHeaders(idToken),
      body: JSON.stringify(dto),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to validate promo code');
    }
    return res.json();
  }

  static async initiateCheckout(
    dto: { quote_id: string; idempotency_key: string },
    idToken: string,
  ): Promise<any> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/checkout/initiate`, {
      method: 'POST',
      headers: this.getHeaders(idToken),
      body: JSON.stringify(dto),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to initiate payment');
    }
    return res.json();
  }

  static async verifyPayment(
    dto: {
      payment_attempt_id: string;
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    },
    idToken: string,
  ): Promise<any> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/payments/verify`, {
      method: 'POST',
      headers: this.getHeaders(idToken),
      body: JSON.stringify(dto),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Payment verification failed');
    }
    return res.json();
  }

  static async getPaymentStatus(paymentAttemptId: string, idToken: string): Promise<any> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/payments/${paymentAttemptId}/status`, {
      headers: this.getHeaders(idToken),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to get payment status');
    }
    return res.json();
  }

  static async getOrders(idToken: string): Promise<any> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/orders`, {
      headers: this.getHeaders(idToken),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to fetch customer orders');
    }
    return res.json();
  }

  static async getOrderDetails(orderId: string, idToken: string): Promise<any> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/orders/${orderId}`, {
      headers: this.getHeaders(idToken),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to fetch order details');
    }
    return res.json();
  }

  static async getOrderTracking(
    orderId: string,
    idToken: string,
  ): Promise<CustomerOrderTrackingDto> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/orders/${orderId}/tracking`, {
      headers: this.getHeaders(idToken),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || 'Failed to fetch live order tracking');
    }
    return res.json();
  }

  static async requestOrderCancellation(
    orderId: string,
    reason: string,
    idToken: string,
  ): Promise<any> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/orders/${orderId}/cancel-requests`, {
      method: 'POST',
      headers: this.getHeaders(idToken),
      body: JSON.stringify({ reason }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || err.error?.message || 'Failed to request order cancellation');
    }
    return res.json();
  }

  static async createSupportTicket(
    orderId: string,
    category: string,
    description: string,
    priority: string,
    idToken: string,
  ): Promise<any> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/orders/${orderId}/support-tickets`, {
      method: 'POST',
      headers: this.getHeaders(idToken),
      body: JSON.stringify({ category, description, priority }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || err.error?.message || 'Failed to create support ticket');
    }
    return res.json();
  }

  static async getOrderRefunds(orderId: string, idToken: string): Promise<any[]> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/v1/orders/${orderId}/refunds`, {
      headers: this.getHeaders(idToken),
    });
    if (!res.ok) {
      return [];
    }
    return res.json();
  }
}
