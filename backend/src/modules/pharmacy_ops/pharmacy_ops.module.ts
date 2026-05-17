import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PharmacyOpsController } from './pharmacy_ops.controller';
import { PharmacyOpsService } from './pharmacy_ops.service';
import { Order, OrderSchema } from '../../schemas/order.schema';
import { Medicine, MedicineSchema } from '../../schemas/medicine.schema';
import { PharmacyInventory, PharmacyInventorySchema } from '../../schemas/inventory.schema';
import { OrdersModule } from '../orders/orders.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
      { name: Medicine.name, schema: MedicineSchema },
      { name: PharmacyInventory.name, schema: PharmacyInventorySchema },
    ]),
    OrdersModule,
  ],
  controllers: [PharmacyOpsController],
  providers: [PharmacyOpsService],
})
export class PharmacyOpsModule {}
