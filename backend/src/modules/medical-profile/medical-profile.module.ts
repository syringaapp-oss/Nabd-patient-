import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MedicalProfileController } from './medical-profile.controller';
import { MedicalProfileService } from './medical-profile.service';
import { MedicalProfileSchema } from '../../schemas/medical-profile.schema';

@Module({
  imports: [MongooseModule.forFeature([
    { name: 'MedicalProfile', schema: MedicalProfileSchema },
  ])],
  controllers: [MedicalProfileController],
  providers: [MedicalProfileService],
  exports: [MedicalProfileService],
})
export class MedicalProfileModule {}
