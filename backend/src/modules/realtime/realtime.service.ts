import { Injectable, Logger } from '@nestjs/common';
import { Server } from 'socket.io';

/**
 * Lightweight pub/sub wrapper that other services use to push to clients.
 * The Gateway sets the server via setServer() at boot.
 */
@Injectable()
export class RealtimeService {
  private logger = new Logger('RealtimeService');
  private server: Server | null = null;

  setServer(s: Server) { this.server = s; }

  emitToUser(userId: string, event: string, data: any) {
    if (!this.server) return;
    this.server.to(`user:${userId}`).emit(event, data);
  }
  emitToRole(role: string, event: string, data: any) {
    if (!this.server) return;
    this.server.to(`role:${role}`).emit(event, data);
  }
  emitToChannel(channel: string, event: string, data: any) {
    if (!this.server) return;
    this.server.to(channel).emit(event, data);
  }
  emitGlobal(event: string, data: any) {
    if (!this.server) return;
    this.server.emit(event, data);
  }
}
