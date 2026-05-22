import { OnEvent } from '@nestjs/event-emitter';
import { Logger, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit,
  SubscribeMessage, WebSocketGateway, WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { RealtimeService } from './realtime.service';
import { EVENTS } from '../../common/events';

@WebSocketGateway({ cors: { origin: '*' }, namespace: '/' })
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;
  private logger = new Logger('Realtime');

  constructor(private jwt: JwtService, private realtime: RealtimeService) {}

  afterInit(server: Server) {
    this.realtime.setServer(server);
    this.logger.log('WebSocket Gateway initialized');
  }

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token || client.handshake.query?.token;
      if (!token) return; // anonymous allowed for guest preview
      const payload = await this.jwt.verifyAsync(token as string, { secret: process.env.JWT_SECRET });
      (client.data as any).user = payload;
      client.join(`user:${payload.id}`);
      client.join(`role:${payload.role}`);
      this.logger.log(`Client connected: ${payload.id} (${payload.role})`);
    } catch (e) {
      this.logger.warn(`Connection rejected: ${e.message}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const u = (client.data as any)?.user;
    if (u) this.logger.log(`Client disconnected: ${u.id}`);
  }

  @SubscribeMessage('join_channel')
  joinChannel(@ConnectedSocket() client: Socket, @MessageBody() data: { channel: string }) {
    if (data?.channel) client.join(data.channel);
    return { ok: true };
  }

  @SubscribeMessage('leave_channel')
  leaveChannel(@ConnectedSocket() client: Socket, @MessageBody() data: { channel: string }) {
    if (data?.channel) client.leave(data.channel);
    return { ok: true };
  }

  // ============ EVENT FANOUT ============
  // Order events -> patient + pharmacy + admin
  @OnEvent('order.*')
  onOrderEvent(payload: any) {
    if (!payload) return;
    if (payload.patient_id) this.realtime.emitToUser(payload.patient_id, 'order_event', payload);
    if (payload.pharmacy_id) this.realtime.emitToUser(payload.pharmacy_id, 'order_event', payload);
    this.realtime.emitToRole('admin', 'order_event', payload);
  }
  @OnEvent('prescription.*')
  onPrescription(payload: any) {
    if (payload?.patient_id) this.realtime.emitToUser(payload.patient_id, 'prescription_event', payload);
    if (payload?.pharmacy_id) this.realtime.emitToUser(payload.pharmacy_id, 'prescription_event', payload);
    this.realtime.emitToRole('admin', 'prescription_event', payload);
  }
  @OnEvent('emergency.*')
  onEmergency(payload: any) {
    this.realtime.emitToRole('admin', 'emergency_event', payload);
    if (payload?.patient_id) this.realtime.emitToUser(payload.patient_id, 'emergency_event', payload);
  }
  @OnEvent('delivery.*')
  onDelivery(payload: any) {
    if (payload?.order_id) this.realtime.emitToChannel(`delivery:${payload.order_id}`, 'delivery_event', payload);
    this.realtime.emitToRole('admin', 'delivery_event', payload);
  }
  @OnEvent('medication.*')
  onMedication(payload: any) {
    if (payload?.patient_id) this.realtime.emitToUser(payload.patient_id, 'medication_event', payload);
  }
  @OnEvent('notification.created')
  onNotif(payload: any) {
    if (payload?.user_id) this.realtime.emitToUser(payload.user_id, 'notification', payload);
    if (payload?.role) this.realtime.emitToRole(payload.role, 'notification', payload);
  }
  @OnEvent('medicine.*')
  onMedicine(payload: any) {
    this.realtime.emitToRole('admin', 'medicine_event', payload);
  }
  // Appointments → fan out to patient + doctor + admin
  @OnEvent('appointment.*')
  onAppointment(payload: any) {
    if (!payload) return;
    if (payload.patient_id) this.realtime.emitToUser(payload.patient_id, 'appointment_event', payload);
    if (payload.doctor_user_id) this.realtime.emitToUser(payload.doctor_user_id, 'appointment_event', payload);
    this.realtime.emitToRole('admin', 'appointment_event', payload);
  }
  // Chat messages → fan out to both participants
  @OnEvent('chat.*')
  onChat(payload: any) {
    if (!payload) return;
    if (payload.patient_id) this.realtime.emitToUser(payload.patient_id, 'chat_event', payload);
    if (payload.provider_id) this.realtime.emitToUser(payload.provider_id, 'chat_event', payload);
  }
  // Provider request lifecycle → patient + provider
  @OnEvent('provider.request.*')
  onProviderRequest(payload: any) {
    if (!payload) return;
    if (payload.patient_id) this.realtime.emitToUser(payload.patient_id, 'request_event', payload);
    if (payload.provider_account_id) this.realtime.emitToUser(payload.provider_account_id, 'request_event', payload);
    this.realtime.emitToRole('admin', 'request_event', payload);
  }
}
