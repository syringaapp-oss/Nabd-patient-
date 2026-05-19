import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { DispatchService } from './dispatch.service';
import { Order, OrderSchema } from '../../schemas/order.schema';
import { Medicine, MedicineSchema } from '../../schemas/medicine.schema';
import { Delivery, DeliverySchema } from '../../schemas/delivery.schema';
import { ProviderProfile, ProviderProfileSchema } from '../../schemas/provider-profile.schema';
import { PharmacyInventory, PharmacyInventorySchema } from '../../schemas/inventory.schema';
import { WorkflowEngineModule } from '../workflow-engine/workflow-engine.module';

@Module({
  imports: [
    WorkflowEngineModule,
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
      { name: Medicine.name, schema: MedicineSchema },
      { name: Delivery.name, schema: DeliverySchema },
      { name: ProviderProfile.name, schema: ProviderProfileSchema },
      { name: PharmacyInventory.name, schema: PharmacyInventorySchema },
    ]),
  ],
  controllers: [OrdersController],
  providers: [OrdersService, DispatchService],
  exports: [OrdersService, DispatchService],
})
export class OrdersModule {}
