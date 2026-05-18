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
import {
  PharmacyInventoryItemSchema, LabTestCatalogItemSchema, RadiologyServiceCatalogItemSchema,
  DoctorSessionTypeSchema, HomeCareServiceCatalogItemSchema, ProviderDeliveryZoneSchema,
  ProviderScheduleSlotSchema, ProviderAssignmentAttemptSchema, ProviderScoreSnapshotSchema,
} from './schemas/capabilities.schema';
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
import { ServiceCapabilityService } from './services/service-capability.service';
import { GeoEngineService } from './services/geo-engine.service';
import { SchedulingEngineService } from './services/scheduling-engine.service';
import { ProviderScoringService } from './services/provider-scoring.service';
import { ProviderMatchingService } from './services/provider-matching.service';
import { AssignmentStrategyService } from './services/assignment-strategy.service';
import {
  ProviderAuthController, ProviderProfileController, ProviderOperatorsController, ProviderAdminController,
  ProviderRequestsController, ProviderNotificationsController, ProviderScheduleController, ProviderDashboardController,
  ProviderCapabilitiesController, ProviderZonesController, ProviderScheduleSlotsController, ProviderScoreController,
  AdminMatchingController,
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
      // Phase 1C
      { name: 'PharmacyInventoryItem', schema: PharmacyInventoryItemSchema },
      { name: 'LabTestCatalogItem', schema: LabTestCatalogItemSchema },
      { name: 'RadiologyServiceCatalogItem', schema: RadiologyServiceCatalogItemSchema },
      { name: 'DoctorSessionType', schema: DoctorSessionTypeSchema },
      { name: 'HomeCareServiceCatalogItem', schema: HomeCareServiceCatalogItemSchema },
      { name: 'ProviderDeliveryZone', schema: ProviderDeliveryZoneSchema },
      { name: 'ProviderScheduleSlot', schema: ProviderScheduleSlotSchema },
      { name: 'ProviderAssignmentAttempt', schema: ProviderAssignmentAttemptSchema },
      { name: 'ProviderScoreSnapshot', schema: ProviderScoreSnapshotSchema },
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
    // Phase 1C
    ProviderCapabilitiesController,
    ProviderZonesController,
    ProviderScheduleSlotsController,
    ProviderScoreController,
    AdminMatchingController,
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
    // Phase 1C
    ServiceCapabilityService,
    GeoEngineService,
    SchedulingEngineService,
    ProviderScoringService,
    ProviderMatchingService,
    AssignmentStrategyService,
  ],
  exports: [
    ProviderAuthService, ProviderOtpService, ProviderRequestEngineService, ProviderNotificationsService,
    ProviderMatchingService, AssignmentStrategyService, ServiceCapabilityService, ProviderScoringService,
  ],
})
export class ProviderModule {}
