import { Module, Injectable, Controller, Post, Get, Body, UseGuards, Logger } from '@nestjs/common';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { OnEvent } from '@nestjs/event-emitter';
import { PushToken, PushTokenSchema } from '../../schemas/push-token.schema';
import { JwtAuthGuard, CurrentUser } from '../../common/auth.guard';

/**
 * Push delivery layer — Expo first (no API key required), FCM v1 if FCM_SERVER_KEY is set.
 * Listens to system events and dispatches user-facing pushes.
 */
@Injectable()
export class PushService {
  private logger = new Logger('PushService');
  constructor(@InjectModel('PushToken') private tokens: Model<any>) {}

  async register(user: any, body: { token: string; provider?: string; platform?: string; device_id?: string }) {
    if (!body?.token) return { ok: false };
    await this.tokens.updateOne(
      { token: body.token },
      { $set: { user_id: user.id, token: body.token, provider: body.provider || 'expo', platform: body.platform, device_id: body.device_id, active: true, last_seen_at: new Date() } },
      { upsert: true }
    );
    return { ok: true };
  }

  async unregister(user: any, token: string) {
    await this.tokens.updateOne({ token, user_id: user.id }, { $set: { active: false } });
    return { ok: true };
  }

  async sendToUser(user_id: string, title: string, body: string, data: any = {}) {
    const list = await this.tokens.find({ user_id, active: true }).lean();
    const expo = list.filter(t => t.provider === 'expo').map(t => t.token);
    const fcm = list.filter(t => t.provider === 'fcm').map(t => t.token);
    const results: any = { expo: 0, fcm: 0, errors: [] };
    if (expo.length) {
      try {
        const r = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(expo.map(to => ({ to, title, body, data, sound: 'default', priority: 'high' }))),
        });
        if (r.ok) results.expo = expo.length; else results.errors.push(`expo_${r.status}`);
      } catch (e: any) { results.errors.push('expo_' + e.message); }
    }
    if (fcm.length && process.env.FCM_SERVER_KEY) {
      try {
        for (const to of fcm) {
          const r = await fetch('https://fcm.googleapis.com/fcm/send', {
            method: 'POST', headers: { Authorization: `key=${process.env.FCM_SERVER_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ to, notification: { title, body }, data }),
          });
          if (r.ok) results.fcm++;
        }
      } catch (e: any) { results.errors.push('fcm_' + e.message); }
    }
    return results;
  }

  // Event hooks: dispatch pushes based on system events emitted by other services
  @OnEvent('booking.*') async onBooking(evt: any) {
    if (!evt?.patient_id) return;
    const stateMsgs: any = {
      MATCHING: { t: 'جاري البحث', b: 'نبحث عن أفضل مزوّد لك...' },
      ASSIGNED: { t: 'تم إسناد المزوّد', b: `${evt.provider_name || 'المزوّد'} يعالج طلبك الآن` },
      CONFIRMED: { t: 'تم التأكيد', b: 'تم تأكيد حجزك' },
      IN_PROGRESS: { t: 'بدأ التنفيذ', b: 'الخدمة قيد التنفيذ' },
      COMPLETED: { t: 'مكتمل', b: 'تم إنجاز الخدمة' },
      CANCELLED: { t: 'تم الإلغاء', b: 'تم إلغاء الحجز' },
    };
    const m = stateMsgs[evt.universal_state] || stateMsgs[evt.state];
    if (!m) return;
    await this.sendToUser(evt.patient_id, m.t, m.b, { kind: evt.kind, id: evt.id });
  }
  @OnEvent('payment.failed') async onPaymentFailed(evt: any) { await this.sendToUser(evt.patient_id, 'فشل الدفع', 'تعذّر إتمام عملية الدفع، الرجاء المحاولة مرة أخرى', { type: 'payment', booking_id: evt.booking_id }); }
  @OnEvent('report.ready') async onReportReady(evt: any) { await this.sendToUser(evt.patient_id, 'التقرير جاهز', 'تقريرك الطبي أصبح جاهزاً للتنزيل', { type: 'report', booking_id: evt.booking_id }); }
  @OnEvent('consultation.started') async onConsult(evt: any) { await this.sendToUser(evt.patient_id, 'بدأت الاستشارة', 'الطبيب جاهز للاتصال الآن', { type: 'consultation', booking_id: evt.booking_id }); }
}

@Controller('push')
@UseGuards(JwtAuthGuard)
export class PushController {
  constructor(private svc: PushService) {}
  @Post('register') register(@CurrentUser() u: any, @Body() b: any) { return this.svc.register(u, b); }
  @Post('unregister') unregister(@CurrentUser() u: any, @Body() b: { token: string }) { return this.svc.unregister(u, b.token); }
  @Post('test') test(@CurrentUser() u: any) { return this.svc.sendToUser(u.id, 'اختبار', 'إشعار تجريبي من نبض'); }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: 'PushToken', schema: PushTokenSchema }])],
  controllers: [PushController],
  providers: [PushService],
  exports: [PushService],
})
export class PushModule {}
