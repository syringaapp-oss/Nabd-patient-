import { Controller, Post, Get, Patch, Delete, Body, Param, Query, Req } from '@nestjs/common';
import { ProviderAuthService } from './services/provider-auth.service';
import { ProviderProfileService } from './services/provider-profile.service';
import { ProviderOperatorsService } from './services/provider-operators.service';
import { ProviderAdminService } from './services/provider-admin.service';
import { ProviderRequestEngineService } from './services/provider-request-engine.service';
import { ProviderNotificationsService } from './services/provider-notifications.service';
import { ProviderScheduleService } from './services/provider-schedule.service';
import { ProviderDashboardService } from './services/provider-dashboard.service';
import { ProviderSeedService } from './services/provider-seed.service';
import { ServiceCapabilityService } from './services/service-capability.service';
import { SchedulingEngineService } from './services/scheduling-engine.service';
import { ProviderScoringService } from './services/provider-scoring.service';
import { ProviderMatchingService } from './services/provider-matching.service';
import { AssignmentStrategyService } from './services/assignment-strategy.service';
import { Public, CurrentUser, Roles } from '../../common/auth.guard';
import { UserRole } from '../../common/enums';
import { OtpPurpose } from './schemas';

function meta(req: any) { return { ip: req?.ip || req?.headers?.['x-forwarded-for'], ua: req?.headers?.['user-agent'] }; }

@Controller('provider/auth')
export class ProviderAuthController {
  constructor(private readonly svc: ProviderAuthService) {}
  @Public() @Post('register')
  register(@Body() body: any, @Req() req: any) { return this.svc.register({ ...body, meta: meta(req) }); }
  @Public() @Post('login')
  login(@Body() body: any, @Req() req: any) { return this.svc.login({ ...body, meta: meta(req) }); }
  @Public() @Post('send-otp')
  sendOtp(@Body() body: any, @Req() req: any) {
    const purpose: OtpPurpose = body.purpose || OtpPurpose.EMAIL_VERIFICATION;
    return this.svc.sendOtp({ email: body.email, purpose, meta: meta(req) });
  }
  @Public() @Post('verify-email')
  verifyEmail(@Body() body: any, @Req() req: any) { return this.svc.verifyEmail({ email: body.email, code: body.code, meta: meta(req) }); }
  @Public() @Post('forgot-password')
  forgot(@Body() body: any, @Req() req: any) { return this.svc.forgotPassword({ email: body.email, meta: meta(req) }); }
  @Public() @Post('reset-password')
  reset(@Body() body: any, @Req() req: any) { return this.svc.resetPassword({ email: body.email, code: body.code, new_password: body.new_password, meta: meta(req) }); }
  @Get('me')
  me(@CurrentUser() user: any) { return this.svc.me(user); }
}

@Controller('provider')
export class ProviderProfileController {
  constructor(private readonly svc: ProviderProfileService) {}
  @Get('profile') get(@CurrentUser() u: any) { return this.svc.getProfile(u); }
  @Patch('profile') update(@CurrentUser() u: any, @Body() body: any) { return this.svc.updateProfile(u, body); }
  @Post('profile/phones') addPhone(@CurrentUser() u: any, @Body() body: any) { return this.svc.addPhone(u, body); }
  @Delete('profile/phones/:phone_id') removePhone(@CurrentUser() u: any, @Param('phone_id') pid: string) { return this.svc.removePhone(u, pid); }

  @Post('kyc/documents') uploadDoc(@CurrentUser() u: any, @Body() body: any) { return this.svc.uploadDocument(u, body); }
  @Get('kyc/documents') listDocs(@CurrentUser() u: any) { return this.svc.listDocuments(u); }

  @Post('bank-account') upsertBank(@CurrentUser() u: any, @Body() body: any) { return this.svc.upsertBank(u, body); }
  @Get('bank-account') getBank(@CurrentUser() u: any) { return this.svc.getBank(u); }
  @Public() @Get('banks') banks() { return this.svc.banks_list(); }

