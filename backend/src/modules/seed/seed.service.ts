import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { User, UserDocument } from '../../schemas/user.schema';
import { PatientProfile, PatientProfileDocument } from '../../schemas/patient-profile.schema';
import { ProviderProfile, ProviderProfileDocument } from '../../schemas/provider-profile.schema';
import { Medicine, MedicineDocument } from '../../schemas/medicine.schema';
import { PharmacyInventory, PharmacyInventoryDocument } from '../../schemas/inventory.schema';
import { Facility, FacilityDocument } from '../../schemas/facility.schema';
import { LabService } from '../../schemas/lab.schema';
import { UserRole, ProviderType, ProviderStatus } from '../../common/enums';
import { SEED_USERS, SEED_PHARMACIES, SEED_DOCTORS, SEED_DELIVERY, SEED_MEDICINES } from './seed.data';
import { SEED_FACILITIES } from './seed.facilities';
import { LAB_SEED } from '../labs/labs.seed';

@Injectable()
export class SeedService implements OnModuleInit {
  private logger = new Logger('Seed');

  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(PatientProfile.name) private patientModel: Model<PatientProfileDocument>,
    @InjectModel(ProviderProfile.name) private providerModel: Model<ProviderProfileDocument>,
    @InjectModel(Medicine.name) private medModel: Model<MedicineDocument>,
    @InjectModel(PharmacyInventory.name) private invModel: Model<PharmacyInventoryDocument>,
    @InjectModel(Facility.name) private facilityModel: Model<FacilityDocument>,
    @InjectModel('LabService') private labSvcModel: Model<LabService>,
  ) {}

  async onModuleInit() {
    try {
      await this.seedMedicines();
      await this.seedPatient();
      await this.seedPharmacies();
      await this.seedFacilities();
      await this.seedDoctors();
      await this.seedDelivery();
      await this.seedInventory();
      await this.seedLabs();
      this.logger.log('Seed complete — idempotent (with facilities + inventory + labs)');
    } catch (e: any) {
      this.logger.error(`Seed failed: ${e.message}`);
    }
  }

  /** Seed facilities (hospitals/clinics) with stable IDs by slug. */
  async seedFacilities() {
    for (const f of SEED_FACILITIES) {
      await this.facilityModel.updateOne(
        { name_ar: f.name_ar },
        { $set: { ...f, is_active: true } },
        { upsert: true },
      );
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
      let user = await this.userModel.findOne({ phone: d.phone });
      if (!user) {
        const hash = await bcrypt.hash(d.password, 8);
        user = await this.userModel.create({
          full_name: d.full_name, phone: d.phone, password_hash: hash,
          role: UserRole.DOCTOR, city: d.city, district: d.district,
        });
      }
      // Resolve facility id by name_ar
      let facility_id: string | undefined;
      const fs = (d as any).facility_slug;
      if (fs) {
        const facilityNameAr = SEED_FACILITIES.find((f) => f.slug === fs)?.name_ar;
        if (facilityNameAr) {
          const facility = await this.facilityModel.findOne({ name_ar: facilityNameAr });
          if (facility) facility_id = facility.id;
        }
      }
      const update = {
        user_id: user.id, type: ProviderType.DOCTOR, status: ProviderStatus.ACTIVE,
        name_ar: d.name_ar, name_en: d.name_en,
        specialty: d.specialty, title: d.title, license_number: d.license_number,
        years_experience: d.years_experience, city: d.city, district: d.district,
        consultation_modes: d.consultation_modes,
        price_clinic: d.price_clinic, price_online: d.price_online, price_home: (d as any).price_home,
        rating: d.rating, license_verified: true, approved_at: new Date(),
        hospital: (d as any).hospital,
        facility_id,
        academic_degree: (d as any).academic_degree,
        bio: (d as any).bio,
        languages: (d as any).languages || [],
        location: (d as any).location,
        accepts_insurance: !!(d as any).accepts_insurance,
        accepted_insurance: (d as any).accepted_insurance || [],
        working_hours: (d as any).working_hours || [],
      };
      await this.providerModel.updateOne(
        { user_id: user.id, type: ProviderType.DOCTOR },
        { $set: update },
        { upsert: true },
      );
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

  /**
   * Seed PharmacyInventory: distribute medicines across the 3 pharmacies so
   * that EACH pharmacy carries ~80% of all medicines (with varied stock levels).
   * This guarantees the geo-dispatcher always has SOMETHING to choose.
   */
  async seedInventory() {
    // Skip if any inventory rows already exist
    const existing = await this.invModel.countDocuments();
    if (existing > 0) return;
    const pharmacies = await this.providerModel.find({ type: ProviderType.PHARMACY });
    const medicines = await this.medModel.find({});
    if (pharmacies.length === 0 || medicines.length === 0) return;
    const rows: any[] = [];
    for (let pIdx = 0; pIdx < pharmacies.length; pIdx++) {
      const ph = pharmacies[pIdx];
      for (let mIdx = 0; mIdx < medicines.length; mIdx++) {
        const med = medicines[mIdx];
        // Each pharmacy carries 80% of medicines deterministically; offset by index for variety
        const carries = ((mIdx + pIdx) % 5) !== 0;
        if (!carries) continue;
        rows.push({
          pharmacy_id: ph.user_id,
          medicine_id: med.id,
          stock_qty: 5 + ((mIdx * 7 + pIdx * 13) % 25), // 5..29 units
          price: med.price,
          is_available: true,
          last_restocked_at: new Date(),
        });
      }
    }
    if (rows.length > 0) {
      await this.invModel.insertMany(rows, { ordered: false }).catch(() => {});
      this.logger.log(`Seeded ${rows.length} pharmacy inventory rows`);
    }
  }

  private async seedLabs() {
    const existing = await this.labSvcModel.countDocuments();
    if (existing >= LAB_SEED.length) return;
    const docs = LAB_SEED.map((x: any) => ({ ...x, active: true }));
    await this.labSvcModel.insertMany(docs, { ordered: false }).catch(() => {});
    this.logger.log(`Seeded ${docs.length} lab services`);
  }
}
