/**
 * Chat Module — booking-scoped 1:1 conversations between patient & provider.
 * Strict ACL: only the patient who owns the booking + the assigned provider
 * (or admin) can read/write messages. Threads are auto-created on demand.
 */
import { Module, Controller, Get, Post, Param, Body, UseGuards, ForbiddenException, BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel, MongooseModule, Prop, Schema as NSchema, SchemaFactory } from '@nestjs/mongoose';
import { Model, Document } from 'mongoose';
import { v4 as uuid } from 'uuid';
import { JwtAuthGuard, CurrentUser } from '../../common/auth.guard';
import { OrderSchema } from '../../schemas/order.schema';
import { LabBookingSchema } from '../../schemas/lab.schema';
import { RadiologyBookingSchema } from '../../schemas/radiology.schema';
import { HomeCareBookingSchema } from '../../schemas/home-care.schema';
import { AppointmentSchema, Appointment } from '../../schemas/appointment.schema';
import { EventBusService } from '../events/event-bus.service';
import { EventsModule } from '../events/events.module';

@NSchema({ timestamps: true, collection: 'chat_threads' })
export class ChatThread {
  @Prop({ default: () => uuid() }) id: string;
  @Prop({ required: true, index: true }) booking_kind: string;
  @Prop({ required: true, index: true }) booking_id: string;
  @Prop({ required: true, index: true }) patient_id: string;
  @Prop({ index: true }) provider_id?: string;
  @Prop({ default: 0 }) unread_patient: number;
  @Prop({ default: 0 }) unread_provider: number;
  @Prop() last_message?: string;
  @Prop() last_message_at?: Date;
}
export type ChatThreadDocument = ChatThread & Document;
export const ChatThreadSchema = SchemaFactory.createForClass(ChatThread);
ChatThreadSchema.index({ booking_kind: 1, booking_id: 1 }, { unique: true });

@NSchema({ timestamps: true, collection: 'chat_messages' })
export class ChatMessage {
  @Prop({ default: () => uuid() }) id: string;
  @Prop({ required: true, index: true }) thread_id: string;
  @Prop({ required: true }) sender_id: string;
  @Prop({ required: true }) sender_role: 'patient' | 'provider' | 'admin' | 'system';
  @Prop({ required: true }) body: string;
  @Prop({ default: 'text' }) kind: 'text' | 'image' | 'voice' | 'attachment';
  @Prop() attachment_url?: string;
  @Prop() attachment_mime?: string;
  @Prop({ default: false }) read: boolean;
}
export type ChatMessageDocument = ChatMessage & Document;
export const ChatMessageSchema = SchemaFactory.createForClass(ChatMessage);

@Injectable()
export class ChatService {
  constructor(
    @InjectModel('ChatThread') private threads: Model<ChatThreadDocument>,
    @InjectModel('ChatMessage') private msgs: Model<ChatMessageDocument>,
    @InjectModel('Order') private orders: Model<any>,
    @InjectModel('LabBooking') private labs: Model<any>,
    @InjectModel('RadiologyBooking') private rads: Model<any>,
    @InjectModel('HomeCareBooking') private home: Model<any>,
    @InjectModel(Appointment.name) private appts: Model<any>,
    private bus: EventBusService,
  ) {}

  private async loadBooking(kind: string, id: string) {
    if (kind === 'pharmacy' || kind === 'order') return this.orders.findOne({ id }).lean();
    if (kind === 'lab') return this.labs.findOne({ id }).lean();
    if (kind === 'radiology') return this.rads.findOne({ id }).lean();
    if (kind === 'nursing' || kind === 'home_care') return this.home.findOne({ id }).lean();
    if (kind === 'consultation' || kind === 'appointment') return this.appts.findOne({ id }).lean();
    return null;
  }

  private providerIdFromBooking(kind: string, b: any): string | undefined {
    if (!b) return undefined;
    if (kind === 'pharmacy') return b.pharmacy_id;
    if (kind === 'consultation' || kind === 'appointment') return b.doctor_user_id || b.provider_account_id;
    return b.provider_account_id;
  }

  private async assertAccess(user: any, kind: string, bookingId: string) {
    const b: any = await this.loadBooking(kind, bookingId);
    if (!b) throw new NotFoundException('booking_not_found');
    const providerId = this.providerIdFromBooking(kind, b);
    const isPatient = b.patient_id === user.id;
    const isProvider = providerId && providerId === user.id;
    const isAdmin = user.role === 'admin';
    if (!isPatient && !isProvider && !isAdmin) throw new ForbiddenException('not_participant');
    return { booking: b, providerId };
  }

  private senderRole(user: any, patientId: string, providerId?: string): 'patient' | 'provider' | 'admin' {
    if (user.id === patientId) return 'patient';
    if (providerId && user.id === providerId) return 'provider';
    return 'admin';
  }

