import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { OrdersModule } from './modules/orders/orders.module';
import { PrescriptionsModule } from './modules/prescriptions/prescriptions.module';
import { MedicinesModule } from './modules/medicines/medicines.module';
import { EmergencyModule } from './modules/emergency/emergency.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { I18nCoreModule } from './modules/i18n/i18n.module';
import { AiModule } from './modules/ai/ai.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { EventsModule } from './modules/events/events.module';
import { ProvidersModule } from './modules/providers/providers.module';
import { SeedModule } from './modules/seed/seed.module';
import { DriversModule } from './modules/drivers/drivers.module';
import { PharmacyOpsModule } from './modules/pharmacy_ops/pharmacy_ops.module';
import { CareModule } from './modules/care/care.module';
import { LabsModule } from './modules/labs/labs.module';
import { HomeCareModule } from './modules/home-care/home-care.module';
import { HealthModule } from './modules/health/health.module';
import { SupportModule } from './modules/support/support.module';
import { CustomServicesModule } from './modules/custom-services/custom-services.module';
import { MedicalProfileModule } from './modules/medical-profile/medical-profile.module';
import { TimelineModule } from './modules/timeline/timeline.module';
import { SeoModule } from './modules/seo/seo.module';
import { RadiologyModule } from './modules/radiology/radiology.module';
import { MedicalReportsModule } from './modules/medical-reports/medical-reports.module';
import { ProviderModule } from './modules/provider/provider.module';
import { PharmacyModule } from './modules/pharmacy/pharmacy.module';
import { StorageModule } from './modules/storage/storage.module';
import { ServiceCatalogModule } from './modules/service-catalog/service-catalog.module';
import { CartModule } from './modules/cart/cart.module';
import { AdminAuthorityModule } from './modules/admin-authority/admin-authority.module';
import { ProviderOnboardingModule } from './modules/provider-onboarding/provider-onboarding.module';
import { UnifiedBookingsModule } from './modules/unified-bookings/unified-bookings.module';
import { AdminGovernanceModule } from './modules/admin-governance/admin-governance.module';
import { WorkflowEngineModule } from './modules/workflow-engine/workflow-engine.module';
import { BookingFlowModule } from './modules/booking-flow/booking-flow.module';
import { ProviderJobsModule } from './modules/provider-jobs/provider-jobs.module';
import { AdminCommandCenterModule } from './modules/admin-command-center/admin-command-center.module';
import { BusinessRulesModule } from './modules/business-rules/business-rules.module';
import { ConsistencyModule } from './modules/consistency/consistency.module';
import { EventReliabilityModule } from './modules/event-reliability/event-reliability.module';
import { OperationsSafetyModule } from './modules/operations-safety/operations-safety.module';
import { LegacyModule } from './modules/legacy/legacy.module';
import { BookingOpsModule } from './modules/booking-ops/booking-ops.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { SlotLocksModule } from './modules/slot-locks/slot-locks.module';
import { PushModule } from './modules/push/push.module';
import { SecurityModule } from './modules/security/security.module';
import { RealtimeSseModule } from './modules/realtime/realtime.sse';
import { ProviderOpsModule } from './modules/provider-ops/provider-ops.module';
import { PatientUxModule } from './modules/patient-ux/patient-ux.module';
import { ChatModule } from './modules/chat/chat.module';
import { HospitalStaffModule } from './modules/hospital-staff/hospital-staff.module';
import { HealthController } from './health.controller';
import { JwtAuthGuard } from './common/auth.guard';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      useFactory: () => ({
        uri: process.env.MONGO_URL || 'mongodb://localhost:27017',
        dbName: process.env.DB_NAME || 'nabd_nestjs',
      }),
    }),
    EventEmitterModule.forRoot({ wildcard: true, maxListeners: 50 }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 200 }]),
    I18nCoreModule,
    AuthModule,
    UsersModule,
    MedicinesModule,
    ProvidersModule,
    PrescriptionsModule,
    OrdersModule,
    EmergencyModule,
    AiModule,
    NotificationsModule,
    EventsModule,
    RealtimeModule,
    SeedModule,
    DriversModule,
    PharmacyOpsModule,
    CareModule,
    LabsModule,
    HomeCareModule,
    HealthModule,
    SupportModule,
    CustomServicesModule,
    MedicalProfileModule,
    TimelineModule,
    SeoModule,
    RadiologyModule,
    MedicalReportsModule,
    StorageModule,
    ProviderModule,
    PharmacyModule,
    ServiceCatalogModule,
    CartModule,
    AdminAuthorityModule,
    ProviderOnboardingModule,
    UnifiedBookingsModule,
    AdminGovernanceModule,
    WorkflowEngineModule,
    BookingFlowModule,
    ProviderJobsModule,
    AdminCommandCenterModule,
    BusinessRulesModule,
    ConsistencyModule,
    EventReliabilityModule,
    OperationsSafetyModule,
    LegacyModule,
    BookingOpsModule,
    PaymentsModule,
    SlotLocksModule,
    PushModule,
    SecurityModule,
    RealtimeSseModule,
    ProviderOpsModule,
    PatientUxModule,
    ChatModule,
    HospitalStaffModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AppModule {}
