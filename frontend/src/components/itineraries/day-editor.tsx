'use client';

import { useRef, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  Dialog,
  EmptyState,
  useConfirm,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { ApiError, errorMessage } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { formatDate, pluralize } from '@/lib/format';
import { DayForm, type DayValues } from './day-form';
import type { ItineraryDay, ItineraryDetail } from './types';

type ReorderDays = components['schemas']['ReorderDaysDto'];
type UpdateDay = components['schemas']['UpdateDayDto'];

export function DayEditor({ initial }: { initial: ItineraryDetail }) {
  const toast = useToast();
  const confirm = useConfirm();
  const locked = useRef(false);
  const [trip, setTrip] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const path = `/itineraries/${trip.id}/days`;
  const selected = trip.days.find((day) => day.id === editing);
  const daysById = new Map(trip.days.map((day) => [day.id, day]));

  function open(day: string | null) {
    if (locked.current) return;
    setFieldErrors({});
    setFormError(null);
    setEditing(day);
  }

  async function change(action: () => Promise<ItineraryDetail | undefined>, success: string, form = false) {
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setFieldErrors({});
    setFormError(null);
    try {
      const result = await action();
      if (!result) return;
      setTrip(result);
      if (form) setEditing(null);
      toast.success(success);
    } catch (error) {
      let message = errorMessage(error);
      if (error instanceof ApiError && error.fieldErrors.dayIds) {
        try {
          setTrip(await api.get<ItineraryDetail>(`/itineraries/${trip.id}`));
          message = 'The schedule changed. The latest order is shown below.';
        } catch (reloadError) {
          message = errorMessage(reloadError);
        }
      }
      if (form && error instanceof ApiError) setFieldErrors(error.fieldErrors);
      setFormError(message);
      toast.error(message);
    } finally {
      locked.current = false;
      setPending(false);
    }
  }

  function save({ position, ...values }: DayValues) {
    if (selected) {
      const changes: UpdateDay = {};
      if (values.cityId !== selected.cityId) changes.cityId = values.cityId;
      if (values.title !== (selected.title ?? '')) changes.title = values.title;
      if (values.notes !== (selected.notes ?? '')) changes.notes = values.notes;
      if (Object.keys(changes).length === 0) {
        open(null);
        return;
      }
      void change(() => api.patch<ItineraryDetail>(`${path}/${selected.id}`, changes), 'Day saved', true);
    } else {
      void change(() => api.post<ItineraryDetail>(path, { ...values, position }), 'Day added', true);
    }
  }

  function move(day: ItineraryDay, offset: -1 | 1) {
    const dayIds = trip.days.map(({ id }) => id);
    const from = dayIds.indexOf(day.id);
    const to = from + offset;
    if (from < 0 || to < 0 || to >= dayIds.length) return;
    [dayIds[from], dayIds[to]] = [dayIds[to], dayIds[from]];
    const body: ReorderDays = { dayIds };
    void change(() => api.patch<ItineraryDetail>(`${path}/reorder`, body), 'Day moved');
  }

  function remove(day: ItineraryDay) {
    void change(async () => {
      const confirmed = await confirm({
        title: `Delete day ${day.dayNumber}?`,
        description: 'This removes its activities and daily budget entries. Later days move up.',
        confirmLabel: 'Delete day',
        tone: 'danger',
      });
      if (confirmed) return api.delete<ItineraryDetail>(`${path}/${day.id}`);
    }, 'Day deleted');
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold">Schedule</h2>
        <Button disabled={pending || trip.days.length >= 60} onClick={() => open('new')}>
          Add day
        </Button>
      </div>
      {trip.days.length >= 60 && <Alert>Trips can contain up to 60 days.</Alert>}
      {!editing && formError && <Alert tone="danger">{formError}</Alert>}
      {trip.cityGroups.length ? (
        trip.cityGroups.map((group) => (
          <Card key={group.dayIds[0]}>
            <CardHeader
              title={group.cityName}
              description={
                group.startDate === group.endDate
                  ? formatDate(group.startDate)
                  : `${formatDate(group.startDate)} – ${formatDate(group.endDate)}`
              }
              actions={<Badge tone="brand">{pluralize(group.dayCount, 'day')}</Badge>}
            />
            <ol className="divide-y divide-line" start={group.firstDayNumber}>
              {group.dayIds.map((id) => {
                const day = daysById.get(id);
                if (!day) return null;
                return (
                  <li key={id}>
                    <CardBody>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="break-words font-semibold">
                            Day {day.dayNumber}
                            {day.title && ` · ${day.title}`}
                          </h3>
                          <time dateTime={day.date} className="text-sm text-ink-soft">
                            {formatDate(day.date)}
                          </time>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={pending || day.dayNumber === 1}
                            aria-label={`Move day ${day.dayNumber} earlier`}
                            onClick={() => move(day, -1)}
                          >
                            Earlier
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={pending || day.dayNumber === trip.days.length}
                            aria-label={`Move day ${day.dayNumber} later`}
                            onClick={() => move(day, 1)}
                          >
                            Later
                          </Button>
                          <Button size="sm" variant="ghost" disabled={pending} onClick={() => open(id)}>
                            Edit day
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={pending}
                            className="text-danger"
                            onClick={() => remove(day)}
                          >
                            Delete day
                          </Button>
                        </div>
                      </div>
                      {day.notes && (
                        <p className="mt-3 whitespace-pre-wrap break-words text-sm text-ink-soft">{day.notes}</p>
                      )}
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <ButtonLink href={`/itineraries/${trip.id}/days/${day.id}`} variant="secondary" size="sm">
                          Manage activities
                        </ButtonLink>
                        <span className="text-sm text-ink-soft">
                          {pluralize(day.activities.length, 'activity', 'activities')}
                        </span>
                      </div>
                    </CardBody>
                  </li>
                );
              })}
            </ol>
          </Card>
        ))
      ) : (
        <EmptyState title="No days planned" description="Add the first city and choose what you want to do there." />
      )}
      <Dialog
        open={editing !== null}
        onClose={() => open(null)}
        title={selected ? `Edit day ${selected.dayNumber}` : 'Add a day'}
      >
        {editing && (
          <DayForm
            key={editing}
            day={selected}
            days={trip.days}
            pending={pending}
            errors={fieldErrors}
            error={formError}
            onSave={save}
            onCancel={() => open(null)}
          />
        )}
      </Dialog>
    </div>
  );
}
