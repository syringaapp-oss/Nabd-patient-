import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { CurrentUser, JwtAuthGuard, Roles } from '../../common/auth.guard';
import { UserRole } from '../../common/enums';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private users: UsersService) {}

  @Get('me/profile')
  myProfile(@CurrentUser('id') id: string) {
    return this.users.getPatientProfile(id);
  }

  @Patch('me/profile')
  updateMyProfile(@CurrentUser('id') id: string, @Body() body: any) {
    return this.users.updatePatientProfile(id, body);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  list(@Query('role') role: UserRole, @Query('search') search: string) {
    return this.users.listAll(role, search);
  }

  @Post(':id/toggle')
  @Roles(UserRole.ADMIN)
  toggle(@Param('id') id: string, @CurrentUser() by: any) {
    return this.users.toggle(id, by);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string, @CurrentUser() by: any) {
    return this.users.deleteUser(id, by);
  }
}
