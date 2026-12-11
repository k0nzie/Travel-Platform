import { Body, Controller, Get, Param, ParseEnumPipe, Patch, Query, Req } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { ProviderType, Role } from '../../common/constants/enums';
import { CurrentUser, Roles } from '../../common/decorators';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { AdminProvidersService } from './admin-providers.service';
import { ProviderListQueryDto, ProviderStatusDto } from './dto/provider-status.dto';

@ApiTags('Admin')
@ApiCookieAuth('access_token')
@Roles(Role.Admin)
@Controller('admin/providers')
export class AdminProvidersController {
  constructor(private readonly providers: AdminProvidersService) {}

  @Get(':type')
  @ApiParam({ name: 'type', enum: ProviderType })
  @ApiOperation({
    summary: 'ACC-13/15: list every airline or hotel, including inactive ones (search by name, filter by status)',
  })
  list(@Param('type', new ParseEnumPipe(ProviderType)) type: ProviderType, @Query() query: ProviderListQueryDto) {
    return this.providers.list(type, query);
  }

  @Patch(':type/:id/deactivate')
  @ApiParam({ name: 'type', enum: ProviderType })
  @ApiOperation({
    summary: 'ACC-15: deactivate a hotel or airline (hidden from search, not bookable; confirmed bookings stay valid)',
  })
  deactivate(
    @CurrentUser() admin: AuthUser,
    @Param('type', new ParseEnumPipe(ProviderType)) type: ProviderType,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ProviderStatusDto,
    @Req() req: Request,
  ) {
    return this.providers.setActive(admin, type, id, false, dto.reason, req.ip);
  }

  @Patch(':type/:id/reactivate')
  @ApiParam({ name: 'type', enum: ProviderType })
  @ApiOperation({ summary: 'ACC-15: reactivate a hotel or airline' })
  reactivate(
    @CurrentUser() admin: AuthUser,
    @Param('type', new ParseEnumPipe(ProviderType)) type: ProviderType,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ProviderStatusDto,
    @Req() req: Request,
  ) {
    return this.providers.setActive(admin, type, id, true, dto.reason, req.ip);
  }
}
