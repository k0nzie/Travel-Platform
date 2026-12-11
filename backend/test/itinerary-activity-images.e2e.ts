import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/mongoose';
import { NestExpressApplication } from '@nestjs/platform-express';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Connection, Types } from 'mongoose';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { Role } from '../src/common/constants/enums';
import { configureHttp } from '../src/http-app';
import { MediaService } from '../src/modules/media/media.service';
import { MediaOwnerType } from '../src/modules/media/schemas/media.schema';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAAKmmXQAAAAASUVORK5CYII=',
  'base64',
);

test('ITN-12/ITN-20/GEN-10: activity images follow current trip permissions', { timeout: 60_000 }, async (suite) => {
  const tempRoot = resolve(tmpdir());
  const uploads = await mkdtemp(join(tempRoot, 'travel-activity-media-'));
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  let app: NestExpressApplication | undefined;
  try {
    Object.assign(process.env, {
      NODE_ENV: 'test',
      MONGODB_URI: mongo.getUri('itinerary_media_test'),
      JWT_ACCESS_SECRET: randomUUID(),
      UPLOAD_DIR: uploads,
      COOKIE_SECURE: 'false',
      COOKIE_DOMAIN: '',
      BCRYPT_ROUNDS: '4',
      STRIPE_SECRET_KEY: '',
      FXRATES_API_URL: 'http://127.0.0.1:1',
    });
    const { AppModule } = await import('../src/app.module');
    app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true, logger: false });
    configureHttp(app);
    await app.listen(0, '127.0.0.1');
    const port = (app.getHttpServer().address() as AddressInfo).port;
    const base = `http://127.0.0.1:${port}`;
    const db = app.get<Connection>(getConnectionToken());
    const { insertedId: countryId } = await db.collection('countries').insertOne({ code: 'EG', name: 'Egypt' });
    await db.collection('cities').insertOne({ code: 'cairo', name: 'Cairo', countryCode: 'EG', countryId });
    await db.collection('currencies').insertOne({ code: 'USD', name: 'US Dollar' });

    async function json<T>(path: string, status: number, method = 'GET', cookie?: string, data?: object) {
      const response = await fetch(base + '/api' + path, {
        method,
        headers: { ...(cookie ? { Cookie: cookie } : {}), ...(data ? { 'Content-Type': 'application/json' } : {}) },
        body: data ? JSON.stringify(data) : undefined,
      });
      const body = await response.json();
      assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(body)}`);
      return { body: body as T, response };
    }

    const password = 'MediaTest2026';
    async function account(name: string, role = Role.User) {
      const email = `${name.toLowerCase()}@example.test`;
      await json('/auth/register', 201, 'POST', undefined, { name, email, password, acceptTerms: true });
      if (role !== Role.User) await db.collection('users').updateOne({ email }, { $set: { role } });
      const { response } = await json('/auth/login', 200, 'POST', undefined, { email, password });
      return response.headers
        .getSetCookie()
        .map((header) => header.split(';')[0])
        .join('; ');
    }

    const owner = await account('Owner');
    const visitor = await account('Visitor');
    const admin = await account('Moderator', Role.Admin);
    const startDate = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);

    async function uploadActivity(cookie: string) {
      const { body: trip } = await json<{ id: string }>('/itineraries', 201, 'POST', cookie, {
        title: 'Trip with a photo',
        countryCodes: ['EG'],
        startDate,
        visibility: 'public',
      });
      const tripPath = `/itineraries/${trip.id}`;
      const { body: itinerary } = await json<{ days: Array<{ id: string }> }>(`${tripPath}/days`, 201, 'POST', cookie, {
        cityId: 'cairo',
      });
      const { body: activity } = await json<{ id: string }>(
        `${tripPath}/days/${itinerary.days[0].id}/activities`,
        201,
        'POST',
        cookie,
        { title: 'Museum' },
      );
      const form = new FormData();
      form.append('images', new Blob([Uint8Array.from(png)], { type: 'image/png' }), 'museum.png');
      const response = await fetch(`${base}/api/activities/${activity.id}/images`, {
        method: 'POST',
        headers: { Cookie: cookie },
        body: form,
      });
      const images = (await response.json()) as Array<{ url: string }>;
      assert.equal(response.status, 201, JSON.stringify(images));
      assert.match(images[0].url, /^\/uploads\/activity\//);
      return { tripId: trip.id, tripPath, url: images[0].url };
    }

    async function fetchImage(path: string, status: number, cookie?: string, method = 'GET') {
      const response = await fetch(base + path, {
        method,
        headers: { ...(cookie ? { Cookie: cookie } : {}), 'If-Modified-Since': new Date().toUTCString() },
      });
      assert.equal(response.status, status, `${method} ${path}`);
      assert.match(response.headers.get('cache-control') ?? '', /no-store/);
      if (status === 200 && method === 'GET') {
        assert.equal(response.headers.get('content-type'), 'image/png');
        assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
      }
    }

    const { tripId, tripPath, url } = await uploadActivity(owner);

    await suite.test(
      'the same URL follows visibility, including for authenticated visitors and HEAD requests',
      async () => {
        await fetchImage(url, 200);
        await fetchImage(url, 200, visitor);
        await json(tripPath, 200, 'PATCH', owner, { visibility: 'private' });
        await fetchImage(url, 404);
        await fetchImage(url, 404, visitor);
        await fetchImage(url, 404, admin);
        await fetchImage(url, 404, undefined, 'HEAD');
        await fetchImage(url, 200, owner);
        await fetchImage(url, 200, owner, 'HEAD');
        await json(`${tripPath}/budget-summary`, 404, 'GET', visitor);
        const summary = await json(`${tripPath}/budget-summary`, 200, 'GET', owner);
        assert.match(summary.response.headers.get('cache-control') ?? '', /no-store/);
        await json(tripPath, 200, 'PATCH', owner, { visibility: 'public' });
        await fetchImage(url, 200);
      },
    );

    await suite.test(
      'reports lead to moderation and hiding or deleting content revokes public image access',
      async () => {
        const report = {
          contentType: 'itinerary',
          contentId: tripId,
          reason: 'A moderator should review this itinerary.',
        };
        await json('/reports', 401, 'POST', undefined, report);
        await json('/reports', 400, 'POST', visitor, { ...report, reason: 'No' });
        const { body: created } = await json<{ id: string }>('/reports', 201, 'POST', visitor, report);
        const { body: duplicate } = await json<{ code: string }>('/reports', 409, 'POST', visitor, report);
        assert.equal(duplicate.code, 'ALREADY_REPORTED');
        const { body: queue } = await json<{ items: Array<{ id: string }> }>('/admin/reports', 200, 'GET', admin);
        assert.ok(queue.items.some((item) => item.id === created.id));
        await json(`/admin/reports/${created.id}`, 200, 'PATCH', admin, { action: 'hide' });
        await json(`/itineraries/public/${tripId}`, 404);
        await fetchImage(url, 404);
        await fetchImage(url, 404, visitor);
        await fetchImage(url, 200, owner);
        await fetchImage(url, 200, admin);
        await json(`/admin/content/itinerary/${tripId}/unhide`, 200, 'PATCH', admin, {});
        await fetchImage(url, 200);
        await json(`/admin/content/itinerary/${tripId}`, 200, 'DELETE', admin);
        await fetchImage(url, 404);
        await fetchImage(url, 404, owner);
      },
    );

    await suite.test('a deactivated owner’s formerly public photo is withdrawn', async () => {
      const formerOwner = await account('FormerOwner');
      const photo = await uploadActivity(formerOwner);
      await fetchImage(photo.url, 200);
      await json('/users/me', 200, 'DELETE', formerOwner, { password, confirm: true });
      await fetchImage(photo.url, 404);
      await fetchImage(photo.url, 404, formerOwner);
      await json(`${photo.tripPath}/budget-summary`, 404);
    });

    await suite.test(
      'activity files require a media record and other upload namespaces keep serving their files',
      async () => {
        const orphan = `${randomUUID()}.png`;
        await writeFile(join(uploads, 'activity', orphan), png);
        await fetchImage(`/uploads/activity/${orphan}`, 404);
        await writeFile(join(uploads, orphan), png);
        assert.equal((await fetch(`${base}/uploads/${orphan}`)).status, 404);
        const media = app.get(MediaService);
        const uploadedBy = String(new Types.ObjectId());
        const file = { originalname: 'sample.png', mimetype: 'image/png', size: png.byteLength, buffer: png };
        for (const ownerType of [MediaOwnerType.Post, MediaOwnerType.Hotel, MediaOwnerType.AirlineLogo]) {
          const [photo] = await media.saveImages({
            ownerType,
            ownerId: new Types.ObjectId(),
            uploadedBy,
            files: [file as Express.Multer.File],
          });
          const response = await fetch(base + photo.url);
          assert.equal(response.status, 200, photo.url);
          assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
        }
      },
    );
  } finally {
    await app?.close();
    await mongo.stop();
    assert.equal(dirname(uploads), tempRoot);
    await rm(uploads, { recursive: true, force: true });
  }
});
