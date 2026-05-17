import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DriversController } from './drivers.controller';
import { DriversService } from './drivers.service';
import { User, UserSchema } from '../../schemas/user.schema';
import { DriverShift, DriverShiftSchema } from '../../schemas/driver-shift.schema';
import { Order, OrderSchema } from '../../schemas/order.schema';
import { Delivery, DeliverySchema } from '../../schemas/delivery.schema';
import { RealtimeModule } from '../realtime/realtime.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: DriverShift.name, schema: DriverShiftSchema },
      { name: Order.name, schema: OrderSchema },
      { name: Delivery.name, schema: DeliverySchema },
    ]),
    RealtimeModule,
  ],
  controllers: [DriversController],
  providers: [DriversService],
  exports: [DriversService],
})
export class DriversModule {}
