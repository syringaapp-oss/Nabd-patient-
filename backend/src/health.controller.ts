import { Controller, Get } from '@nestjs/common';
import { Public } from './common/auth.guard';

@Controller()
export class HealthController {
  @Public()
  @Get()
  root() {
    return {
      app: 'Nabd Healthcare OS (NestJS)',
      status: 'ok',
      time: new Date().toISOString(),
      version: '1.0.0',
    };
  }
  @Public()
  @Get('health')
  health() {
    return { ok: true, time: new Date().toISOString() };
  }
}
