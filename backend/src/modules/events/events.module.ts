import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SystemEvent, SystemEventSchema } from './system-event.schema';
import { EventBusService } from './event-bus.service';
import { AdminEventsController } from './events.controllers';

@Global()
@Module({
  imports: [MongooseModule.forFeature([{ name: 'SystemEvent', schema: SystemEventSchema }])],
  controllers: [AdminEventsController],
  providers: [EventBusService],
  exports: [EventBusService],
})
export class EventsModule {}
