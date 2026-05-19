import { Controller, Get, Post, Body, Param, Query, Patch } from '@nestjs/common';
import { RadiologyOpsService } from './radiology.service';
import { Public, CurrentUser } from '../../common/auth.guard';

@Controller('radiology')
export class RadiologyController {
  constructor(private readonly svc: RadiologyOpsService) {}

  @Public() @Get('services')
  services(
    @Query('modality') m?: string,
    @Query('body_part') bp?: string,
    @Query('search') q?: string,
    @Query('home_only') ho?: string,
  ) {
    return this.svc.list({ modality: m, body_part: bp, search: q, home_only: ho === '1' });
  }

  @Public() @Get('modalities')
  modalities() { return this.svc.modalities(); }

  @Public() @Get('services/:id')
  one(@Param('id') id: string) { return this.svc.getById(id); }

  @Post('bookings')
  book(@Body() body: any, @CurrentUser() user: any) { return this.svc.book(user, body); }

  @Get('bookings/mine')
  mine(@CurrentUser() user: any) { return this.svc.mineFor(user); }

  @Get('bookings/:id')
  oneBooking(@Param('id') id: string, @CurrentUser() user: any) { return this.svc.getBooking(id, user); }

  @Post('bookings/:id/cancel')
  cancel(@Param('id') id: string, @CurrentUser() user: any) { return this.svc.cancel(id, user); }

  @Patch('bookings/:id/state')
  transition(@Param('id') id: string, @Body() body: any, @CurrentUser() user: any) {
    return this.svc.transition(id, body.state, user, body.note);
  }

  @Post('bookings/:id/publish-report')
  publish(@Param('id') id: string, @Body() body: any, @CurrentUser() user: any) {
    return this.svc.publishReport(id, body, user);
  }

  @Get('reports/mine')
  myReports(@CurrentUser() user: any) { return this.svc.myReports(user); }

  @Post('bookings/:id/documents')
  uploadDoc(@Param('id') id: string, @Body() body: any, @CurrentUser() user: any) {
    return this.svc.addDocument(id, user, body);
  }

  @Patch('bookings/:id/insurance')
  updateIns(@Param('id') id: string, @Body() body: any, @CurrentUser() user: any) {
    return this.svc.updateInsuranceStatus(id, user, body.status, body.reason);
  }

  @Get('provider/inbox')
  providerInbox(@Query('status') st: string | undefined, @CurrentUser() user: any) {
    return this.svc.listForProvider(user, st);
  }

  @Post('bookings/:id/assign-technician')
  assignTech(@Param('id') id: string, @Body() body: any, @CurrentUser() user: any) {
    return this.svc.assignTechnician(id, user, body || {});
  }

  @Post('bookings/:id/upload-report')
  uploadReport(@Param('id') id: string, @Body() body: any, @CurrentUser() user: any) {
    return this.svc.uploadReport(id, user, body || {});
  }

  @Get('admin/all')
  adminAll(@Query() q: any) {
    return this.svc.adminListAll({ status: q.status, insurance_status: q.insurance_status, location_type: q.location_type, limit: q.limit ? parseInt(q.limit, 10) : undefined });
  }
}
