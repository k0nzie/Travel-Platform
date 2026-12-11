import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const origin = 'http://localhost:3000';
const emails = [process.env.ITINERARY_TEST_OWNER, process.env.ITINERARY_TEST_VISITOR];
const password = process.env.ITINERARY_TEST_PASSWORD;
assert.ok(
  emails.every(Boolean) && emails[0] !== emails[1] && password,
  'Set ITINERARY_TEST_OWNER, ITINERARY_TEST_VISITOR, and ITINERARY_TEST_PASSWORD for two isolated travellers.',
);

async function request(path, { method = 'GET', cookie, body } = {}) {
  return fetch(origin + path, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function api(path, status, options) {
  const response = await request('/api' + path, options);
  assert.equal(response.status, status, `${options?.method ?? 'GET'} ${path}`);
  return response.json();
}

async function signIn(email) {
  const response = await request('/api/auth/login', { method: 'POST', body: { email, password } });
  assert.equal(response.status, 200, 'Test traveller signs in');
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ');
}

const [owner, visitor] = await Promise.all(emails.map(signIn));
const tag = `Itinerary smoke ${randomUUID()}`;
const startDate = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
const trip = await api('/itineraries', 201, {
  method: 'POST',
  cookie: owner,
  body: { title: tag, startDate, countryCodes: ['EG'], visibility: 'public' },
});
const itinerary = `/itineraries/${trip.id}`;
const publicDetail = `/itineraries/explore/${trip.id}`;
let copy;

try {
  assert.match(await (await request('/ui')).text(), /UI kit/);
  assert.match(await (await request('/itineraries', { cookie: owner })).text(), new RegExp(tag));
  assert.match(await (await request('/itineraries/new')).text(), /Checking your session/);
  await api(itinerary, 404, { cookie: visitor });

  const [first, second] = ['cairo', 'london'];
  await api(`${itinerary}/days`, 201, { method: 'POST', cookie: owner, body: { cityId: first, title: 'Museum day' } });
  await api(`${itinerary}/days`, 201, { method: 'POST', cookie: owner, body: { cityId: second, title: 'River day' } });
  const inserted = await api(`${itinerary}/days`, 201, {
    method: 'POST',
    cookie: owner,
    body: { cityId: first, title: 'Market day', position: 2 },
  });
  assert.deepEqual(
    inserted.cityGroups.map((group) => group.dayCount),
    [2, 1],
  );
  const [museum, market, river] = inserted.days.map((day) => day.id);
  const reordered = await api(`${itinerary}/days/reorder`, 200, {
    method: 'PATCH',
    cookie: owner,
    body: { dayIds: [river, museum, market] },
  });
  assert.deepEqual(
    reordered.cityGroups.map((group) => group.dayCount),
    [1, 2],
  );
  assert.equal(reordered.days[0].date, startDate);
  const editor = await (await request(`${itinerary}/edit`, { cookie: owner })).text();
  assert.ok(editor.indexOf('River day') >= 0 && editor.indexOf('Museum day') > editor.indexOf('River day'));

  const { preferredCurrency: currency } = await api('/auth/me', 200, { cookie: owner });
  const activity = await api(`${itinerary}/days/${river}/activities`, 201, {
    method: 'POST',
    cookie: owner,
    body: { title: 'Costed walk', startTime: '09:30', endTime: '10:00', costMinor: 1200, costCurrency: currency },
  });
  const photo = new FormData();
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAAKmmXQAAAAASUVORK5CYII=',
    'base64',
  );
  photo.append('images', new Blob([png], { type: 'image/png' }), 'activity.png');
  const uploaded = await fetch(`${origin}/api/activities/${activity.id}/images`, {
    method: 'POST',
    headers: { Cookie: owner },
    body: photo,
  });
  assert.equal(uploaded.status, 201);
  const [image] = await uploaded.json();
  assert.equal((await request(image.url)).status, 200);
  const activityPage = await (await request(`${itinerary}/days/${river}`, { cookie: owner })).text();
  assert.match(activityPage, /Costed walk/);
  assert.ok(activityPage.includes(image.url));

  await api(`${itinerary}/days/${river}/budgets`, 201, {
    method: 'POST',
    cookie: owner,
    body: { category: 'food', amountMinor: 2300, currency },
  });
  const transport = await api(`${itinerary}/transport-costs`, 201, {
    method: 'POST',
    cookie: owner,
    body: { mode: 'flight', fromCityId: second, toCityId: first, dayId: river, amountMinor: 5000, currency },
  });
  const summary = await api(`${itinerary}/budget-summary?currency=${currency}`, 200, { cookie: owner });
  assert.equal(summary.byCategoryMinor.activities, 1200);
  assert.equal(summary.byCategoryMinor.food, 2300);
  assert.equal(summary.transportMinor, 5000);
  assert.equal(summary.totalMinor, 8500);
  assert.equal(summary.ratesAt, null);
  const budget = await (await request(`${itinerary}/budget`, { cookie: owner })).text();
  assert.match(budget, /By city group/);
  assert.match(budget, /Manage costs/);
  assert.equal(
    (
      await api(`/transport-costs/${transport.id}`, 200, {
        method: 'PATCH',
        cookie: owner,
        body: { amountMinor: 0 },
      })
    ).amountMinor,
    0,
  );
  await api(`/transport-costs/${transport.id}`, 200, {
    method: 'PATCH',
    cookie: owner,
    body: { amountMinor: 5000 },
  });

  const query = new URLSearchParams({ q: tag, country: 'GB', city: second, minDays: '3', maxDays: '3' });
  assert.ok((await (await request(`/itineraries/explore?${query}`)).text()).includes(publicDetail));
  const publicPage = await request(publicDetail);
  assert.match(publicPage.headers.get('cache-control') ?? '', /no-store/);
  assert.match(await publicPage.text(), /River day/);
  await api(`${itinerary}/clone`, 401, { method: 'POST', body: {} });
  copy = await api(`${itinerary}/clone`, 201, { method: 'POST', cookie: visitor, body: { title: `${tag} copy` } });
  assert.equal(copy.clonedFrom.itineraryId, trip.id);
  assert.equal(copy.visibility, 'private');
  assert.equal(copy.days.length, 3);
  assert.equal(copy.days[0].activities[0].costMinor, 1200);
  assert.notEqual(copy.days[0].activities[0].images[0].url, image.url);

  await api(itinerary, 200, { method: 'PATCH', cookie: owner, body: { visibility: 'private' } });
  const withdrawn = await (await request(publicDetail)).text();
  assert.match(withdrawn, /This page does not exist/);
  assert.doesNotMatch(withdrawn, /River day/);
  const shortened = await api(`${itinerary}/days/${river}`, 200, { method: 'DELETE', cookie: owner });
  assert.deepEqual(
    shortened.days.map((day) => day.dayNumber),
    [1, 2],
  );
  const retainedCost = shortened.transportCosts.find((cost) => cost.id === transport.id);
  assert.equal(retainedCost.dayId, null);
  assert.equal(retainedCost.amountMinor, 5000);
  assert.equal(
    (await api(`${itinerary}/budget-summary?currency=${currency}`, 200, { cookie: owner })).totalMinor,
    5000,
  );
  const editedCost = await api(`/transport-costs/${transport.id}`, 200, {
    method: 'PATCH',
    cookie: owner,
    body: { description: 'Retained after day removal' },
  });
  assert.equal(editedCost.dayId, null);
  const afterDeletion = await (await request(`${itinerary}/edit`, { cookie: owner })).text();
  assert.doesNotMatch(afterDeletion, /River day/);
  const independent = await api(`/itineraries/${copy.id}`, 200, { cookie: visitor });
  assert.equal(independent.days.length, 3);
  assert.equal(independent.transportCosts[0].dayId, independent.days[0].id);

  console.log(
    'PASS Waymark SSR, order and city groups, activity images, budget and transport, public search, clone and visibility',
  );
} finally {
  const cleanup = [api(itinerary, 200, { method: 'DELETE', cookie: owner })];
  if (copy) cleanup.push(api(`/itineraries/${copy.id}`, 200, { method: 'DELETE', cookie: visitor }));
  await Promise.all(cleanup);
}
