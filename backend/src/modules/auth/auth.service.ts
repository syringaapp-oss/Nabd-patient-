import { Injectable, BadRequestException, UnauthorizedException, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { User, UserDocument } from '../../schemas/user.schema';
import { PatientProfile, PatientProfileDocument } from '../../schemas/patient-profile.schema';
import { UserRole } from '../../common/enums';
import { EVENTS } from '../../common/events';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(PatientProfile.name) private patientModel: Model<PatientProfileDocument>,
    private jwt: JwtService,
    private events: EventEmitter2,
  ) {
    this.seedAdmin();
  }

  async seedAdmin() {
    const existing = await this.userModel.findOne({ phone: '+966500000000' });
    if (existing) return;
    const hash = await bcrypt.hash('Admin@123', 8);
    await this.userModel.create({
      full_name: 'Nabd Admin',
      phone: '+966500000000',
      email: 'admin@nabd.app',
      password_hash: hash,
      role: UserRole.ADMIN,
      active: true,
      preferred_lang: 'ar',
    });
  }

  signToken(user: any) {
    return this.jwt.sign({ sub: user.id, id: user.id, role: user.role, phone: user.phone });
  }

  async register(data: { full_name: string; phone: string; password: string; email?: string; role?: UserRole }) {
    const exists = await this.userModel.findOne({ phone: data.phone });
    if (exists) throw new ConflictException('Phone already registered');
    const hash = await bcrypt.hash(data.password, 8);
    const u = await this.userModel.create({
      full_name: data.full_name,
      phone: data.phone,
      email: data.email,
      password_hash: hash,
      role: data.role || UserRole.PATIENT,
    });
    if (u.role === UserRole.PATIENT) {
      await this.patientModel.create({ user_id: u.id });
    }
    this.events.emit(EVENTS.USER_REGISTERED, { user_id: u.id, role: u.role });
    return { user: this.publicUser(u), token: this.signToken(u) };
  }

  async login(identifier: string, password: string) {
    // Accept email OR phone (single identifier)
    const isEmail = !!identifier && identifier.includes('@');
    const query = isEmail ? { email: identifier.trim().toLowerCase() } : { phone: identifier };
    const u = await this.userModel.findOne(query);
    if (!u || !u.password_hash) throw new UnauthorizedException('Invalid credentials');
    const ok = await bcrypt.compare(password, u.password_hash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');
    if (u.active === false) throw new UnauthorizedException('Account disabled');
    u.last_login_at = new Date();
    await u.save();
    this.events.emit(EVENTS.USER_LOGGED_IN, { user_id: u.id, role: u.role });
    return { user: this.publicUser(u), token: this.signToken(u) };
  }

  async guest(phone?: string) {
    const guestPhone = phone || `guest-${Date.now()}`;
    let u = await this.userModel.findOne({ phone: guestPhone });
    if (!u) {
      u = await this.userModel.create({
        full_name: 'Guest',
        phone: guestPhone,
        is_guest: true,
        role: UserRole.PATIENT,
      });
      await this.patientModel.create({ user_id: u.id });
    }
    return { user: this.publicUser(u), token: this.signToken(u) };
  }

  async me(userId: string) {
    const u = await this.userModel.findOne({ id: userId });
    if (!u) throw new UnauthorizedException('User not found');
    return this.publicUser(u);
  }

  publicUser(u: any) {
    const o = u.toObject ? u.toObject() : u;
    delete o.password_hash;
    delete o._id;
    delete o.__v;
    return o;
  }
}
