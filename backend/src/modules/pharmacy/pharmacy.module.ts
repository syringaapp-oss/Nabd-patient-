import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PharmacyOrderSchema, PharmacyAllocationSchema, PrescriptionIntakeSchema, PharmacySubstituteMapSchema, PharmacyLowStockAlertSchema } from './schemas/pharmacy.schema';
import { PharmacyInventoryItem, PharmacyInventoryItemSchema, ProviderScoreSnapshot, ProviderScoreSnapshotSchema } from '../provider/schemas/capabilities.schema';
import { ProviderAccountSchema, ProviderProfileSchema } from '../provider/schemas';
import { ProviderAvailabilitySchema } from '../provider/schemas/requests.schema';
import { PharmacyOrderService } from './services/pharmacy-order.service';
import { PharmacyAllocationService } from './services/pharmacy-allocation.service';
import { SmartSplitService } from './services/smart-split.service';
import { PharmacyInventoryExtService } from './services/pharmacy-inventory-ext.service';
import { PharmacySeedService } from './services/pharmacy-seed.service';
import { PharmacyNotificationService } from './services/pharmacy-notification.service';
import { PatientPharmacyController, ProviderPharmacyController, ProviderInventoryExtController, AdminPharmacyController } from './pharmacy.controllers';
import { NotificationsModule } from '../notifications/notifications.module';
import { GeoEngineService } from '../provider/services/geo-engine.service';
import { ProviderModule } from '../provider/provider.module';

@Module({
  imports: [
    NotificationsModule,
    ProviderModule,
    MongooseModule.forFeature([
      { name: 'PharmacyOrder', schema: PharmacyOrderSchema },
      { name: 'PharmacyAllocation', schema: PharmacyAllocationSchema },
      { name: 'PrescriptionIntake', schema: PrescriptionIntakeSchema },
      { name: 'PharmacySubstituteMap', schema: PharmacySubstituteMapSchema },
      { name: 'PharmacyLowStockAlert', schema: PharmacyLowStockAlertSchema },
      // Re-register existing models needed by the smart split engine:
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
    GeoEngineService,
  ],
  controllers: [
    PatientPharmacyController,
    ProviderPharmacyController,
    ProviderInventoryExtController,
    AdminPharmacyController,
  ],
})
export class PharmacyModule {}