  @Post('onboarding/submit') submit(@CurrentUser() u: any) { return this.svc.submitForApproval(u); }
}

@Controller('provider/operators')
export class ProviderOperatorsController {
  constructor(private readonly svc: ProviderOperatorsService) {}
  @Get() list(@CurrentUser() u: any) { return this.svc.list(u); }
  @Post('invite') invite(@CurrentUser() u: any, @Body() body: any) { return this.svc.invite(u, body); }
  @Public() @Post('accept-invite') accept(@Body() body: any) { return this.svc.acceptInvite(body); }
  @Patch(':id') update(@CurrentUser() u: any, @Param('id') id: string, @Body() body: any) { return this.svc.update(u, id, body); }
  @Post(':id/disable') disable(@CurrentUser() u: any, @Param('id') id: string, @Body() body: any) { return this.svc.disable(u, id, body?.reason); }
  @Post(':id/enable') enable(@CurrentUser() u: any, @Param('id') id: string) { return this.svc.enable(u, id); }
  @Delete(':id') revoke(@CurrentUser() u: any, @Param('id') id: string) { return this.svc.revoke(u, id); }
}

@Controller('admin/providers')
export class ProviderAdminController {
  constructor(private readonly svc: ProviderAdminService) {}
  @Get() list(@CurrentUser() u: any, @Query() q: any) { return this.svc.list(u, q); }
  @Get(':id') detail(@CurrentUser() u: any, @Param('id') id: string) { return this.svc.detail(u, id); }
  @Post(':id/approve') approve(@CurrentUser() u: any, @Param('id') id: string, @Body() body: any) { return this.svc.approve(u, id, body); }
  @Post(':id/reject') reject(@CurrentUser() u: any, @Param('id') id: string, @Body() body: any) { return this.svc.reject(u, id, body); }
  @Post(':id/request-changes') needsChanges(@CurrentUser() u: any, @Param('id') id: string, @Body() body: any) { return this.svc.requestChanges(u, id, body); }
  @Post(':id/suspend') suspend(@CurrentUser() u: any, @Param('id') id: string, @Body() body: any) { return this.svc.suspend(u, id, body); }
}

// ============================================================================
//  PHASE 1B — OPERATIONAL LAYER (Requests / Notifications / Schedule / Dashboard)
// ============================================================================

@Controller('provider/requests')
export class ProviderRequestsController {
  constructor(private readonly svc: ProviderRequestEngineService) {}
  @Get() list(@CurrentUser() u: any, @Query() q: any) { return this.svc.list(u, q); }
  @Get(':id') detail(@CurrentUser() u: any, @Param('id') id: string) { return this.svc.detail(u, id); }
  @Post(':id/accept') accept(@CurrentUser() u: any, @Param('id') id: string, @Body() body: any) { return this.svc.accept(u, id, body || {}); }
  @Post(':id/reject') reject(@CurrentUser() u: any, @Param('id') id: string, @Body() body: any) { return this.svc.reject(u, id, body || {}); }
  @Post(':id/start') start(@CurrentUser() u: any, @Param('id') id: string, @Body() body: any) { return this.svc.start(u, id, body || {}); }
  @Post(':id/complete') complete(@CurrentUser() u: any, @Param('id') id: string, @Body() body: any) { return this.svc.complete(u, id, body || {}); }
  @Post(':id/cancel') cancel(@CurrentUser() u: any, @Param('id') id: string, @Body() body: any) { return this.svc.cancel(u, id, body || {}); }
  @Post(':id/assign-staff') assignStaff(@CurrentUser() u: any, @Param('id') id: string, @Body() body: { staff_id: string; notes?: string }) { return this.svc.assignStaff(u, id, body); }
}

