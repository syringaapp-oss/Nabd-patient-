import { Module, OnModuleInit, Logger } from '@nestjs/common';
import { MongooseModule, InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { HomeCareController } from './home-care.controller';
import { HomeCareSvc } from './home-care.service';
import { HomeCareServiceSchema, HomeCareBookingSchema, HomeCareService as HomeCareServiceClass } from '../../schemas/home-care.schema';
import { HOME_CARE_SEED } from './home-care.seed';
import { WorkflowEngineModule } from '../workflow-engine/workflow-engine.module';

@Module({
  imports: [
    WorkflowEngineModule,
    MongooseModule.forFeature([
      { name: 'HomeCareService', schema: HomeCareServiceSchema },
      { name: 'HomeCareBooking', schema: HomeCareBookingSchema },
    ]),
  ],
  controllers: [HomeCareController],
  providers: [HomeCareSvc],
  exports: [HomeCareSvc],
})
export class HomeCareModule implements OnModuleInit {
  private readonly logger = new Logger('HomeCareSeed');
  constructor(@InjectModel('HomeCareService') private readonly svcModel: Model<HomeCareServiceClass>) {}
  async onModuleInit() {
    const existing = await this.svcModel.countDocuments();
    if (existing >= HOME_CARE_SEED.length) return;
    const docs = HOME_CARE_SEED.map((x: any) => ({ ...x, active: true }));
    await this.svcModel.insertMany(docs, { ordered: false }).catch(() => {});
    this.logger.log(`Seeded ${docs.length} home-care services`);
  }
}
