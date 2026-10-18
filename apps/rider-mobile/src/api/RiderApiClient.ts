import { getApiBaseUrl } from '../auth/firebaseClient';
import {
  DeliveryOfferDto,
  RiderActiveTaskDto,
  RiderEarningsSummaryDto,
} from '@localbite/shared-types';

export class RiderApiClient {
  private static async request<T>(
    endpoint: string,
    token: string | null,
    options: RequestInit = {},
  ): Promise<T> {
    const apiBase = getApiBaseUrl();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${apiBase}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      const errorMsg =
        data?.message || data?.error?.message || `Request failed with status ${response.status}`;
      throw new Error(errorMsg);
    }

    return data;
  }

  static async setAvailability(
    token: string | null,
    isAvailable: boolean,
    serviceZoneId?: string,
    coords?: { latitude: number; longitude: number },
  ) {
    return this.request<{
      riderId: string;
      available: boolean;
      serviceZoneId?: string;
      currentLatitude?: number;
      currentLongitude?: number;
    }>('/v1/rider/availability', token, {
      method: 'POST',
      body: JSON.stringify({
        is_available: isAvailable,
        service_zone_id: serviceZoneId,
        latitude: coords?.latitude,
        longitude: coords?.longitude,
      }),
    });
  }

  static async updateLocation(
    token: string | null,
    latitude: number,
    longitude: number,
    accuracy?: number,
    heading?: number,
    speed?: number,
  ) {
    return this.request<{ success: boolean; activeTaskId?: string }>('/v1/rider/location', token, {
      method: 'POST',
      body: JSON.stringify({
        latitude,
        longitude,
        accuracy,
        heading,
        speed,
        timestamp: new Date().toISOString(),
      }),
    });
  }

  static async getOffers(token: string | null): Promise<DeliveryOfferDto[]> {
    const res = await this.request<{ status: string; offers: DeliveryOfferDto[] }>(
      '/v1/rider/offers',
      token,
    );
    return res.offers || [];
  }

  static async acceptOffer(token: string | null, offerId: string): Promise<RiderActiveTaskDto> {
    const res = await this.request<{ status: string; task: RiderActiveTaskDto }>(
      `/v1/rider/offers/${offerId}/accept`,
      token,
      { method: 'POST' },
    );
    return res.task;
  }

  static async declineOffer(token: string | null, offerId: string, reason?: string) {
    return this.request<{ success: boolean; message: string }>(
      `/v1/rider/offers/${offerId}/decline`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ response: 'declined', reason }),
      },
    );
  }

  static async getActiveTask(token: string | null): Promise<RiderActiveTaskDto | null> {
    const res = await this.request<{ status: string; task: RiderActiveTaskDto | null }>(
      '/v1/rider/active-task',
      token,
    );
    return res.task;
  }

  static async arriveAtPickup(token: string | null, taskId: string): Promise<RiderActiveTaskDto> {
    const res = await this.request<{ status: string; task: RiderActiveTaskDto }>(
      `/v1/deliveries/${taskId}/arrived-pickup`,
      token,
      { method: 'POST' },
    );
    return res.task;
  }

  static async verifyPickup(
    token: string | null,
    taskId: string,
    pickupCode: string,
  ): Promise<RiderActiveTaskDto> {
    const res = await this.request<{ status: string; task: RiderActiveTaskDto }>(
      `/v1/deliveries/${taskId}/verify-pickup`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ pickup_code: pickupCode }),
      },
    );
    return res.task;
  }

  static async arriveAtDestination(
    token: string | null,
    taskId: string,
  ): Promise<RiderActiveTaskDto> {
    const res = await this.request<{ status: string; task: RiderActiveTaskDto }>(
      `/v1/deliveries/${taskId}/arrived-destination`,
      token,
      { method: 'POST' },
    );
    return res.task;
  }

  static async verifyDelivery(
    token: string | null,
    taskId: string,
    dropoffOtp: string,
  ): Promise<RiderActiveTaskDto> {
    const res = await this.request<{ status: string; task: RiderActiveTaskDto }>(
      `/v1/deliveries/${taskId}/verify-delivery`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ dropoff_otp: dropoffOtp }),
      },
    );
    return res.task;
  }

  static async reportIssue(
    token: string | null,
    taskId: string,
    issueType: string,
    description: string,
  ) {
    return this.request<{ status: string; issueId: string; message: string }>(
      `/v1/deliveries/${taskId}/report-issue`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ issue_type: issueType, description }),
      },
    );
  }

  static async getHistory(token: string | null) {
    const res = await this.request<{ status: string; deliveries: any[] }>(
      '/v1/rider/history',
      token,
    );
    return res.deliveries || [];
  }

  static async getEarnings(token: string | null): Promise<RiderEarningsSummaryDto> {
    const res = await this.request<{ status: string; earnings: RiderEarningsSummaryDto }>(
      '/v1/rider/earnings',
      token,
    );
    return res.earnings;
  }

  static async getPayouts(token: string | null) {
    const res = await this.request<{ status: string; payouts: any[] }>(
      '/v1/rider/payouts',
      token,
    );
    return res.payouts || [];
  }
}
