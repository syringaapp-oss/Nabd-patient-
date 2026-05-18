import { Body, Controller, Get, Param, Post, Patch, UseGuards, Query, ForbiddenException } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, Roles } from '../../common/auth.guard';
import { UserRole } from '../../common/enums';
import { PharmacyOrderService } from './services/pharmacy-order.service';
import { PharmacyAllocationService } from './services/pharmacy-allocation.service';
import { PharmacyInventoryExtService } from './services/pharmacy-inventory-ext.service';
import { PharmacySeedService } from './services/pharmacy-seed.service';
import { SmartSplitService } from './services/smart-split.service';

// =========================================================================
//  PATIENT ENDPOINTS (/api/v2/patient/pharmacy/*)
// =========================================================================
@Controller('patient/pharmacy')
@UseGuards(JwtAuthGuard)
@Roles(UserRole.PATIENT)
export class PatientPharmacyController {
  constructor(private orders: PharmacyOrderService) {}
  @Post('orders') create(@CurrentUser() u: any, @Body() b: any) { return this.orders.create(u, b); }
  @Get('orders') list(@CurrentUser() u: any, @Query('status') status?: string) { return this.orders.list(u, status); }
  @Get('orders/:id') detail(@CurrentUser() u: any, @Param('id') id: string) { return this.orders.detail(u, id); }
  @Patch('orders/:id') update(@CurrentUser() u: any, @Param('id') id: string, @Body() b: any) { return this.orders.update(u, id, b); }
  @Post('orders/:id/submit') submit(@CurrentUser() u: any, @Param('id') id: string) { return this.orders.submit(u, id); }
  @Post('orders/:id/cancel') cancel(@CurrentUser() u: any, @Param('id') id: string, @Body() b: any) { return this.orders.cancel(u, id, b?.reason || ''); }
}

// =========================================================================
//  PROVIDER PHARMACY ENDPOINTS (/api/v2/provider/pharmacy/*)
// =========================================================================
@Controller('provider/pharmacy')
@UseGuards(JwtAuthGuard)
export class ProviderPharmacyController {
  constructor(
    private allocs: PharmacyAllocationService,
    private inv: PharmacyInventoryExtService,
  ) {}

  @Get('allocations') list(@CurrentUser() u: any, @Query('status') status?: string) {
    if (u?.role !== 'provider') throw new ForbiddenException();
    return this.allocs.listForProvider(u, status);
  }
  @Get('allocations/:id') detail(@CurrentUser() u: any, @Param('id') id: string) {
    if (u?.role !== 'provider') throw new ForbiddenException();
    return this.allocs.detail(u, id);
  }
  @Post('allocations/:id/items/:itemId') itemAction(@CurrentUser() u: any, @Param('id') id: string, @Param('itemId') itemId: string, @Body() b: any) {
    return this.allocs.itemAction(u, id, itemId, b);
  }
  @Post('allocations/:id/confirm') confirm(@CurrentUser() u: any, @Param('id') id: string) { return this.allocs.confirm(u, id); }
  @Post('allocations/:id/preparing') preparing(@CurrentUser() u: any, @Param('id') id: string) { return this.allocs.preparing(u, id); }
  @Post('allocations/:id/ready') ready(@CurrentUser() u: any, @Param('id') id: string) { return this.allocs.ready(u, id); }
  @Post('allocations/:id/out-for-delivery') out(@CurrentUser() u: any, @Param('id') id: string, @Body() b: any) { return this.allocs.outForDelivery(u, id, b); }
  @Post('allocations/:id/delivered') delivered(@CurrentUser() u: any, @Param('id') id: string) { return this.allocs.delivered(u, id); }
  @Post('allocations/:id/cancel') cancel(@CurrentUser() u: any, @Param('id') id: string, @Body() b: any) { return this.allocs.cancel(u, id, b?.reason || ''); }
}

// =========================================================================
//  PROVIDER INVENTORY EXTENDED (/api/v2/provider/inventory/*)
// =========================================================================
@Controller('provider/inventory')
@UseGuards(JwtAuthGuard)
export class ProviderInventoryExtController {
  constructor(private svc: PharmacyInventoryExtService) {}
  @Get('search') search(@CurrentUser() u: any, @Query('q') q?: string, @Query('barcode') bc?: string) { return this.svc.search(u, q, bc); }
  @Post(':id/restock') restock(@CurrentUser() u: any, @Param('id') id: string, @Body() b: any) { return this.svc.restock(u, id, Number(b?.qty) || 0); }
  @Get('low-stock-alerts') alerts(@CurrentUser() u: any) { return this.svc.listLowStockAlerts(u); }
  @Post('low-stock-alerts/:id/ack') ack(@CurrentUser() u: any, @Param('id') id: string) { return this.svc.acknowledgeAlert(u, id); }
}

// =========================================================================
//  ADMIN ENDPOINTS (/api/v2/admin/pharmacy/*)
// =========================================================================
@Controller('admin/pharmacy')
@UseGuards(JwtAuthGuard)
@Roles(UserRole.ADMIN)
export class AdminPharmacyController {
  constructor(
    private seedSvc: PharmacySeedService,
    private split: SmartSplitService,
    private allocs: PharmacyAllocationService,
  ) {}
  @Post('seed') seed(@CurrentUser() u: any) { return this.seedSvc.seed(u); }
  @Post('seed/sample-order') sampleOrder(@CurrentUser() u: any, @Body() b: any) { return this.seedSvc.seedSampleOrder(b?.patient_account_id || u.id); }
  @Post('split/:orderId') manualSplit(@Param('orderId') id: string) { return this.split.runForOrder(id); }
  @Post('expire-stale-allocations') expireStale() { return this.allocs.expireStale(); }
}