@Controller('provider/notifications')
export class ProviderNotificationsController {
  constructor(private readonly svc: ProviderNotificationsService) {}
  @Get() list(@CurrentUser() u: any, @Query() q: any) { return this.svc.list(u, q); }
  @Post(':id/read') markRead(@CurrentUser() u: any, @Param('id') id: string) { return this.svc.markRead(u, id); }
  @Post('read-all') markAllRead(@CurrentUser() u: any) { return this.svc.markAllRead(u); }
}

@Controller('provider/schedule')
export class ProviderScheduleController {
  constructor(private readonly svc: ProviderScheduleService) {}
  @Get() view(@CurrentUser() u: any, @Query() q: any) { return this.svc.view(u, q); }
}

@Controller('provider')
export class ProviderDashboardController {
  constructor(
    private readonly dash: ProviderDashboardService,
    private readonly seedSvc: ProviderSeedService,
  ) {}
  @Get('me') me(@CurrentUser() u: any) { return this.dash.me(u); }
  @Get('dashboard/stats') stats(@CurrentUser() u: any) { return this.dash.stats(u); }
  @Get('dashboard/recent') recent(@CurrentUser() u: any, @Query('limit') limit?: string) {
    return this.dash.recentRequests(u, parseInt(limit || '3', 10) || 3);
  }
  @Get('availability') getAvail(@CurrentUser() u: any) { return this.dash.getAvailability(u); }
  @Post('availability') setAvail(@CurrentUser() u: any, @Body() body: any) { return this.dash.setAvailability(u, body); }
  @Post('seed') seed(@CurrentUser() u: any) { return this.seedSvc.seed(u); }
  @Post('seed/reset') seedReset(@CurrentUser() u: any) { return this.seedSvc.resetSeed(u); }
}


// ============================================================================
//  PHASE 1C — Matching / Capabilities / Geo / Scheduling / Assignment / Scoring
// ============================================================================

@Controller('provider/capabilities')
export class ProviderCapabilitiesController {
  constructor(private readonly svc: ServiceCapabilityService) {}
  // Pharmacy inventory
  @Get('pharmacy') listPharma(@CurrentUser() u: any) { return this.svc.listPharmacy(u); }
  @Post('pharmacy') upsertPharma(@CurrentUser() u: any, @Body() body: any) { return this.svc.upsertPharmacy(u, body); }
  @Delete('pharmacy/:id') delPharma(@CurrentUser() u: any, @Param('id') id: string) { return this.svc.deletePharmacy(u, id); }
  // Lab tests
  @Get('lab') listLab(@CurrentUser() u: any) { return this.svc.listLab(u); }
  @Post('lab') upsertLab(@CurrentUser() u: any, @Body() body: any) { return this.svc.upsertLab(u, body); }
  @Delete('lab/:id') delLab(@CurrentUser() u: any, @Param('id') id: string) { return this.svc.deleteLab(u, id); }
  // Radiology
  @Get('radiology') listRad(@CurrentUser() u: any) { return this.svc.listRadiology(u); }
  @Post('radiology') upsertRad(@CurrentUser() u: any, @Body() body: any) { return this.svc.upsertRadiology(u, body); }
  @Delete('radiology/:id') delRad(@CurrentUser() u: any, @Param('id') id: string) { return this.svc.deleteRadiology(u, id); }
  // Doctor session types
  @Get('doctor-sessions') listDoc(@CurrentUser() u: any) { return this.svc.listDoctorSessions(u); }
  @Post('doctor-sessions') upsertDoc(@CurrentUser() u: any, @Body() body: any) { return this.svc.upsertDoctorSession(u, body); }
  @Delete('doctor-sessions/:id') delDoc(@CurrentUser() u: any, @Param('id') id: string) { return this.svc.deleteDoctorSession(u, id); }
  // Home care
  @Get('home-care') listHc(@CurrentUser() u: any) { return this.svc.listHomeCare(u); }
  @Post('home-care') upsertHc(@CurrentUser() u: any, @Body() body: any) { return this.svc.upsertHomeCare(u, body); }
  @Delete('home-care/:id') delHc(@CurrentUser() u: any, @Param('id') id: string) { return this.svc.deleteHomeCare(u, id); }
}

