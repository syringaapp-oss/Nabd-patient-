/**
 * Phase 2A-rework: Drug shortage flag system.
 * Admin can flag directly (auto-approved). Pharmacy reports go through pending review.
 */
import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { DrugShortageFlag } from '../schemas/pharmacy.schema';

@Injectable()
export class PharmacyShortageService {
  constructor(@InjectModel('DrugShortageFlag') private flags: Model<DrugShortageFlag>) {}

  async reportByPharmacy(user: any, body: { sku?: string; generic_name?: string; name_ar?: string; dosage?: string; form?: string; reason?: string }): Promise<any> {
    if (user?.role !== 'provider') throw new ForbiddenException();
    const flag = await this.flags.create({
      id: uuidv4(),
      sku: body.sku, generic_name: body.generic_name, name_ar: body.name_ar, dosage: body.dosage, form: body.form,
      source: 'pharmacy', reported_by_pharmacy_account_id: user.id,
      status: 'pending', reason: body.reason,
    });
    return flag.toObject();
  }

  async createByAdmin(user: any, body: { sku?: string; generic_name?: string; name_ar?: string; dosage?: string; form?: string; reason?: string }): Promise<any> {
    if (user?.role !== 'admin') throw new ForbiddenException();
    const flag = await this.flags.create({
      id: uuidv4(),
      sku: body.sku, generic_name: body.generic_name, name_ar: body.name_ar, dosage: body.dosage, form: body.form,
      source: 'admin', status: 'approved', reason: body.reason, approved_by: user.id, approved_at: new Date(),
    });
    return flag.toObject();
  }

  async approve(user: any, id: string): Promise<any> {
    if (user?.role !== 'admin') throw new ForbiddenException();
    const f = await this.flags.findOneAndUpdate({ id, status: 'pending' }, { $set: { status: 'approved', approved_by: user.id, approved_at: new Date() } }, { new: true });
    if (!f) throw new NotFoundException();
    return f.toObject();
  }

  async reject(user: any, id: string, reason?: string): Promise<any> {
    if (user?.role !== 'admin') throw new ForbiddenException();
    const f = await this.flags.findOneAndUpdate({ id, status: 'pending' }, { $set: { status: 'rejected', reason } }, { new: true });
    if (!f) throw new NotFoundException();
    return f.toObject();
  }

  async resolve(user: any, id: string): Promise<any> {
    if (user?.role !== 'admin') throw new ForbiddenException();
    const f = await this.flags.findOneAndUpdate({ id, status: 'approved' }, { $set: { status: 'resolved', resolved_at: new Date() } }, { new: true });
    if (!f) throw new NotFoundException();
    return f.toObject();
  }

  async list(user: any, status?: string): Promise<any> {
    const q: any = {};
    if (status) q.status = status;
    if (user?.role === 'provider') q.$or = [{ source: 'admin', status: 'approved' }, { reported_by_pharmacy_account_id: user.id }];
    return this.flags.find(q).sort({ createdAt: -1 }).limit(200).lean();
  }

  /** Patient-facing: “is this SKU/generic flagged?” */
  async lookupForPatient(sku?: string, generic_name?: string): Promise<any> {
    const q: any = { status: 'approved' };
    if (sku) q.sku = sku;
    else if (generic_name) q.generic_name = generic_name;
    else return null;
    const f = await this.flags.findOne(q).lean();
    return f || null;
  }
}
