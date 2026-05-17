import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { Notification, NotificationDocument } from '../../schemas/notification.schema';
import { NotificationPriority, NotificationType } from '../../common/enums';
import { EVENTS } from '../../common/events';

@Injectable()
export class NotificationsService {
  private logger = new Logger('Notifications');
  constructor(
    @InjectModel(Notification.name) private model: Model<NotificationDocument>,
    private events: EventEmitter2,
  ) {}

  async create(data: {
    user_id?: string; role?: string;
    title_key: string; body_key: string;
    params?: any; type?: NotificationType; priority?: NotificationPriority;
    action?: any;
  }) {
    const n = await this.model.create({
      user_id: data.user_id,
      role: data.role,
      title_key: data.title_key,
      body_key: data.body_key,
      params: data.params || {},
      type: data.type || NotificationType.INFO,
      priority: data.priority || NotificationPriority.NORMAL,
      action: data.action,
    });
    this.events.emit(EVENTS.NOTIFICATION_CREATED, { id: n.id, user_id: n.user_id, role: n.role, title_key: n.title_key, body_key: n.body_key, priority: n.priority });
    // STUB: OneSignal push will go here when keys provided
    await this.sendPush(n);
    return n.toObject();
  }

  async sendPush(n: NotificationDocument) {
    const appId = process.env.ONESIGNAL_APP_ID;
    const key = process.env.ONESIGNAL_REST_API_KEY;
    if (!appId || appId.includes('__provide')) {
      this.logger.debug(`[OneSignal STUB] would send: ${n.title_key} → ${n.user_id || n.role}`);
      return;
    }
    // TODO: Real OneSignal call when key is provided
    // await fetch('https://onesignal.com/api/v1/notifications', { method: 'POST', headers: { 'Authorization': `Basic ${key}` }, body: JSON.stringify({ app_id: appId, ... }) })
  }

  async listForUser(user: any) {
    return this.model.find(
      { $or: [{ user_id: user.id }, { role: user.role }, { role: 'all' }] },
      { _id: 0, __v: 0 },
    ).sort({ createdAt: -1 }).limit(200);
  }

  async markRead(id: string, user: any) {
    await this.model.updateOne({ id }, { $addToSet: { read_by: user.id } });
    return { ok: true };
  }

  async markAllRead(user: any) {
    await this.model.updateMany(
      { $or: [{ user_id: user.id }, { role: user.role }, { role: 'all' }] },
      { $addToSet: { read_by: user.id } },
    );
    return { ok: true };
  }

  // ============ EVENT HOOKS (auto-create notifications) ============
  @OnEvent('order.created')
  async onOrderCreated(p: any) {
    if (p.patient_id) await this.create({ user_id: p.patient_id, title_key: 'notif.order_created.title', body_key: 'notif.order_created.body', type: NotificationType.ORDER, action: { route: `/orders/${p.order_id}` } });
  }
  @OnEvent('order.pharmacy_received')
  async onOrderPharm(p: any) {
    await this.create({ role: 'pharmacy', title_key: 'notif.new_order.title', body_key: 'notif.new_order.body', type: NotificationType.ORDER, priority: NotificationPriority.CRITICAL });
  }
  @OnEvent('order.accepted')
  async onOrderAccepted(p: any) {
    if (p.patient_id) await this.create({ user_id: p.patient_id, title_key: 'notif.order_accepted.title', body_key: 'notif.order_accepted.body', type: NotificationType.ORDER });
  }
  @OnEvent('order.rejected')
  async onOrderRejected(p: any) {
    await this.create({ role: 'admin', title_key: 'notif.order_rejected.title', body_key: 'notif.order_rejected.body', type: NotificationType.ORDER, priority: NotificationPriority.HIGH });
  }
  @OnEvent('order.delivered')
  async onOrderDelivered(p: any) {
    if (p.patient_id) await this.create({ user_id: p.patient_id, title_key: 'notif.order_delivered.title', body_key: 'notif.order_delivered.body', type: NotificationType.ORDER });
  }
  @OnEvent('order.escalated')
  async onOrderEscalated(p: any) {
    await this.create({ role: 'admin', title_key: 'notif.order_escalated.title', body_key: 'notif.order_escalated.body', type: NotificationType.ALERT, priority: NotificationPriority.CRITICAL });
  }
  @OnEvent('emergency.triggered')
  async onEmergency(p: any) {
    await this.create({ role: 'admin', title_key: 'notif.emergency.title', body_key: 'notif.emergency.body', type: NotificationType.EMERGENCY, priority: NotificationPriority.CRITICAL });
  }
  @OnEvent('prescription.created')
  async onRx(p: any) {
    if (p.patient_id) await this.create({ user_id: p.patient_id, title_key: 'notif.prescription_new.title', body_key: 'notif.prescription_new.body', type: NotificationType.PRESCRIPTION });
  }
  @OnEvent('medicine.pending_review')
  async onMedPending(p: any) {
    await this.create({ role: 'admin', title_key: 'notif.medicine_pending.title', body_key: 'notif.medicine_pending.body', type: NotificationType.INFO });
  }
  @OnEvent('medication.missed')
  async onMissed(p: any) {
    if (p.patient_id) await this.create({ user_id: p.patient_id, title_key: 'notif.medication_missed.title', body_key: 'notif.medication_missed.body', type: NotificationType.MEDICATION, priority: NotificationPriority.HIGH });
  }
}
