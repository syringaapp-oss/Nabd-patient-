import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { ProviderAccountSchema, ProviderProfileSchema, ProviderDocumentSchema, ProviderBankAccountSchema, ProviderOperatorSchema, ProviderOtpCodeSchema, ProviderAuditLogSchema } from './schemas';
import { StorageModule } from '../storage/storage.module';
import { ProviderAuthService } from './services/provider-auth.service';
import { ProviderProfileService } from './services/provider-profile.service';
import { ProviderOperatorsService } from './services/provider-operators.service';
import { ProviderAdminService } from './services/provider-admin.service';
import { ProviderOtpService } from './services/provider-otp.service';
import { ProviderMailerService } from './services/provider-mailer.service';
import { ProviderAuthController, ProviderProfileController, ProviderOperatorsController, ProviderAdminController } from './provider.controllers';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'ProviderAccount', schema: ProviderAccountSchema },
      { name: 'ProviderAccountProfile', schema: ProviderProfileSchema },
      { name: 'ProviderDocument', schema: ProviderDocumentSchema },
      { name: 'ProviderBankAccount', schema: ProviderBankAccountSchema },
      { name: 'ProviderOperator', schema: ProviderOperatorSchema },
      { name: 'ProviderOtpCode', schema: ProviderOtpCodeSchema },
      { name: 'ProviderAuditLog', schema: ProviderAuditLogSchema },
    ]),
    JwtModule.registerAsync({ useFactory: () => ({ secret: process.env.JWT_SECRET || 'change-me', signOptions: { expiresIn: '14d' } }) }),
    StorageModule,
  ],
  controllers: [ProviderAuthController, ProviderProfileController, ProviderOperatorsController, ProviderAdminController],
  providers: [ProviderAuthService, ProviderProfileService, ProviderOperatorsService, ProviderAdminService, ProviderOtpService, ProviderMailerService],
  exports: [ProviderAuthService, ProviderOtpService],
})
export class ProviderModule {}
