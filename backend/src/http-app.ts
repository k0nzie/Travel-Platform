import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { buildValidationPipe } from './common/pipes/validation';
import { ACTIVITY_UPLOADS_PATH } from './modules/itineraries/activity-images.controller';

export function configureHttp(app: NestExpressApplication) {
  const config = app.get(ConfigService);
  // Keep all previously issued activity image URLs at the same path.
  app.setGlobalPrefix('api', { exclude: [`${ACTIVITY_UPLOADS_PATH}/:filename`] });
  app.use(cookieParser());
  app.set('trust proxy', 1);
  app.enableCors({ origin: config.get<string>('frontendUrl'), credentials: true });
  app.useGlobalPipes(buildValidationPipe());
  app.useGlobalFilters(new AllExceptionsFilter());
}
