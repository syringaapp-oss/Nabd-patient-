import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { CareService } from './care.service';
import { JwtAuthGuard, Public } from '../../common/auth.guard';

@Controller('care')
@UseGuards(JwtAuthGuard)
export class CareController {
  constructor(private svc: CareService) {}

  @Public()
  @Get('specialties')
  specialties() {
    return this.svc.specialties();
  }

  @Public()
  @Get('doctors')
  doctors(
    @Query('specialty') specialty?: string,
    @Query('service_type') service_type?: 'clinic' | 'video' | 'home',
    @Query('available_today') available_today?: string,
    @Query('q') q?: string,
    @Query('city') city?: string,
    @Query('sort') sort?: 'rating' | 'price_asc' | 'price_desc' | 'experience',
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.svc.listDoctors({
      specialty, service_type,
      available_today: available_today === 'true' || available_today === '1',
      q, city, sort,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }

  @Public()
  @Get('doctors/:id')
  doctor(@Param('id') id: string) {
    return this.svc.doctorById(id);
  }

  @Public()
  @Get('doctors/:id/slots')
  slots(
    @Param('id') id: string,
    @Query('date') date: string,
    @Query('service_type') service_type: 'clinic' | 'video' | 'home',
  ) {
    return this.svc.doctorSlots(id, date, service_type);
  }

  @Public()
  @Get('search')
  search(@Query('q') q: string) {
    return this.svc.smartSearch(q || '');
  }
}
