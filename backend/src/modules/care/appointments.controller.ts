import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AppointmentsService } from './appointments.service';
import { CurrentUser, JwtAuthGuard, Roles } from '../../common/auth.guard';
import { UserRole } from '../../common/enums';
import { ApptState } from '../../schemas/appointment.schema';

@Controller('care/appointments')
@UseGuards(JwtAuthGuard)
export class AppointmentsController {
  constructor(private svc: AppointmentsService) {}

  // Patient creates appointment
  @Post()
  create(@Body() body: any, @CurrentUser() user: any) {
    return this.svc.create(user, body);
  }

  @Get()
  mine(@CurrentUser() user: any, @Query('status') status?: ApptState) {
    return this.svc.listMine(user, status);
  }

  @Get(':id')
  one(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.one(user, id);
  }

  @Patch(':id/cancel')
  cancel(@Param('id') id: string, @CurrentUser() user: any, @Body() body: { reason?: string }) {
    return this.svc.cancel(id, user, body?.reason);
  }

  @Patch(':id/reschedule')
  reschedule(@Param('id') id: string, @CurrentUser() user: any, @Body() body: { slot_start: string }) {
    return this.svc.reschedule(id, user, body);
  }

  // Doctor / admin only
  @Patch(':id/confirm')
  @Roles(UserRole.DOCTOR, UserRole.ADMIN)
  confirm(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.confirm(id, user);
  }

  @Patch(':id/check-in')
  @Roles(UserRole.DOCTOR, UserRole.ADMIN, UserRole.PATIENT)
  checkIn(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.checkIn(id, user);
  }

  @Patch(':id/start')
  @Roles(UserRole.DOCTOR, UserRole.ADMIN)
  start(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.start(id, user);
  }

  @Patch(':id/complete')
  @Roles(UserRole.DOCTOR, UserRole.ADMIN)
  complete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.complete(id, user);
  }
}
