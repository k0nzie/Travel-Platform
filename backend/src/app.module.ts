import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { ServeStaticModule } from '@nestjs/serve-static';
import { resolve } from 'path';

import { SerializeIdsInterceptor } from './common/interceptors/serialize-ids.interceptor';
import configuration from './config/configuration';
import { validateEnv } from './config/env.validation';
import { HealthController } from './health.controller';

import { AdminModule } from './modules/admin/admin.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { FlightBookingsModule } from './modules/flight-bookings/flight-bookings.module';
import { FlightsModule } from './modules/flights/flights.module';
import { HotelsModule } from './modules/hotels/hotels.module';
import { HotelBookingsModule } from './modules/hotel-bookings/hotel-bookings.module';
import { MediaModule } from './modules/media/media.module';
import { MediaOwnerType } from './modules/media/schemas/media.schema';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ReferenceDataModule } from './modules/reference-data/reference-data.module';
import { UsersModule } from './modules/users/users.module';
import { BlogModule } from './modules/blog/blog.module';
import { ItinerariesModule } from './modules/itineraries/itineraries.module';
import { ExchangeRatesModule } from './modules/exchange-rates/exchange-rates.module';

const publiclyServedMedia = [MediaOwnerType.Post, MediaOwnerType.Hotel, MediaOwnerType.AirlineLogo];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate: validateEnv,
      cache: true,
    }),

    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>('mongo.uri'),
      }),
    }),

    // Cron jobs (hold expiry FLT-22 / HTL-18, "Departed" / "Completed" status updates, daily FX refresh).
    ScheduleModule.forRoot(),

    // Mount separate public roots so static serving cannot reach private activity files.
    ServeStaticModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        publiclyServedMedia.map((type) => ({
          rootPath: resolve(config.get<string>('uploads.dir'), type),
          serveRoot: `/uploads/${type}`,
          serveStaticOptions: { index: false, fallthrough: false, redirect: false },
        })),
    }),

    // ---- Person 1: foundation + shared services ----
    ReferenceDataModule,
    AuditModule,
    NotificationsModule,
    MediaModule,
    UsersModule,
    AuthModule,

    // ---- Teammates add their modules below ----
    FlightsModule, // Person 2
    BlogModule, // Person 6A
    FlightBookingsModule, // Person 3
    PaymentsModule, // Person 3
    HotelsModule, // Person 4
    HotelBookingsModule, // Person 4 — HTL-16/17/18
    ItinerariesModule, // Person 5
    ExchangeRatesModule, // Person 5
    // BlogModule,             // Person 6
    // ReportsModule,          // Person 6
    AdminModule, // Person 6 (ACC-15 provider status so far)
  ],

  controllers: [HealthController],

  // Every response uses `id`, never `_id` / `__v` (see docs/CONVENTIONS.md).
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: SerializeIdsInterceptor,
    },
  ],
})
export class AppModule {}
