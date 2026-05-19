import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  PharmacyOrderSchema, PharmacyAllocationSchema, PrescriptionIntakeSchema,
  PharmacySubstituteMapSchema, PharmacyLowStockAlertSchema,
  PharmacyBroadcastSchema, PharmacyChatThreadSchema, PharmacyChatMessageSchema,
  DrugShortageFlagSchema,
} from './schemas/pharmacy.schema';
import { PharmacyInventoryItemSchema, ProviderScoreSnapshotSchema } from '../provider/schemas/capabilities.schema';
import { ProviderAccountSchema, ProviderProfileSchema } from '../provider/schemas';
import { ProviderAvailabilitySchema } from '../provider/schemas/requests.schema';
import { PharmacyOrderService } from './services/pharmacy-order.service';
import { PharmacyAllocationService } from './services/pharmacy-allocation.service';
import { SmartSplitService } from './services/smart-split.service';
import { PharmacyInventoryExtService } from './services/pharmacy-inventory-ext.service';
import { PharmacySeedService } from './services/pharmacy-seed.service';
import { PharmacyNotificationService } from './services/pharmacy-notification.service';
import { PharmacyBroadcastService } from './services/pharmacy-broadcast.service';
import { PharmacyChatService } from './services/pharmacy-chat.service';
import { PharmacyShortageService } from './services/pharmacy-shortage.service';
import {
  PatientPharmacyController, ProviderPharmacyController,
  ProviderInventoryExtController, AdminPharmacyController,
  ProviderBroadcastController, AdminBroadcastController,
  PharmacyChatController, AdminPharmacyChatController,
  ProviderShortageController, AdminShortageController, PatientShortageController,
} from './pharmacy.controllers';
import { NotificationsModule } from '../notifications/notifications.module';
import { GeoEngineService } from '../provider/services/geo-engine.service';
import { ProviderModule } from '../provider/provider.module';
import { WorkflowEngineModule } from '../workflow-engine/workflow-engine.module';

@Module({
  imports: [
    NotificationsModule,
    ProviderModule,
    WorkflowEngineModule,
    MongooseModule.forFeature([
      { name: 'PharmacyOrder', schema: PharmacyOrderSchema },
      { name: 'PharmacyAllocation', schema: PharmacyAllocationSchema },
      { name: 'PrescriptionIntake', schema: PrescriptionIntakeSchema },
      { name: 'PharmacySubstituteMap', schema: PharmacySubstituteMapSchema },
      { name: 'PharmacyLowStockAlert', schema: PharmacyLowStockAlertSchema },
      { name: 'PharmacyBroadcast', schema: PharmacyBroadcastSchema },
      { name: 'PharmacyChatThread', schema: PharmacyChatThreadSchema },
      { name: 'PharmacyChatMessage', schema: PharmacyChatMessageSchema },
      { name: 'DrugShortageFlag', schema: DrugShortageFlagSchema },
      // Re-register existing models needed by smart-split + broadcast engines:
      { name: 'PharmacyInventoryItem', schema: PharmacyInventoryItemSchema },
      { name: 'ProviderScoreSnapshot', schema: ProviderScoreSnapshotSchema },
      { name: 'ProviderAccount', schema: ProviderAccountSchema },
      { name: 'ProviderAccountProfile', schema: ProviderProfileSchema },
      { name: 'ProviderAvailability', schema: ProviderAvailabilitySchema },
    ]),
  ],
  providers: [
    PharmacyOrderService,
    PharmacyAllocationService,
    SmartSplitService,
    PharmacyInventoryExtService,
    PharmacySeedService,
    PharmacyNotificationService,
    PharmacyBroadcastService,
    PharmacyChatService,
    PharmacyShortageService,
    GeoEngineService,
  ],
  controllers: [
    PatientPharmacyController,
    ProviderPharmacyController,
    ProviderInventoryExtController,
    AdminPharmacyController,
    ProviderBroadcastController,
    AdminBroadcastController,
    PharmacyChatController,
    AdminPharmacyChatController,
    ProviderShortageController,
    AdminShortageController,
    PatientShortageController,
  ],
})
export class PharmacyModule {}