  async getOrCreateThread(user: any, kind: string, bookingId: string) {
    const { booking, providerId } = await this.assertAccess(user, kind, bookingId);
    let t = await this.threads.findOne({ booking_kind: kind, booking_id: bookingId });
    if (!t) {
      t = await this.threads.create({
        booking_kind: kind,
        booking_id: bookingId,
        patient_id: booking.patient_id,
        provider_id: providerId || undefined,
      });
    } else if (providerId && !t.provider_id) {
      t.provider_id = providerId;
      await t.save();
    }
    return t.toObject();
  }

  async listMessages(user: any, kind: string, bookingId: string, limit = 100) {
    const t = await this.getOrCreateThread(user, kind, bookingId);
    const items = await this.msgs.find({ thread_id: t.id }, { _id: 0, __v: 0 }).sort({ createdAt: 1 }).limit(limit).lean();
    // Mark messages READ for the viewer
    const myRole = this.senderRole(user, t.patient_id, t.provider_id);
    const unreadField = myRole === 'patient' ? 'unread_patient' : 'unread_provider';
    await this.threads.updateOne({ id: t.id }, { $set: { [unreadField]: 0 } });
    await this.msgs.updateMany({ thread_id: t.id, sender_id: { $ne: user.id }, read: false }, { $set: { read: true } });
    return { thread: t, messages: items };
  }

  async sendMessage(user: any, kind: string, bookingId: string, body: { body?: string; kind?: string; attachment_url?: string; attachment_mime?: string }) {
    if (!body?.body?.trim() && !body?.attachment_url) throw new BadRequestException('empty_message');
    const t = await this.getOrCreateThread(user, kind, bookingId);
    const role = this.senderRole(user, t.patient_id, t.provider_id);
    const msg = await this.msgs.create({
      thread_id: t.id,
      sender_id: user.id,
      sender_role: role,
      body: body.body?.trim() || '',
      kind: (body.kind as any) || (body.attachment_url ? 'attachment' : 'text'),
      attachment_url: body.attachment_url,
      attachment_mime: body.attachment_mime,
    });
    const unreadField = role === 'patient' ? 'unread_provider' : 'unread_patient';
    await this.threads.updateOne({ id: t.id }, {
      $set: { last_message: (body.body || '[مرفق]').slice(0, 120), last_message_at: new Date() },
      $inc: { [unreadField]: 1 },
    });
    this.bus.emit({
      type: 'chat.message_sent',
      entity_type: 'chat_message',
      entity_id: msg.id,
      actor_account_id: user.id,
      actor_role: role,
      patient_id: t.patient_id,
      provider_id: t.provider_id,
      meta: { thread_id: t.id, booking_kind: kind, booking_id: bookingId, body: (body.body || '').slice(0, 120), kind: msg.kind, sender_role: role, sender_id: user.id, msg_id: msg.id, created_at: new Date() },
    } as any).catch(() => null);
    return msg.toObject();
  }

  async myThreads(user: any) {
    const filter: any = user.role === 'admin' ? {} : { $or: [{ patient_id: user.id }, { provider_id: user.id }] };
    return this.threads.find(filter, { _id: 0, __v: 0 }).sort({ last_message_at: -1, updatedAt: -1 }).limit(60).lean();
  }
}

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private svc: ChatService) {}
  @Get('threads') my(@CurrentUser() u: any) { return this.svc.myThreads(u); }
  @Get('threads/:kind/:bookingId') get(@CurrentUser() u: any, @Param('kind') k: string, @Param('bookingId') b: string) { return this.svc.getOrCreateThread(u, k, b); }
  @Get('threads/:kind/:bookingId/messages') list(@CurrentUser() u: any, @Param('kind') k: string, @Param('bookingId') b: string) { return this.svc.listMessages(u, k, b); }
  @Post('threads/:kind/:bookingId/messages') send(@CurrentUser() u: any, @Param('kind') k: string, @Param('bookingId') b: string, @Body() body: any) { return this.svc.sendMessage(u, k, b, body || {}); }
}

@Module({
  imports: [
    EventsModule,
    MongooseModule.forFeature([
      { name: 'ChatThread', schema: ChatThreadSchema },
      { name: 'ChatMessage', schema: ChatMessageSchema },
      { name: 'Order', schema: OrderSchema },
      { name: 'LabBooking', schema: LabBookingSchema },
      { name: 'RadiologyBooking', schema: RadiologyBookingSchema },
      { name: 'HomeCareBooking', schema: HomeCareBookingSchema },
      { name: Appointment.name, schema: AppointmentSchema },
    ]),
  ],
  controllers: [ChatController],
  providers: [ChatService],
  exports: [ChatService],
})
export class ChatModule {}
