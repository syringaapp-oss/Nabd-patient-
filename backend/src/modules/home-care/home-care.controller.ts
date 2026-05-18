import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { HomeCareSvc } from './home-care.service';
import { Public, CurrentUser } from '../../common/auth.guard';

@Controller('home-care')
export class HomeCareController {
  constructor(private readonly svc: HomeCareSvc) {}

  @Public() @Get('services')
  services(@Query('category') c?: string, @Query('search') q?: string, @Query('duration') d?: string) {
    return this.svc.list({ category: c, search: q, duration: d });
  }

  @Public() @Get('categories')
  categories() { return this.svc.categoryCounts(); }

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
}
