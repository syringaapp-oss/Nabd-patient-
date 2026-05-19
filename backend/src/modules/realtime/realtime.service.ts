import { Injectable, Logger } from '@nestjs/common';
import { Server } from 'socket.io';
import { EventEmitter2 } from '@nestjs/event-emitter';

/**
 * Lightweight pub/sub wrapper that other services use to push to clients.
 * The Gateway sets the server via setServer() at boot.
 *
 * In addition to socket.io, all emissions are mirrored to the local
 * EventEmitter2 bus under `realtime.user` and `realtime.booking` so that
 * SSE listeners (RealtimeSseController) can also forward them to clients.
 */
@Injectable()
export class RealtimeService {
  private logger = new Logger('RealtimeService');
  private server: Server | null = null;
  constructor(private readonly em: EventEmitter2) {}

  setServer(s: Server) { this.server = s; }

  emitToUser(userId: string, event: string, data: any) {
    if (this.server) this.server.to(`user:${userId}`).emit(event, data);
    this.em.emit('realtime.user', { user_id: userId, event, payload: data });
  }
  emitToRole(role: string, event: string, data: any) {
    if (this.server) this.server.to(`role:${role}`).emit(event, data);
  }
  emitToChannel(channel: string, event: string, data: any) {
    if (this.server) this.server.to(channel).emit(event, data);
  }
  emitGlobal(event: string, data: any) {
    if (this.server) this.server.emit(event, data);
  }
  /** Booking-scoped emission so SSE clients tracking that booking receive it. */
  emitToBooking(kind: string, id: string, event: string, data: any) {
    if (this.server) this.server.to(`booking:${kind}:${id}`).emit(event, data);
    this.em.emit('realtime.booking', { kind, id, event, payload: data });
  }
}
