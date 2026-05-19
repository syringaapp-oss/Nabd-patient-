import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ProvidersService } from './providers.service';
import { CurrentUser, JwtAuthGuard, Public, Roles } from '../../common/auth.guard';
import { ProviderType, ProviderStatus, UserRole } from '../../common/enums';

@Controller('providers')
@UseGuards(JwtAuthGuard)
export class ProvidersController {
  constructor(private svc: ProvidersService) {}

  /** Public self-registration */
  @Public()
  @Post('apply')
  apply(@Body() body: any) {
    return this.svc.apply(body);
  }

  /** Public listing for patient app */
  @Public()
  @Get()
  list(@Query('type') type: ProviderType, @Query('city') city: string) {
    return this.svc.listPublic(type, city);
  }

  @Public()
  @Get(':id')
  one(@Param('id') id: string) {
    return this.svc.getById(id);
  }

  /** My own provider profile */
  @Get('me/profile')
  @Roles(UserRole.DOCTOR, UserRole.PHARMACY, UserRole.HOSPITAL, UserRole.LAB, UserRole.RADIOLOGY, UserRole.HOME_CARE)
  mine(@CurrentUser('id') id: string) {
    return this.svc.myProfile(id);
  }

  // ============ Admin ============
  @Post('admin/create')
  @Roles(UserRole.ADMIN)
  adminCreate(@Body() body: any, @CurrentUser() admin: any) {
    return this.svc.adminCreate(body, admin);
  }

  @Get('admin/all')
  @Roles(UserRole.ADMIN)
  adminAll(@Query('type') type: ProviderType, @Query('status') status: ProviderStatus, @Query('search') search: string) {
    return this.svc.listAll(type, status, search);
  }

  @Get('admin/pending')
  @Roles(UserRole.ADMIN)
  pending() {
    return this.svc.listPending();
  }

  @Post(':id/approve')
  @Roles(UserRole.ADMIN)
  approve(@Param('id') id: string, @CurrentUser() admin: any) {
    return this.svc.approve(id, admin);
  }

  @Post(':id/reject')
  @Roles(UserRole.ADMIN)
  reject(@Param('id') id: string, @CurrentUser() admin: any, @Body() body: { reason?: string }) {
    return this.svc.reject(id, admin, body?.reason || '');
  }

  @Post(':id/suspend')
  @Roles(UserRole.ADMIN)
  suspend(@Param('id') id: string, @CurrentUser() admin: any, @Body() body: { reason?: string }) {
    return this.svc.suspend(id, admin, body?.reason || '');
  }

  /** Admin: seed sample lab/radiology/home_care/hospital providers (idempotent — skips existing). */
  @Post('admin/seed-demo')
  @Roles(UserRole.ADMIN)
  seedDemo() {
    return this.svc.seedDemoProviders();
  }
}
