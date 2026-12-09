'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { Alert, Badge, Button, ButtonLink, Field, FieldRow, Input, Select, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { useSubmit } from '@/lib/hooks/use-submit';
import type { Country, ItineraryDetail, Visibility } from './types';

type CreateTrip = components['schemas']['CreateItineraryDto'];
// The generated schema requires visibility because it has a default. The PATCH DTO accepts omission.
type UpdateTrip = Partial<components['schemas']['UpdateItineraryDto']>;

export function TripForm({ countries, itinerary }: { countries: Country[]; itinerary?: ItineraryDetail }) {
  const router = useRouter();
  const toast = useToast();
  const inFlight = useRef(false);
  const [selected, setSelected] = useState(itinerary?.countryCodes ?? []);
  const [startDate, setStartDate] = useState(itinerary?.startDate ?? '');
  const today = new Date().toISOString().slice(0, 10);
  const { submit, pending, fieldErrors, formError, setFieldErrors, setFormError } = useSubmit(
    async (data: CreateTrip) => {
      try {
        const path = `/itineraries/${itinerary?.id}`;
        const changes: UpdateTrip = itinerary
          ? {
              ...(data.title !== itinerary.title ? { title: data.title } : {}),
              ...(data.description !== (itinerary.description ?? '') ? { description: data.description } : {}),
              ...(data.startDate !== itinerary.startDate ? { startDate: data.startDate } : {}),
              ...(data.countryCodes.join(',') !== itinerary.countryCodes.join(',')
                ? { countryCodes: data.countryCodes }
                : {}),
              ...(data.visibility !== itinerary.visibility ? { visibility: data.visibility } : {}),
            }
          : {};
        let result = itinerary;
        if (!itinerary) {
          result = await api.post<ItineraryDetail>('/itineraries', data);
          toast.success('Trip created');
        } else if (Object.keys(changes).length) {
          result = await api.patch<ItineraryDetail>(path, changes);
          toast.success('Trip settings saved');
        }
        if (!result) throw new Error('The server did not return a trip.');
        router.replace(`/itineraries/${result.id}`);
        router.refresh();
        return result;
      } catch (error) {
        toast.error(errorMessage(error));
        throw error;
      }
    },
  );

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const values = new FormData(event.currentTarget);
    const title = String(values.get('title') ?? '').trim();
    if (!title || !selected.length) {
      setFieldErrors({
        title: title ? '' : 'Enter a trip title.',
        countryCodes: selected.length ? '' : 'Choose a country.',
      });
      setFormError('Please fix the highlighted fields.');
      return;
    }
    const data: CreateTrip = {
      title,
      description: String(values.get('description') ?? '').trim(),
      countryCodes: selected,
      startDate,
      visibility: values.get('visibility') === 'public' ? 'public' : 'private',
    };
    inFlight.current = true;
    const result = await submit(data);
    if (!result) inFlight.current = false;
  }

  const countryNames = new Map(countries.map((country) => [country.code, country.name]));
  const visibility: Visibility = itinerary?.visibility ?? 'private';

  return (
    <form onSubmit={save} className="space-y-5">
      <fieldset className="space-y-5" disabled={pending}>
        <Field label="Trip title" error={fieldErrors.title} required>
          <Input name="title" defaultValue={itinerary?.title} required maxLength={100} />
        </Field>
        <Field label="Description" error={fieldErrors.description}>
          <Textarea name="description" defaultValue={itinerary?.description ?? ''} maxLength={2000} />
        </Field>
        <FieldRow>
          <Field label="Start date" error={fieldErrors.startDate} required>
            <Input
              name="startDate"
              type="date"
              required
              min={itinerary?.startDate === startDate ? undefined : today}
              value={startDate}
              onChange={(event) => setStartDate(event.currentTarget.value)}
            />
          </Field>
          <Field
            label="Visibility"
            error={fieldErrors.visibility}
            hint="Public trips can be found and copied by other travellers."
          >
            <Select name="visibility" defaultValue={visibility}>
              <option value="private">Private</option>
              <option value="public">Public</option>
            </Select>
          </Field>
        </FieldRow>
        <Field label="Add a destination country" error={fieldErrors.countryCodes} hint="Choose up to 20 countries.">
          <Select
            value=""
            disabled={selected.length >= 20}
            onChange={(event) => {
              const code = event.currentTarget.value;
              if (code) setSelected((current) => [...current, code]);
            }}
          >
            <option value="" disabled>
              Select a country
            </option>
            {countries
              .filter(({ code }) => !selected.includes(code))
              .map(({ code, name }) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
          </Select>
        </Field>
        {selected.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Selected countries">
            {selected.map((code) => (
              <li key={code}>
                <Badge tone="brand">
                  {countryNames.get(code) ?? code}
                  <button
                    type="button"
                    className="ml-1 inline-flex size-6 items-center justify-center rounded-full text-base hover:bg-brand/15"
                    aria-label={`Remove ${countryNames.get(code) ?? code}`}
                    onClick={() => setSelected((current) => current.filter((item) => item !== code))}
                  >
                    ×
                  </button>
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </fieldset>
      {formError && <Alert tone="danger">{formError}</Alert>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        <ButtonLink href={itinerary ? `/itineraries/${itinerary.id}` : '/itineraries'} variant="secondary">
          Cancel
        </ButtonLink>
        <Button type="submit" loading={pending}>
          {itinerary ? 'Save settings' : 'Create trip'}
        </Button>
      </div>
    </form>
  );
}
