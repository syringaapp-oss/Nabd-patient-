import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { User, UserDocument } from '../../schemas/user.schema';
import { PatientProfile, PatientProfileDocument } from '../../schemas/patient-profile.schema';
import { ProviderProfile, ProviderProfileDocument } from '../../schemas/provider-profile.schema';
import { Medicine, MedicineDocument } from '../../schemas/medicine.schema';
import { UserRole, ProviderType, ProviderStatus } from '../../common/enums';
import { SEED_USERS, SEED_PHARMACIES, SEED_DOCTORS, SEED_DELIVERY, SEED_MEDICINES } from './seed.data';

@Injectable()
export class SeedService implements OnModuleInit {
  private logger = new Logger('Seed');

  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(PatientProfile.name) private patientModel: Model<PatientProfileDocument>,
    @InjectModel(ProviderProfile.name) private providerModel: Model<ProviderProfileDocument>,
    @InjectModel(Medicine.name) private medModel: Model<MedicineDocument>,
  ) {}

  async onModuleInit() {
    try {
      await this.seedMedicines();
      await this.seedPatient();
      await this.seedPharmacies();
      await this.seedDoctors();
      await this.seedDelivery();
      this.logger.log('Seed complete — idempotent');
    } catch (e: any) {
      this.logger.error(`Seed failed: ${e.message}`);
    }
  }

  async seedMedicines() {
    for (const m of SEED_MEDICINES) {
      await this.medModel.updateOne(
        { name_ar: m.name_ar },
        { $setOnInsert: { ...m, source: 'master' } },
        { upsert: true },
      );
    }
  }

  async seedPatient() {
    for (const p of SEED_USERS) {
      const exists = await this.userModel.findOne({ phone: p.phone });
      if (exists) continue;
      const hash = await bcrypt.hash(p.password, 8);
      const u = await this.userModel.create({
        full_name: p.full_name,
        phone: p.phone,
        password_hash: hash,
        role: UserRole.PATIENT,
        city: p.city, district: p.district,
      });
      await this.patientModel.create({
        user_id: u.id, age: 32, gender: 'male', blood_type: 'O+',
        chronic_diseases: ['ضغط دم'],
        emergency_contacts: [{ name: 'والدة', phone: '+966500000111', relation: 'أسرة' }],
      });
    }
  }

  async seedPharmacies() {
    for (const ph of SEED_PHARMACIES) {
      const exists = await this.userModel.findOne({ phone: ph.phone });
      if (exists) continue;
      const hash = await bcrypt.hash(ph.password, 8);
      const u = await this.userModel.create({
        full_name: ph.full_name,
        phone: ph.phone,
        password_hash: hash,
        role: UserRole.PHARMACY,
        city: ph.city, district: ph.district,
        location: ph.location,
      });
      await this.providerModel.create({
        user_id: u.id, type: ProviderType.PHARMACY, status: ProviderStatus.ACTIVE,
        name_ar: ph.name_ar, name_en: ph.name_en, pharmacy_chain: ph.pharmacy_chain,
        city: ph.city, district: ph.district, location: ph.location,
        has_own_drivers: ph.has_own_drivers, delivery_radius_km: ph.delivery_radius_km,
        rating: ph.rating, license_verified: true,
        working_hours: ph.working_hours, approved_at: new Date(),
      });
    }
  }

  async seedDoctors() {
    for (const d of SEED_DOCTORS) {
      const exists = await this.userModel.findOne({ phone: d.phone });
      if (exists) continue;
      const hash = await bcrypt.hash(d.password, 8);
      const u = await this.userModel.create({
        full_name: d.full_name, phone: d.phone, password_hash: hash,
        role: UserRole.DOCTOR, city: d.city, district: d.district,
      });
      await this.providerModel.create({
        user_id: u.id, type: ProviderType.DOCTOR, status: ProviderStatus.ACTIVE,
        name_ar: d.name_ar, name_en: d.name_en,
        specialty: d.specialty, title: d.title, license_number: d.license_number,
        years_experience: d.years_experience, city: d.city, district: d.district,
        consultation_modes: d.consultation_modes,
        price_clinic: d.price_clinic, price_online: d.price_online, price_home: (d as any).price_home,
        rating: d.rating, license_verified: true, approved_at: new Date(),
      });
    }
  }

  async seedDelivery() {
    for (const dd of SEED_DELIVERY) {
      const exists = await this.userModel.findOne({ phone: dd.phone });
      if (exists) continue;
      const hash = await bcrypt.hash(dd.password, 8);
      await this.userModel.create({
        full_name: dd.full_name, phone: dd.phone, password_hash: hash,
        role: UserRole.DELIVERY, city: dd.city, active: true,
      });
    }
  }
}
