import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../../schemas/user.schema';
import { PatientProfile, PatientProfileDocument } from '../../schemas/patient-profile.schema';
import { ProviderProfile, ProviderProfileDocument } from '../../schemas/provider-profile.schema';
import { UserRole } from '../../common/enums';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(PatientProfile.name) private patientModel: Model<PatientProfileDocument>,
    @InjectModel(ProviderProfile.name) private providerModel: Model<ProviderProfileDocument>,
  ) {}

  async listAll(role?: UserRole, search?: string) {
    const q: any = {};
    if (role) q.role = role;
    if (search) q.$or = [{ full_name: { $regex: search, $options: 'i' } }, { phone: { $regex: search, $options: 'i' } }];
    return this.userModel.find(q, { _id: 0, password_hash: 0, __v: 0 }).sort({ createdAt: -1 }).limit(500);
  }

  async getPatientProfile(user_id: string) {
    let p = await this.patientModel.findOne({ user_id }, { _id: 0, __v: 0 });
    if (!p) p = await this.patientModel.create({ user_id });
    return p;
  }

  async updatePatientProfile(user_id: string, data: Partial<PatientProfile>) {
    return this.patientModel.findOneAndUpdate({ user_id }, { $set: data }, { upsert: true, new: true, projection: { _id: 0, __v: 0 } });
  }

  async toggle(user_id: string, by: any) {
    const u = await this.userModel.findOne({ id: user_id });
    if (!u) throw new NotFoundException();
    if (u.id === by.id) throw new ForbiddenException('Cannot toggle yourself');
    u.active = !u.active;
    await u.save();
    return { ok: true, active: u.active };
  }

  async deleteUser(user_id: string, by: any) {
    if (user_id === by.id) throw new ForbiddenException('Cannot delete yourself');
    await this.userModel.deleteOne({ id: user_id });
    return { ok: true };
  }
}
