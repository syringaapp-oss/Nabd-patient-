import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import {
  ProviderAccountSchema, ProviderProfileSchema, ProviderDocumentSchema,
  ProviderBankAccountSchema, ProviderOperatorSchema, ProviderOtpCodeSchema, ProviderAuditLogSchema,
} from './schemas';
import {
  ProviderRequestSchema, ProviderNotificationSchema, ProviderAvailabilitySchema,
} from './schemas/requests.schema';
import { StorageModule } from '../storage/storage.module';
import { ProviderAuthService } from './services/provider-auth.service';
import { ProviderProfileService } from './services/provider-profile.service';
import { ProviderOperatorsService } from './services/provider-operators.service';
import { ProviderAdminService } from './services/provider-admin.service';
import { ProviderOtpService } from './services/provider-otp.service';
import { ProviderMailerService } from './services/provider-mailer.service';
import { ProviderRequestEngineService } from './services/provider-request-engine.service';
import { ProviderNotificationsService } from './services/provider-notifications.service';
import { ProviderScheduleService } from './services/provider-schedule.service';
import { ProviderDashboardService } from './services/provider-dashboard.service';
import { ProviderSeedService } from './services/provider-seed.service';
import {
  ProviderAuthController, ProviderProfileController, ProviderOperatorsController, ProviderAdminController,
  ProviderRequestsController, ProviderNotificationsController, ProviderScheduleController, ProviderDashboardController,
} from './provider.controllers';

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
      { name: 'ProviderRequest', schema: ProviderRequestSchema },
      { name: 'ProviderNotification', schema: ProviderNotificationSchema },
      { name: 'ProviderAvailability', schema: ProviderAvailabilitySchema },
    ]),
    JwtModule.registerAsync({ useFactory: () => ({ secret: process.env.JWT_SECRET || 'change-me', signOptions: { expiresIn: '14d' } }) }),
    StorageModule,
  ],
  controllers: [
    ProviderAuthController,
    ProviderProfileController,
    ProviderOperatorsController,
    ProviderAdminController,
    ProviderRequestsController,
    ProviderNotificationsController,
    ProviderScheduleController,
    ProviderDashboardController,
  ],
  providers: [
    ProviderAuthService,
    ProviderProfileService,
    ProviderOperatorsService,
    ProviderAdminService,
    ProviderOtpService,
    ProviderMailerService,
    ProviderRequestEngineService,
    ProviderNotificationsService,
    ProviderScheduleService,
    ProviderDashboardService,
    ProviderSeedService,
  ],
  exports: [ProviderAuthService, ProviderOtpService, ProviderRequestEngineService, ProviderNotificationsService],
})
export class ProviderModule {}
