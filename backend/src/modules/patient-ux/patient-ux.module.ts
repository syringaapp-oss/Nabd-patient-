import { Module, Injectable, Controller, Get, Post, Param, Body, UseGuards, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Review, ReviewSchema } from '../../schemas/review.schema';
import { RefundRequest, RefundRequestSchema } from '../../schemas/refund-request.schema';
import { OrderSchema } from '../../schemas/order.schema';
import { LabBookingSchema } from '../../schemas/lab.schema';
import { RadiologyBookingSchema } from '../../schemas/radiology.schema';
import { HomeCareBookingSchema } from '../../schemas/home-care.schema';
import { Appointment, AppointmentSchema } from '../../schemas/appointment.schema';
import { JwtAuthGuard, CurrentUser } from '../../common/auth.guard';

/** Reviews + Refund Requests + Rebook */
@Injectable()
export class PatientUxService {
  constructor(
    @InjectModel('Review') private reviews: Model<any>,
    @InjectModel('RefundRequest') private refunds: Model<any>,
    @InjectModel('Order') private orders: Model<any>,
    @InjectModel('LabBooking') private labs: Model<any>,
    @InjectModel('RadiologyBooking') private rads: Model<any>,
    @InjectModel('HomeCareBooking') private home: Model<any>,
    @InjectModel(Appointment.name) private appts: Model<any>,
    private events: EventEmitter2,
  ) {}

  private model(k: string): Model<any> {
    return k === 'pharmacy' ? this.orders : k === 'lab' ? this.labs : k === 'radiology' ? this.rads : k === 'nursing' ? this.home : this.appts;
  }

  async rate(user: any, body: { booking_kind: string; booking_id: string; rating: number; comment?: string; aspects?: any }) {
    if (!body.rating || body.rating < 1 || body.rating > 5) throw new BadRequestException('invalid_rating');
    const M = this.model(body.booking_kind);
    const b: any = await M.findOne({ id: body.booking_id }).lean();
    if (!b) throw new NotFoundException();
    if (b.patient_id !== user.id) throw new BadRequestException('not_owner');
    const provider_id = b.provider_id || b.assigned_provider_id || b.doctor_id;
    if (!provider_id) throw new BadRequestException('no_provider');
    return this.reviews.findOneAndUpdate(
      { booking_kind: body.booking_kind, booking_id: body.booking_id },
      { $set: { provider_id, patient_id: user.id, booking_kind: body.booking_kind, booking_id: body.booking_id, rating: body.rating, comment: body.comment, aspects: body.aspects } },
      { upsert: true, new: true }
    );
  }

  async requestRefund(user: any, body: { booking_kind: string; booking_id: string; reason: string; amount?: number }) {
    if (!body.reason) throw new BadRequestException('reason_required');
    const M = this.model(body.booking_kind);
    const b: any = await M.findOne({ id: body.booking_id }).lean();
    if (!b || b.patient_id !== user.id) throw new BadRequestException('not_owner');
    if (!['paid', 'partially_refunded'].includes(b.payment_status)) throw new BadRequestException('not_eligible_for_refund');
    const existing = await this.refunds.findOne({ booking_id: body.booking_id, status: 'requested' });
    if (existing) return existing.toObject();
    const rr = await this.refunds.create({ booking_kind: body.booking_kind, booking_id: body.booking_id, patient_id: user.id, reason: body.reason, amount: body.amount });
    this.events.emit('refund.requested', rr.toObject());
    return rr.toObject();
  }

  async myRefunds(user: any) {
    return this.refunds.find({ patient_id: user.id }).sort({ createdAt: -1 }).lean();
  }

  /** Re-book a previous booking (clones core fields). */
  async rebook(user: any, body: { booking_kind: string; booking_id: string; scheduled_at: string }) {
    const M = this.model(body.booking_kind);
    const prev: any = await M.findOne({ id: body.booking_id, patient_id: user.id }).lean();
    if (!prev) throw new NotFoundException();
    // Strip non-cloneable fields
    const clone: any = JSON.parse(JSON.stringify(prev));
    delete clone._id; delete clone.id; delete clone.createdAt; delete clone.updatedAt;
    delete clone.state; delete clone.status; delete clone.assignment;
    delete clone.payment_status; delete clone.paid_at; delete clone.transaction_id;
    clone.scheduled_at = body.scheduled_at ? new Date(body.scheduled_at) : new Date();
    clone.state = 'created'; clone.status = 'pending';
    const created = await M.create(clone);
    this.events.emit('booking.rebooked', { kind: body.booking_kind, original_id: body.booking_id, new_id: created.id });
    return { kind: body.booking_kind, id: created.id };
  }
}

@Controller('patient-ux')
@UseGuards(JwtAuthGuard)
export class PatientUxController {
  constructor(private svc: PatientUxService) {}
  @Post('review') rate(@CurrentUser() u: any, @Body() b: any) { return this.svc.rate(u, b); }
  @Post('refund') refund(@CurrentUser() u: any, @Body() b: any) { return this.svc.requestRefund(u, b); }
  @Get('refund/mine') refunds(@CurrentUser() u: any) { return this.svc.myRefunds(u); }
  @Post('rebook') rebook(@CurrentUser() u: any, @Body() b: any) { return this.svc.rebook(u, b); }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: 'Review', schema: ReviewSchema },
    { name: 'RefundRequest', schema: RefundRequestSchema },
    { name: 'Order', schema: OrderSchema },
    { name: 'LabBooking', schema: LabBookingSchema },
    { name: 'RadiologyBooking', schema: RadiologyBookingSchema },
    { name: 'HomeCareBooking', schema: HomeCareBookingSchema },
    { name: Appointment.name, schema: AppointmentSchema },
  ])],
  controllers: [PatientUxController],
  providers: [PatientUxService],
  exports: [PatientUxService],
})
export class PatientUxModule {}
