import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MediaService } from './media.service';
import { Media, MediaSchema } from './schemas/media.schema';

/**
 * Global. No controller of its own: each feature exposes its own upload route
 * (e.g. POST /api/posts/:id/images) after checking ownership, then calls MediaService.
 * Public files are served at /uploads/... (see AppModule). Activity reads are authorized by the itinerary module.
 */
@Global()
@Module({
  imports: [MongooseModule.forFeature([{ name: Media.name, schema: MediaSchema }])],
  providers: [MediaService],
  exports: [MediaService],
})
export class MediaModule {}
