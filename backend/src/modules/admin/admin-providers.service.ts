import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ProviderType } from '../../common/constants/enums';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '../audit/schemas/audit-log.schema';
import { FlightsService } from '../flights/flights.service';
import { HotelsService } from '../hotels/hotels.service';
import { Hotel, HotelStatus } from '../hotels/schemas/hotel.schema';
import { Airline, AirlineStatus } from '../flights/schemas/airline.schema';
import { escapeRegex, paginate } from '../../common/utils/paginate';
import { ProviderListQueryDto } from './dto/provider-status.dto';
import { PaginatedResult } from '../../common/dto/pagination.dto';

/** One row of GET /admin/providers/:type (before moderators are added). */
export interface ProviderListItem {
  id: string;
  type: ProviderType;
  name: string;
  code: string | null;
  location: string;
  status: string;
  createdAt: Date;
}
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { UsersService } from '../users/users.service';
import { User } from '../users/schemas/user.schema';

/** What the admin needs from a provider module: flip active/inactive. null = not found, false = already so. */
interface ProviderStatusTarget {
  setActive(id: string, active: boolean): Promise<{ id: string; name: string; status: string } | null | false>;
}

/**
 * ACC-15: deactivate / reactivate a hotel or airline. Separate from suspending the moderator's
 * account (ACC-15 first half, users module): a deactivated provider is hidden from search and
 * cannot be booked, while its existing Confirmed bookings remain valid. The provider's moderators
 * are notified (GEN-01) and the action is audited (GEN-07).
 */
@Injectable()
export class AdminProvidersService {
  private readonly targets: Partial<Record<ProviderType, ProviderStatusTarget>>;

  constructor(
    flights: FlightsService,
    hotels: HotelsService,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
    @InjectModel(Airline.name) private readonly airlineModel: Model<Airline>,
    @InjectModel(Hotel.name) private readonly hotelModel: Model<Hotel>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {
    this.targets = {
      [ProviderType.Airline]: {
        setActive: (id, active) => flights.setAirlineStatus(id, active ? AirlineStatus.Active : AirlineStatus.Inactive),
      },
      [ProviderType.Hotel]: {
        setActive: (id, active) => hotels.setHotelStatus(id, active ? HotelStatus.Active : HotelStatus.Inactive),
      },
    };
  }

  /**
   * ACC-13 / ACC-15: every airline or hotel for the admin, active and inactive, newest first.
   * The public lists hide inactive providers, so the admin needs this to reactivate them and to
   * pick the provider when creating a moderator.
   */
  async list(type: ProviderType, query: ProviderListQueryDto) {
    const page = await this.listProviders(type, query);
    return { ...page, items: await this.withModerators(type, page.items) };
  }

  /**
   * ACC-13: a moderator manages exactly one provider, but a provider may have several moderators.
   * Adds each provider's moderators (name, email, status) so the admin can see who manages it.
   */
  private async withModerators<T extends { id: string }>(type: ProviderType, items: T[]) {
    if (!items.length) return [];
    const moderators = await this.userModel
      .find(
        {
          'moderatorAssignment.providerType': type,
          'moderatorAssignment.providerId': { $in: items.map((p) => new Types.ObjectId(p.id)) },
        },
        { name: 1, email: 1, status: 1, moderatorAssignment: 1 },
      )
      .sort({ createdAt: 1 })
      .lean()
      .exec();
    return items.map((p) => ({
      ...p,
      moderators: moderators
        .filter((m: any) => String(m.moderatorAssignment?.providerId) === p.id)
        .map((m: any) => ({ id: String(m._id), name: m.name, email: m.email, status: m.status })),
    }));
  }

  private async listProviders(
    type: ProviderType,
    query: ProviderListQueryDto,
  ): Promise<PaginatedResult<ProviderListItem>> {
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    const q = query.q?.trim();
    if (q) {
      const regex = { $regex: escapeRegex(q), $options: 'i' };
      filter.$or =
        type === ProviderType.Airline ? [{ name: regex }, { code: regex }] : [{ name: regex }, { cityName: regex }];
    }
    const options = { page: query.page, limit: query.limit, sort: { createdAt: -1 as const, _id: -1 as const } };

    if (type === ProviderType.Airline) {
      const page = await paginate<any>(this.airlineModel, filter, {
        ...options,
        select: 'name code countryCode status createdAt',
      });
      return {
        ...page,
        items: page.items.map((a) => ({
          id: String(a._id),
          type,
          name: a.name,
          code: a.code,
          location: a.countryCode,
          status: a.status,
          createdAt: a.createdAt,
        })),
      };
    }
    const page = await paginate<any>(this.hotelModel, filter, {
      ...options,
      select: 'name cityName countryCode status createdAt',
    });
    return {
      ...page,
      items: page.items.map((h) => ({
        id: String(h._id),
        type,
        name: h.name,
        code: null,
        location: `${h.cityName}, ${h.countryCode}`,
        status: h.status,
        createdAt: h.createdAt,
      })),
    };
  }

  async setActive(admin: AuthUser, type: ProviderType, id: string, active: boolean, reason?: string, ip?: string) {
    const target = this.targets[type];
    if (!target) {
      throw new BadRequestException({
        message: `${type} providers are not available yet`,
        code: 'PROVIDER_TYPE_NOT_AVAILABLE',
      });
    }

    const result = await target.setActive(id, active);
    if (result === null)
      throw new NotFoundException(`${type === ProviderType.Airline ? 'Airline' : 'Hotel'} not found`);
    if (result === false) {
      throw new ConflictException({
        message: `This ${type} is already ${active ? 'active' : 'inactive'}`,
        code: active ? 'ALREADY_ACTIVE' : 'ALREADY_INACTIVE',
      });
    }

    await this.audit.log(admin, {
      action: active ? AuditAction.ProviderReactivated : AuditAction.ProviderDeactivated,
      targetType: type,
      targetId: id,
      reason,
      metadata: { name: result.name },
      ip,
    });

    const moderators = await this.users.findModeratorIds(type, id);
    await this.notifications.notifyMany(moderators, {
      type: active ? NotificationType.ProviderReactivated : NotificationType.ProviderDeactivated,
      title: active ? `${result.name} was reactivated` : `${result.name} was deactivated`,
      message: active
        ? `${result.name} is visible in search and can be booked again.`
        : `${result.name} was deactivated by an administrator${reason ? `: ${reason}` : ''}. ` +
          'It is hidden from search and cannot be booked; existing confirmed bookings remain valid.',
      data: { providerType: type, providerId: id, active },
    });

    return { type, id: result.id, name: result.name, status: result.status, notifiedModerators: moderators.length };
  }
}
