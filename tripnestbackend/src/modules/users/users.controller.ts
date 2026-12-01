import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RolesPolicy } from '../../common/policies/roles.policy.js';
import { idSchema } from '../../common/validation.js';
import type { User } from '../auth/auth.types.js';
import {
  updateProfileSchema,
  updateRoleSchema,
  type UpdateProfileDto,
  type UpdateRoleDto,
} from './dto/user.dto.js';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // ---- The signed-in user ("me" routes come before ":id") ----

  @Patch('me')
  @Can.Anyone()
  updateProfile(@CurrentUser() user: User, @Body({ schema: updateProfileSchema }) body: UpdateProfileDto) {
    return this.usersService.updateProfile(user, body);
  }

  @Get('me/favorites')
  @Can.Anyone()
  findFavorites(@CurrentUser() user: User) {
    return this.usersService.findFavorites(user);
  }

  @Put('me/favorites/:listingId')
  @HttpCode(204)
  @Can.Anyone()
  addFavorite(@CurrentUser() user: User, @Param('listingId', { schema: idSchema }) listingId: number) {
    return this.usersService.addFavorite(user, listingId);
  }

  @Delete('me/favorites/:listingId')
  @HttpCode(204)
  @Can.Anyone()
  removeFavorite(@CurrentUser() user: User, @Param('listingId', { schema: idSchema }) listingId: number) {
    return this.usersService.removeFavorite(user, listingId);
  }

  // ---- Admin ----

  @Get()
  @Can(RolesPolicy, 'admin')
  findAll() {
    return this.usersService.findAll();
  }

  @Patch(':id/role')
  @Can(RolesPolicy, 'admin')
  updateRole(
    @CurrentUser() admin: User,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateRoleSchema }) body: UpdateRoleDto,
  ) {
    return this.usersService.updateRole(admin, id, body.role);
  }

  @Delete(':id')
  @HttpCode(204)
  @Can(RolesPolicy, 'admin')
  remove(@CurrentUser() admin: User, @Param('id', { schema: idSchema }) id: number) {
    return this.usersService.remove(admin, id);
  }
}
