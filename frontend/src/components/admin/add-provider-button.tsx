'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert, Button, Dialog, Field, FieldRow, Input, PlusIcon, Select, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api/client';
import type { Page } from '@/lib/api/types';
import { useApiQuery } from '@/lib/hooks/use-api-query';
import { useSubmit } from '@/lib/hooks/use-submit';
import type { ProviderType } from './types';

interface Country {
  id: string;
  code: string;
  name: string;
}
interface CityOption {
  id: string;
  name: string;
  countryCode: string;
}

/**
 * Person 6B — "Add airline" / "Add hotel" on the providers page.
 *  - FLT-01: POST /airlines (name, IATA-style code, country, description)
 *  - HTL-01: POST /hotels (name, address, city from the reference list, star class, description)
 * The moderators then fill in the rest of the profile (logo, photos, policies) themselves.
 */
export function AddProviderButton({ type }: { type: ProviderType }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon={<PlusIcon className="size-4" />} onClick={() => setOpen(true)}>
        {type === 'airline' ? 'Add airline' : 'Add hotel'}
      </Button>
      {type === 'airline' ? (
        <AddAirlineDialog open={open} onClose={() => setOpen(false)} />
      ) : (
        <AddHotelDialog open={open} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

/* ---------------- Airline (FLT-01) ---------------- */

const EMPTY_AIRLINE = { name: '', code: '', countryCode: '', description: '' };

function AddAirlineDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const { data: countries } = useApiQuery<Country[]>(open ? '/reference/countries' : null);
  const [form, setForm] = useState(EMPTY_AIRLINE);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const { submit, pending, fieldErrors, formError, reset } = useSubmit(async () => {
    await api.post('/airlines', {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      countryCode: form.countryCode,
      description: form.description.trim() || undefined,
    });
    toast.success(`${form.name.trim()} created`);
    close();
    router.refresh();
  });

  function close() {
    setForm(EMPTY_AIRLINE);
    setLocalErrors({});
    reset();
    onClose();
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (form.name.trim().length < 2) errors.name = 'Enter at least 2 characters.';
    if (!/^[A-Z0-9]{2,3}$/.test(form.code.trim().toUpperCase())) errors.code = '2 or 3 letters or digits, e.g. MS.';
    if (!form.countryCode) errors.countryCode = 'Choose a country.';
    setLocalErrors(errors);
    if (!Object.keys(errors).length) submit();
  }

  const err = (key: keyof typeof EMPTY_AIRLINE) => localErrors[key] ?? fieldErrors[key];
  const set = (key: keyof typeof EMPTY_AIRLINE, value: string) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Add an airline"
      description="Then use “Add moderator” on its row so someone can manage it."
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {formError && <Alert tone="danger">{formError}</Alert>}
        <Field label="Name" error={err('name')} required>
          <Input
            value={form.name}
            maxLength={100}
            onChange={(e) => set('name', e.target.value)}
            invalid={Boolean(err('name'))}
          />
        </Field>
        <FieldRow>
          <Field label="Code" hint="2–3 characters, e.g. MS" error={err('code')} required>
            <Input
              value={form.code}
              maxLength={3}
              onChange={(e) => set('code', e.target.value.toUpperCase())}
              invalid={Boolean(err('code'))}
            />
          </Field>
          <Field label="Country" error={err('countryCode')} required>
            <Select
              value={form.countryCode}
              onChange={(e) => set('countryCode', e.target.value)}
              invalid={Boolean(err('countryCode'))}
            >
              <option value="">Choose a country</option>
              {countries?.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        </FieldRow>
        <Field label="Description" hint="Optional, up to 2000 characters." error={err('description')}>
          <Textarea
            rows={3}
            maxLength={2000}
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            Create airline
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/* ---------------- Hotel (HTL-01) ---------------- */

const EMPTY_HOTEL = { name: '', address: '', starClass: '3', description: '' };

function AddHotelDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_HOTEL);
  const [city, setCity] = useState<CityOption | null>(null);
  const [cityText, setCityText] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});

  // Wait a moment after typing before searching cities, so we don't call the API on every key.
  useEffect(() => {
    const handle = setTimeout(() => setCityQuery(cityText.trim()), 250);
    return () => clearTimeout(handle);
  }, [cityText]);
  const { data: cities, loading: citiesLoading } = useApiQuery<Page<CityOption>>(
    cityQuery.length >= 2 ? '/reference/cities' : null,
    { q: cityQuery, limit: 8 },
  );

  const { submit, pending, fieldErrors, formError, reset } = useSubmit(async () => {
    await api.post('/hotels', {
      name: form.name.trim(),
      address: form.address.trim(),
      cityId: city?.id,
      starClass: Number(form.starClass),
      description: form.description.trim() || undefined,
    });
    toast.success(`${form.name.trim()} created`);
    close();
    router.refresh();
  });

  function close() {
    setForm(EMPTY_HOTEL);
    setCity(null);
    setCityText('');
    setLocalErrors({});
    reset();
    onClose();
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (form.name.trim().length < 2) errors.name = 'Enter at least 2 characters.';
    if (form.address.trim().length < 5) errors.address = 'Enter at least 5 characters.';
    if (!city) errors.cityId = 'Search for the city and choose it from the list.';
    setLocalErrors(errors);
    if (!Object.keys(errors).length) submit();
  }

  const err = (key: string) => localErrors[key] ?? fieldErrors[key];
  const set = (key: keyof typeof EMPTY_HOTEL, value: string) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Add a hotel"
      description="Then use “Add moderator” on its row. The moderator adds photos, rooms and policies."
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {formError && <Alert tone="danger">{formError}</Alert>}
        <FieldRow>
          <Field label="Name" error={err('name')} required>
            <Input
              value={form.name}
              maxLength={150}
              onChange={(e) => set('name', e.target.value)}
              invalid={Boolean(err('name'))}
            />
          </Field>
          <Field label="Star class" error={err('starClass')} required>
            <Select value={form.starClass} onChange={(e) => set('starClass', e.target.value)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'star' : 'stars'}
                </option>
              ))}
            </Select>
          </Field>
        </FieldRow>
        <Field label="Address" error={err('address')} required>
          <Input
            value={form.address}
            maxLength={500}
            onChange={(e) => set('address', e.target.value)}
            invalid={Boolean(err('address'))}
          />
        </Field>
        <Field
          label="City"
          hint={city ? `Selected: ${city.name}, ${city.countryCode}` : 'Type at least 2 letters, then choose a city.'}
          error={err('cityId')}
          required
        >
          <Input
            value={cityText}
            placeholder="Search cities"
            autoComplete="off"
            onChange={(e) => setCityText(e.target.value)}
            invalid={Boolean(err('cityId'))}
          />
        </Field>
        {cityQuery.length >= 2 && (
          <div className="-mt-3 flex flex-wrap gap-2" aria-live="polite">
            {citiesLoading && <span className="text-sm text-ink-soft">Searching…</span>}
            {!citiesLoading && !cities?.items.length && (
              <span className="text-sm text-ink-soft">No city matches “{cityQuery}”.</span>
            )}
            {cities?.items.map((c) => (
              <Button
                key={c.id}
                size="sm"
                variant={c.id === city?.id ? 'primary' : 'secondary'}
                onClick={() => {
                  setCity(c);
                  setCityText('');
                  setLocalErrors((e) => ({ ...e, cityId: '' }));
                }}
              >
                {c.name}, {c.countryCode}
              </Button>
            ))}
          </div>
        )}
        <Field label="Description" hint="Optional, up to 5000 characters." error={err('description')}>
          <Textarea
            rows={3}
            maxLength={5000}
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            Create hotel
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
