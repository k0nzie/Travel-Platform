import { Controller, Get, Header, Param } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CurrentUser, Public } from '../../common/decorators';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { ItineraryItemsService } from './itinerary-items.service';

export const ACTIVITY_UPLOADS_PATH = 'uploads/activity';

@ApiExcludeController()
@Controller(ACTIVITY_UPLOADS_PATH)
export class ActivityImagesController {
  constructor(private readonly items: ItineraryItemsService) {}

  @Public()
  @Get(':filename')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  read(@Param('filename') filename: string, @CurrentUser() user: AuthUser | undefined) {
    return this.items.readActivityImage(filename, user);
  }
}
