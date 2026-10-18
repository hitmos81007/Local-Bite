import { Injectable, Logger } from '@nestjs/common';
import { Subject, Observable, filter, map } from 'rxjs';
import { RealtimeOrderEvent } from '@localbite/shared-types';

export interface SseMessageEvent {
  data: string | object;
  id?: string;
  type?: string;
  retry?: number;
}

@Injectable()
export class RealtimeService {
  private readonly logger = new Logger(RealtimeService.name);
  private readonly eventSubject = new Subject<RealtimeOrderEvent>();

  /**
   * Broadcasts an authoritative order lifecycle event to the internal event bus.
   */
  emitOrderEvent(event: RealtimeOrderEvent): void {
    this.logger.log(
      `[Realtime] Emitting event ${event.eventType} for Order ${event.publicOrderNo} (Outlet: ${event.outletId})`,
    );
    this.eventSubject.next(event);
  }

  /**
   * Returns an Observable stream filtered for a specific outlet.
   */
  getOutletEventStream(outletId: string): Observable<SseMessageEvent> {
    return this.eventSubject.asObservable().pipe(
      filter((event) => event.outletId === outletId),
      map((event) => ({
        id: event.eventId,
        type: event.eventType,
        data: event,
        retry: 5000,
      })),
    );
  }

  /**
   * Returns an Observable stream filtered for a specific order (for customer tracking).
   */
  getOrderEventStream(orderId: string): Observable<SseMessageEvent> {
    return this.eventSubject.asObservable().pipe(
      filter((event) => event.orderId === orderId),
      map((event) => ({
        id: event.eventId,
        type: event.eventType,
        data: event,
        retry: 5000,
      })),
    );
  }
}
