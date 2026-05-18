import { Controller, Get, Post, Patch, Delete, Body, Param, Query } from '@nestjs/common';
import { HealthService } from './health.service';
import { CurrentUser } from '../../common/auth.guard';

@Controller('health')
export class HealthModuleController {
  constructor(private readonly svc: HealthService) {}

  @Get('vitals')
  list(@CurrentUser() user: any, @Query('type') t?: string, @Query('limit') l?: string) {
    return this.svc.listVitals(user, t, l ? parseInt(l, 10) : 100);
  }
  @Get('vitals/latest')
  latest(@CurrentUser() user: any) { return this.svc.latestVitals(user); }
  @Post('vitals')
  add(@CurrentUser() user: any, @Body() body: any) { return this.svc.addVital(user, body); }
  @Patch('vitals/:id')
  edit(@CurrentUser() user: any, @Param('id') id: string, @Body() body: any) { return this.svc.updateVital(user, id, body); }
  @Delete('vitals/:id')
  del(@CurrentUser() user: any, @Param('id') id: string) { return this.svc.deleteVital(user, id); }

  @Get('reminders')
  rl(@CurrentUser() user: any, @Query('active') a?: string) { return this.svc.listReminders(user, a !== '0'); }
  @Post('reminders')
  rc(@CurrentUser() user: any, @Body() body: any) { return this.svc.createReminder(user, body); }
  @Post('reminders/:id/log')
  rlg(@CurrentUser() user: any, @Param('id') id: string, @Body() body: any) {
    return this.svc.logReminder(user, id, body.status, body.time_key || '');
  }
  @Patch('reminders/:id')
  rt(@CurrentUser() user: any, @Param('id') id: string, @Body() body: any) {
    if (typeof body.active === 'boolean') return this.svc.toggleReminder(user, id, body.active);
    return { ok: false };
  }
  @Delete('reminders/:id')
  rd(@CurrentUser() user: any, @Param('id') id: string) { return this.svc.deleteReminder(user, id); }
}
