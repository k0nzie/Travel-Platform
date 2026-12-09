'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  Field,
  FieldRow,
  ImageUploader,
  Input,
  Select,
  Textarea,
  useConfirm,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import type { Page, UploadedImage } from '@/lib/api/types';
import { useApiQuery } from '@/lib/hooks/use-api-query';
import { useSubmit } from '@/lib/hooks/use-submit';
import type { Hotel } from '../types';

interface CityOption {
  id: string;
  name: string;
  countryCode: string;
}

const MAX_AMENITIES = 30;

/** Amenities are typed one per line (or separated by commas); duplicates are dropped. */
function parseAmenities(text: string) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of text.split(/[\n,]/)) {
    const amenity = raw.trim();
    if (!amenity || seen.has(amenity.toLowerCase())) continue;
    seen.add(amenity.toLowerCase());
    result.push(amenity);
  }
  return result;
}

/** HTL-01: the assigned hotel's profile (name, address, city, description, star class, amenities). */
export function HotelProfileForm({ hotel }: { hotel: Hotel }) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({
    name: hotel.name,
    address: hotel.address,
    description: hotel.description ?? '',
    starClass: String(hotel.starClass),
    amenities: hotel.amenities.join('\n'),
  });
  const [city, setCity] = useState<CityOption>({
    id: hotel.cityId,
    name: hotel.cityName,
    countryCode: hotel.countryCode,
  });
  const [cityText, setCityText] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const handle = setTimeout(() => setCityQuery(cityText.trim()), 250);
    return () => clearTimeout(handle);
  }, [cityText]);
  const { data: cities, loading: citiesLoading } = useApiQuery<Page<CityOption>>(
    cityQuery.length >= 2 ? '/reference/cities' : null,
    { q: cityQuery, limit: 8 },
  );

  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const amenities = parseAmenities(form.amenities);

  const { submit, pending, fieldErrors, formError } = useSubmit(async () => {
    await api.patch<Hotel>(`/hotels/${hotel.id}`, {
      name: form.name.trim(),
      address: form.address.trim(),
      cityId: city.id,
      description: form.description.trim(),
      starClass: Number(form.starClass),
      amenities,
    });
    toast.success('Hotel profile saved');
    router.refresh();
  });

  function save() {
    const found: Record<string, string> = {};
    const name = form.name.trim();
    const address = form.address.trim();
    if (name.length < 2 || name.length > 150) found.name = 'Between 2 and 150 characters.';
    if (address.length < 5 || address.length > 500) found.address = 'Between 5 and 500 characters.';
    if (form.description.length > 5000) found.description = 'At most 5000 characters.';
    if (amenities.length > MAX_AMENITIES) found.amenities = `At most ${MAX_AMENITIES} amenities.`;
    else if (amenities.some((a) => a.length > 80)) found.amenities = 'Each amenity can be at most 80 characters.';
    setErrors(found);
    if (!Object.keys(found).length) void submit();
  }

  const err = (key: string) => errors[key] ?? fieldErrors[key];

  return (
    <Card>
      <CardHeader title="Hotel profile" description="What travellers see on your hotel page." />
      <CardBody>
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {formError && <Alert tone="danger">{formError}</Alert>}
          <FieldRow>
            <Field label="Hotel name" error={err('name')} required>
              <Input value={form.name} maxLength={150} onChange={(e) => set('name', e.target.value)} />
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
            <Input value={form.address} maxLength={500} onChange={(e) => set('address', e.target.value)} />
          </Field>
          <Field
            label="City"
            hint={`Current: ${city.name}, ${city.countryCode}. Type to choose another city.`}
            error={err('cityId')}
          >
            <Input
              value={cityText}
              placeholder="Search cities"
              autoComplete="off"
              onChange={(e) => setCityText(e.target.value)}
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
                  variant={c.id === city.id ? 'primary' : 'secondary'}
                  onClick={() => {
                    setCity(c);
                    setCityText('');
                  }}
                >
                  {c.name}, {c.countryCode}
                </Button>
              ))}
            </div>
          )}
          <Field label="Description" error={err('description')} hint="Optional, up to 5000 characters.">
            <Textarea
              rows={5}
              maxLength={5000}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
            />
          </Field>
          <Field
            label="Amenities"
            hint={`One per line, up to ${MAX_AMENITIES}. ${amenities.length} listed.`}
            error={err('amenities')}
          >
            <Textarea
              rows={5}
              value={form.amenities}
              placeholder={'Free Wi-Fi\nSwimming pool\nParking'}
              onChange={(e) => set('amenities', e.target.value)}
            />
          </Field>
          <div>
            <Button type="submit" loading={pending}>
              Save hotel profile
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

/** HTL-01, GEN-08: up to 5 JPG or PNG photos, 5 MB each. */
export function HotelPhotos({ hotelId, photos }: { hotelId: string; photos: UploadedImage[] }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [error, setError] = useState<string | null>(null);

  async function add(files: File[]) {
    setError(null);
    try {
      await api.upload(`/hotels/${hotelId}/images`, files);
      toast.success(files.length > 1 ? 'Photos uploaded' : 'Photo uploaded');
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function remove(image: UploadedImage) {
    const ok = await confirm({
      title: 'Delete this photo?',
      description: 'It is removed from your hotel page straight away.',
      confirmLabel: 'Delete photo',
      tone: 'danger',
    });
    if (!ok) return;
    setError(null);
    try {
      await api.delete(`/hotels/${hotelId}/images/${image.id}`);
      toast.success('Photo deleted');
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Card>
      <CardHeader title="Photos" description="The first photo is the cover on your hotel page." />
      <CardBody className="flex flex-col gap-3">
        {error && <Alert tone="danger">{error}</Alert>}
        <ImageUploader existing={photos} max={5} onAdd={add} onRemove={remove} label="Hotel photos" />
      </CardBody>
    </Card>
  );
}
