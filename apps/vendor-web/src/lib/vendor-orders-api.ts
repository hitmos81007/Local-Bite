import {
  VendorOrderDto,
  VendorOrderSummaryDto,
  RejectReasonCode,
} from '@localbite/shared-types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export async function fetchOutletOrders(
  token: string,
  outletId: string,
  query?: {
    status?: string;
    search?: string;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  },
): Promise<{
  orders: VendorOrderDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const params = new URLSearchParams();
  if (query?.status) params.set('status', query.status);
  if (query?.search) params.set('search', query.search);
  if (query?.from) params.set('from', query.from);
  if (query?.to) params.set('to', query.to);
  if (query?.page) params.set('page', query.page.toString());
  if (query?.limit) params.set('limit', query.limit.toString());

  const res = await fetch(
    `${API_BASE}/v1/vendor/outlets/${outletId}/orders?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to fetch outlet orders');
  }

  return res.json();
}

export async function fetchOrderDetails(
  token: string,
  orderId: string,
): Promise<VendorOrderDto> {
  const res = await fetch(`${API_BASE}/v1/vendor/orders/${orderId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to fetch order details');
  }

  return res.json();
}

export async function fetchOutletOrderSummary(
  token: string,
  outletId: string,
): Promise<VendorOrderSummaryDto> {
  const res = await fetch(
    `${API_BASE}/v1/vendor/outlets/${outletId}/order-summary`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to fetch outlet summary');
  }

  return res.json();
}

export async function acceptOrder(
  token: string,
  orderId: string,
  prepTimeMinutes: number,
): Promise<VendorOrderDto> {
  const res = await fetch(`${API_BASE}/v1/vendor/orders/${orderId}/accept`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ prepTimeMinutes }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to accept order');
  }

  return res.json();
}

export async function rejectOrder(
  token: string,
  orderId: string,
  reasonCode: RejectReasonCode,
  reason?: string,
): Promise<VendorOrderDto> {
  const res = await fetch(`${API_BASE}/v1/vendor/orders/${orderId}/reject`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ reasonCode, reason }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to reject order');
  }

  return res.json();
}

export async function startPreparing(
  token: string,
  orderId: string,
  note?: string,
): Promise<VendorOrderDto> {
  const res = await fetch(
    `${API_BASE}/v1/vendor/orders/${orderId}/start-preparing`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ note }),
    },
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to start order preparation');
  }

  return res.json();
}

export async function markReadyForPickup(
  token: string,
  orderId: string,
  note?: string,
): Promise<VendorOrderDto> {
  const res = await fetch(`${API_BASE}/v1/vendor/orders/${orderId}/ready`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ note }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to mark order ready for pickup');
  }

  return res.json();
}

export async function toggleAcceptingOrders(
  token: string,
  outletId: string,
  isPaused: boolean,
  reason?: string,
): Promise<{ outletId: string; isPaused: boolean; reason?: string }> {
  const res = await fetch(
    `${API_BASE}/v1/vendor/outlets/${outletId}/accepting-orders`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ is_paused: isPaused, reason }),
    },
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to update accepting orders status');
  }

  return res.json();
}