@Controller('provider/zones')
export class ProviderZonesController {
  constructor(private readonly svc: ServiceCapabilityService) {}
  @Get() list(@CurrentUser() u: any) { return this.svc.listZones(u); }
  @Post() upsert(@CurrentUser() u: any, @Body() body: any) { return this.svc.upsertZone(u, body); }
  @Delete(':id') del(@CurrentUser() u: any, @Param('id') id: string) { return this.svc.deleteZone(u, id); }
}

@Controller('provider/schedule-slots')
export class ProviderScheduleSlotsController {
  constructor(private readonly svc: SchedulingEngineService) {}
  @Get() list(@CurrentUser() u: any) { return this.svc.listSlots(u); }
  @Post() upsert(@CurrentUser() u: any, @Body() body: any) { return this.svc.upsertSlot(u, body); }
  @Delete(':id') del(@CurrentUser() u: any, @Param('id') id: string) { return this.svc.deleteSlot(u, id); }
}

@Controller('provider/score')
export class ProviderScoreController {
  constructor(private readonly svc: ProviderScoringService) {}
  @Get() me(@CurrentUser() u: any) { return this.svc.getMy(u); }
  @Post('recompute') recompute(@CurrentUser() u: any) { return this.svc.recompute(u.id); }
}

@Controller('admin/matching')
@Roles(UserRole.ADMIN)
export class AdminMatchingController {
  constructor(
    private readonly matching: ProviderMatchingService,
    private readonly assignment: AssignmentStrategyService,
  ) {}
  // Run matching for a request without modifying state
  @Get('preview/:requestId') preview(@CurrentUser() u: any, @Param('requestId') id: string, @Query('limit') limit?: string) {
    return this.matching.matchForRequest(id, parseInt(limit || '10', 10) || 10);
  }
  // Run matching ad-hoc with a custom payload (no DB record created)
  @Post('preview') previewAdHoc(@CurrentUser() u: any, @Body() body: any) {
    return this.matching.match(body || {});
  }
  // Dispatch (run strategy) for an existing unassigned request
  @Post('dispatch/:requestId') dispatch(@CurrentUser() u: any, @Param('requestId') id: string, @Body() body: any) {
    return this.assignment.dispatch(id, body?.timeout_seconds || 120);
  }
  // Manual assign
  @Post('assign/:requestId/:providerId') assign(@CurrentUser() u: any, @Param('requestId') rid: string, @Param('providerId') pid: string) {
    return this.assignment.manualAssign(u, rid, pid);
  }
  // List attempts for a request
  @Get('attempts/:requestId') attempts(@CurrentUser() u: any, @Param('requestId') id: string) {
    return this.assignment.listAttempts(u, id);
  }
  // Cron-style expiration sweep
  @Post('expire-stale') expireStale(@CurrentUser() u: any) {
    return this.assignment.expireStale();
  }
  // ADMIN seed: create a new UNASSIGNED request that triggers matching (real DB record).
  // Intended for testing flow end-to-end while patient-side ordering is not yet built.
  @Post('seed-unassigned') seedUnassigned(@CurrentUser() u: any, @Body() body: any) {
    const b = body || {};
    return this.assignment.createAndDispatch({
      type: b.type,
      patient: b.patient || { name: 'Test Patient' },
      payload: b.payload || {},
      summary_ar: b.summary_ar,
      summary_en: b.summary_en,
      amount_total: b.amount_total || 0,
      priority: b.priority,
      scheduled_at: b.scheduled_at ? new Date(b.scheduled_at) : undefined,
      patient_location: b.patient_location,
      strategy: b.strategy,
      timeout_seconds: b.timeout_seconds,
      seeded: true,
    });
  }
}
