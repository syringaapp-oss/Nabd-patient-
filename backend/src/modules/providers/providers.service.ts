import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { EventEmitter2 } from '@nestjs/event-emitter';
import * as bcrypt from 'bcryptjs';
import { User, UserDocument } from '../../schemas/user.schema';
import { ProviderProfile, ProviderProfileDocument } from '../../schemas/provider-profile.schema';
import { ProviderType, ProviderStatus, UserRole } from '../../common/enums';
import { EVENTS } from '../../common/events';

/**
 * Provider Onboarding Service
 * Supports BOTH:
 *  1. Self-registration (`/apply`) — provider creates their own user + profile (status=pending)
 *  2. Admin-assisted (`/admin/create`) — admin creates user + profile directly
 * All providers go through admin review queue before becoming public.
 */
@Injectable()
export class ProvidersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(ProviderProfile.name) private providerModel: Model<ProviderProfileDocument>,
    private events: EventEmitter2,
  ) {}

  // ============ Self Registration ============
  async apply(data: {
    full_name: string; phone: string; password: string; email?: string;
    type: ProviderType; name_ar: string; name_en?: string;
    license_number?: string; city?: string; district?: string;
    specialty?: string; years_experience?: number;
    consultation_modes?: string[]; price_clinic?: number; price_online?: number;
    pharmacy_chain?: string; has_own_drivers?: boolean;
  }) {
    const exists = await this.userModel.findOne({ phone: data.phone });
    if (exists) throw new ConflictException('Phone already registered');
    const hash = await bcrypt.hash(data.password, 8);
    const role = this.typeToRole(data.type);
    const user = await this.userModel.create({
      full_name: data.full_name,
      phone: data.phone,
      email: data.email,
      password_hash: hash,
      role,
      active: false, // disabled until admin approves
    });
    const profile = await this.providerModel.create({
      user_id: user.id,
      type: data.type,
      status: ProviderStatus.PENDING,
      name_ar: data.name_ar,
      name_en: data.name_en,
      license_number: data.license_number,
      city: data.city,
      district: data.district,
      specialty: data.specialty,
      years_experience: data.years_experience,
      consultation_modes: data.consultation_modes || [],
      price_clinic: data.price_clinic,
      price_online: data.price_online,
      pharmacy_chain: data.pharmacy_chain,
      has_own_drivers: !!data.has_own_drivers,
    });
    this.events.emit(EVENTS.USER_REGISTERED, { user_id: user.id, role });
    this.events.emit('provider.pending_review', { provider_id: profile.id, type: data.type });
    return { ok: true, user: this.publicUser(user), profile: profile.toObject() };
  }

  // ============ Admin-Assisted Creation ============
  async adminCreate(data: any, _admin: any) {
    // Admin can create with password OR auto-generate, status defaults to PENDING but admin
    // can flag `auto_approve=true` to skip review.
    const exists = await this.userModel.findOne({ phone: data.phone });
    if (exists) throw new ConflictException('Phone already registered');
    const password = data.password || `Temp@${Math.floor(Math.random() * 10000)}`;
    const hash = await bcrypt.hash(password, 8);
    const role = this.typeToRole(data.type);
    const status: ProviderStatus = data.auto_approve ? ProviderStatus.ACTIVE : ProviderStatus.PENDING;
    const user = await this.userModel.create({
      full_name: data.full_name,
      phone: data.phone,
      email: data.email,
      password_hash: hash,
      role,
      active: status === ProviderStatus.ACTIVE,
    });
    const profile = await this.providerModel.create({
      user_id: user.id,
      type: data.type,
      status,
      name_ar: data.name_ar,
      name_en: data.name_en,
      license_number: data.license_number,
      license_verified: !!data.auto_approve,
      city: data.city,
      district: data.district,
      location: data.location,
      specialty: data.specialty,
      years_experience: data.years_experience,
      consultation_modes: data.consultation_modes || [],
      price_clinic: data.price_clinic,
      price_online: data.price_online,
      price_home: data.price_home,
      pharmacy_chain: data.pharmacy_chain,
      has_own_drivers: !!data.has_own_drivers,
      working_hours: data.working_hours || [],
      approved_at: data.auto_approve ? new Date() : undefined,
    });
    this.events.emit(EVENTS.USER_REGISTERED, { user_id: user.id, role });
    if (status === ProviderStatus.PENDING) {
      this.events.emit('provider.pending_review', { provider_id: profile.id, type: data.type });
    } else {
      this.events.emit('provider.approved', { provider_id: profile.id });
    }
    return { ok: true, user: this.publicUser(user), profile: profile.toObject(), generated_password: data.password ? undefined : password };
  }

  // ============ Admin Review ============
  async approve(id: string, admin: any) {
    const p = await this.providerModel.findOne({ id });
    if (!p) throw new NotFoundException();
    p.status = ProviderStatus.ACTIVE;
    p.approved_at = new Date();
    p.approved_by = admin.id;
    p.license_verified = true;
    await p.save();
    await this.userModel.updateOne({ id: p.user_id }, { $set: { active: true } });
    this.events.emit('provider.approved', { provider_id: p.id });
    return p.toObject();
  }

  async reject(id: string, admin: any, reason: string) {
    const p = await this.providerModel.findOne({ id });
    if (!p) throw new NotFoundException();
    p.status = ProviderStatus.REJECTED;
    p.rejected_reason = reason;
    await p.save();
    await this.userModel.updateOne({ id: p.user_id }, { $set: { active: false } });
    this.events.emit('provider.rejected', { provider_id: p.id, reason });
    return p.toObject();
  }

  async suspend(id: string, admin: any, reason: string) {
    const p = await this.providerModel.findOne({ id });
    if (!p) throw new NotFoundException();
    p.status = ProviderStatus.SUSPENDED;
    p.rejected_reason = reason;
    await p.save();
    await this.userModel.updateOne({ id: p.user_id }, { $set: { active: false } });
    this.events.emit('provider.suspended', { provider_id: p.id });
    return p.toObject();
  }

  // ============ Listing ============
  async listPending() {
    return this.providerModel.find({ status: ProviderStatus.PENDING }, { _id: 0, __v: 0 }).sort({ createdAt: -1 });
  }
  async listAll(type?: ProviderType, status?: ProviderStatus, search?: string) {
    const q: any = {};
    if (type) q.type = type;
    if (status) q.status = status;
    if (search) q.$or = [{ name_ar: { $regex: search, $options: 'i' } }, { name_en: { $regex: search, $options: 'i' } }];
    return this.providerModel.find(q, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(500);
  }
  async listPublic(type?: ProviderType, city?: string) {
    const q: any = { status: ProviderStatus.ACTIVE };
    if (type) q.type = type;
    if (city) q.city = city;
    return this.providerModel.find(q, { _id: 0, __v: 0 }).sort({ rating: -1, createdAt: -1 }).limit(200);
  }
  async getById(id: string) {
    const p = await this.providerModel.findOne({ id }, { _id: 0, __v: 0 });
    if (!p) throw new NotFoundException();
    return p;
  }
  async myProfile(user_id: string) {
    return this.providerModel.findOne({ user_id }, { _id: 0, __v: 0 });
  }

  // ============ Helpers ============
  private typeToRole(type: ProviderType): UserRole {
    return {
      [ProviderType.DOCTOR]: UserRole.DOCTOR,
      [ProviderType.PHARMACY]: UserRole.PHARMACY,
      [ProviderType.HOSPITAL]: UserRole.HOSPITAL,
      [ProviderType.CLINIC]: UserRole.HOSPITAL,
      [ProviderType.LAB]: UserRole.LAB,
      [ProviderType.RADIOLOGY]: UserRole.RADIOLOGY,
      [ProviderType.HOME_CARE]: UserRole.HOME_CARE,
    }[type];
  }
  private publicUser(u: any) {
    const o = u.toObject ? u.toObject() : u;
    delete o.password_hash; delete o._id; delete o.__v;
    return o;
  }

  /** Idempotent demo-data seeder for lab/radiology/home_care/hospital. Skips existing. */
  async seedDemoProviders() {
    const inserted: any[] = [];
    const skipped: any[] = [];
    const cities = ['الرياض', 'جدة', 'الدمام', 'مكة', 'المدينة'];
    const insurances = ['Bupa', 'Tawuniya', 'MedGulf', 'AlRajhi', 'SAICO'];
    const sets: any = {
      lab: [['مختبر الرياض الطبي', 'Riyadh Medical Lab'], ['مختبر الفيصل', 'Al Faisal Lab'], ['البرج الذهبي', 'Golden Tower Lab'], ['الياسمين الطبي', 'Yasmin Medical Lab'], ['الرعاية المتقدمة', 'Advanced Care Lab']],
      radiology: [['مركز الأشعة المتقدم', 'Advanced Imaging'], ['الرياض للأشعة', 'Riyadh Imaging Center'], ['شعاع الطبي', 'Shoaa Medical Imaging'], ['الفجر للأشعة', 'Al Fajr Imaging'], ['الصفوة الطبية', 'Al Safwa Medical']],
      home_care: [['تمريض المنزل', 'Home Nursing SA'], ['الرعاية المنزلية', 'Care At Home'], ['تمريض راحة', 'Comfort Nursing']],
      hospital: [['مستشفى الأمل', 'Al Amal Hospital'], ['الحياة الطبي', 'Al Hayat Medical'], ['الشفاء الجامعي', 'Shifaa University']],
    };
    for (const type of Object.keys(sets)) {
      for (let i = 0; i < sets[type].length; i++) {
        const [name_ar, name_en] = sets[type][i];
        const exists = await this.providerModel.findOne({ name_ar, type });
        if (exists) { skipped.push({ type, name_ar }); continue; }
        const doc = await this.providerModel.create({
          user_id: `system-seed-${type}-${i}`,
          type: type as any,
          status: ProviderStatus.ACTIVE,
          name_ar, name_en,
          license_number: `LIC-${type.toUpperCase()}-${1000 + i}`,
          license_verified: true,
          city: cities[i % cities.length], district: `حي ${cities[i % cities.length]}`,
          location: { lat: 24.7 + Math.random() * 0.5, lng: 46.6 + Math.random() * 0.5 },
          rating: 4.2 + Math.random() * 0.7,
          reviews_count: 30 + Math.floor(Math.random() * 250),
          coverage_radius_km: 15,
          home_visit_supported: i % 2 === 0,
          home_visit_radius_km: 20,
          accepts_cash: true,
          accepts_insurance: true,
          accepted_insurance: insurances.slice(0, 2 + (i % 3)),
          test_categories: type === 'lab' ? ['hematology', 'chemistry', 'immunology', 'microbiology'] : type === 'radiology' ? ['xray', 'ultrasound', 'mri', 'ct'] : [],
          equipment_list: type === 'radiology' ? ['MRI 1.5T', 'CT Scan', 'Ultrasound', 'X-Ray'] : [],
          working_hours: ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday'].map((day) => ({ day, open: '08:00', close: '22:00', closed: false })).concat([{ day: 'friday', open: '14:00', close: '22:00', closed: false }]),
          onboarding_completed: true,
          approved_at: new Date(),
          approved_by: 'system-seed',
        });
        inserted.push({ id: doc.id, type, name_ar });
      }
    }
    return { inserted: inserted.length, skipped: skipped.length, providers_inserted: inserted };
  }
}
