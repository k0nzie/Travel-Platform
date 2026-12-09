'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Alert,
  BedIcon,
  Button,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  DetailList,
  Dialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  PlusIcon,
  Select,
  TrashIcon,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { ApiError, errorMessage } from '@/lib/api/errors';
import { useAuth, useRequireLogin } from '@/lib/auth/auth-context';
import { formatDate, formatMoney, pluralize } from '@/lib/format';
import { checkoutHref, describeStay, PLATFORM_CURRENCY } from './format';
import { CancellationPolicy, timeOrDash } from './hotel-bits';
import type { AvailableRoom, HotelBooking, HotelBookingRequest, HotelBookingSummary } from './types';

interface Assignment {
  adults: number;
  childrenAges: number[];
}

const CHILD_AGES = Array.from({ length: 18 }, (_, age) => age);

/** One room's problem, or null when its guests fit (HTL-16). */
function roomProblem(room: AvailableRoom, a: Assignment): string | null {
  const occupants = a.adults + a.childrenAges.length;
  if (occupants < 1) return 'Add at least one guest to this room.';
  if (occupants > room.maxOccupancy) return `This room sleeps at most ${pluralize(room.maxOccupancy, 'guest')}.`;
  return null;
}

/**
 * Room selection (HTL-15, HTL-16): pick one or more free rooms, say who sleeps in each,
 * review the server's price, then hold everything for 10 minutes (HTL-18) and continue to
 * Person 3's shared checkout with the new reservation.
 */
export function RoomSelector({
  hotelId,
  checkIn,
  checkOut,
  nights,
  rooms,
  searchedGuests,
  searchedRooms,
}: {
  hotelId: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: AvailableRoom[];
  searchedGuests?: number;
  searchedRooms?: number;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const requireLogin = useRequireLogin();
  const staff = !!user && user.role !== 'user';

  const [selected, setSelected] = useState<Record<string, Assignment>>({});
  const [showErrors, setShowErrors] = useState(false);
  const [summary, setSummary] = useState<HotelBookingSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<'summary' | 'hold' | null>(null);

  const chosen = rooms.filter((r) => selected[r.id]);
  const problems: Record<string, string | null> = Object.fromEntries(
    chosen.map((r) => [r.id, roomProblem(r, selected[r.id])]),
  );
  const adults = chosen.reduce((sum, r) => sum + selected[r.id].adults, 0);
  const guests = chosen.reduce((sum, r) => sum + selected[r.id].adults + selected[r.id].childrenAges.length, 0);
  const total = chosen.reduce((sum, r) => sum + r.totalStayPriceMinor, 0);
  const invalid = Object.values(problems).some(Boolean) || (chosen.length > 0 && adults < 1);

  const request: HotelBookingRequest = {
    hotelId,
    checkIn,
    checkOut,
    rooms: chosen.map((r) => ({ roomId: r.id, ...selected[r.id] })),
  };

  const update = (roomId: string, change: Partial<Assignment>) =>
    setSelected((all) => ({ ...all, [roomId]: { ...all[roomId], ...change } }));

  function toggle(room: AvailableRoom, on: boolean) {
    setError(null);
    setSelected((all) => {
      const next = { ...all };
      if (on) next[room.id] = { adults: Math.min(room.maxOccupancy, 2), childrenAges: [] };
      else delete next[room.id];
      return next;
    });
  }

  function explain(err: unknown) {
    if (err instanceof ApiError && err.code === 'ROOM_UNAVAILABLE') {
      // Someone else took a room meanwhile: reload the list so it disappears.
      router.refresh();
      return `${err.message}. The list of free rooms has been refreshed; choose again.`;
    }
    return errorMessage(err);
  }

  async function review() {
    if (!requireLogin()) return;
    setShowErrors(true);
    if (!chosen.length || invalid) return;
    setPending('summary');
    setError(null);
    try {
      setSummary(await api.post<HotelBookingSummary>('/hotel-bookings/summary', request));
    } catch (err) {
      setError(explain(err));
    } finally {
      setPending(null);
    }
  }

  async function hold() {
    setPending('hold');
    setError(null);
    try {
      const booking = await api.post<HotelBooking>('/hotel-bookings/hold', request);
      router.push(checkoutHref(booking.id));
    } catch (err) {
      setSummary(null);
      setError(explain(err));
      setPending(null);
    }
  }

  if (!rooms.length) {
    return (
      <EmptyState
        icon={<BedIcon className="size-6" />}
        title="No rooms free for these dates"
        description="Every room is booked, blocked or not offered for the whole stay. Try other dates."
      />
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
      <ul className="flex flex-col gap-3" aria-label="Free rooms">
        {rooms.map((room) => {
          const a = selected[room.id];
          const problem = showErrors && a ? problems[room.id] : null;
          return (
            <li key={room.id}>
              <Card className={a ? 'border-brand' : undefined}>
                <CardBody className="flex flex-col gap-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <Checkbox
                      checked={!!a}
                      onChange={(e) => toggle(room, e.target.checked)}
                      disabled={staff}
                      label={
                        <span className="font-semibold text-ink">
                          {room.roomType} <span className="font-normal text-ink-soft">· Room {room.roomLabel}</span>
                        </span>
                      }
                      description={`${pluralize(room.beds, 'bed')} · sleeps up to ${pluralize(room.maxOccupancy, 'guest')}`}
                    />
                    <div className="text-left sm:text-right">
                      <p className="font-semibold text-ink">
                        {formatMoney(room.pricePerNightMinor, PLATFORM_CURRENCY)} / night
                      </p>
                      <p className="text-sm text-ink-soft">
                        {formatMoney(room.totalStayPriceMinor, PLATFORM_CURRENCY)} for {pluralize(nights, 'night')}
                      </p>
                    </div>
                  </div>

                  {a && (
                    <fieldset className="flex flex-col gap-3 rounded-control bg-sunken/60 p-3">
                      <legend className="sr-only">Guests in room {room.roomLabel}</legend>
                      <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
                        <Field label="Adults">
                          <Input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={room.maxOccupancy}
                            value={a.adults}
                            onChange={(e) =>
                              update(room.id, { adults: Math.max(0, Math.floor(Number(e.target.value) || 0)) })
                            }
                          />
                        </Field>
                        <div className="flex flex-col gap-2">
                          <span className="text-sm font-medium text-ink">Children (0-17)</span>
                          <div className="flex flex-wrap items-end gap-2">
                            {a.childrenAges.map((age, i) => (
                              <div key={i} className="flex items-end gap-1">
                                <Field label={`Child ${i + 1} age`} className="w-28">
                                  <Select
                                    value={age}
                                    onChange={(e) => {
                                      const ages = [...a.childrenAges];
                                      ages[i] = Number(e.target.value);
                                      update(room.id, { childrenAges: ages });
                                    }}
                                  >
                                    {CHILD_AGES.map((n) => (
                                      <option key={n} value={n}>
                                        {n === 0 ? 'Under 1' : n}
                                      </option>
                                    ))}
                                  </Select>
                                </Field>
                                <IconButton
                                  aria-label={`Remove child ${i + 1}`}
                                  onClick={() =>
                                    update(room.id, { childrenAges: a.childrenAges.filter((_, j) => j !== i) })
                                  }
                                >
                                  <TrashIcon className="size-4" />
                                </IconButton>
                              </div>
                            ))}
                            <Button
                              variant="secondary"
                              size="sm"
                              icon={<PlusIcon className="size-4" />}
                              disabled={a.adults + a.childrenAges.length >= room.maxOccupancy}
                              onClick={() => update(room.id, { childrenAges: [...a.childrenAges, 5] })}
                            >
                              Add child
                            </Button>
                          </div>
                        </div>
                      </div>
                      {problem && (
                        <p className="text-sm text-danger" role="alert">
                          {problem}
                        </p>
                      )}
                    </fieldset>
                  )}
                </CardBody>
              </Card>
            </li>
          );
        })}
      </ul>

      <Card className="lg:sticky lg:top-24">
        <CardHeader title="Your stay" description={`${formatDate(checkIn)} to ${formatDate(checkOut)}`} />
        <CardBody className="flex flex-col gap-4">
          <DetailList
            columns={1}
            items={[
              { label: 'Nights', value: nights },
              { label: 'Rooms', value: chosen.length || '—' },
              { label: 'Guests', value: guests || '—' },
              { label: 'Total', value: <strong>{formatMoney(total, PLATFORM_CURRENCY)}</strong> },
            ]}
          />
          {!!searchedGuests && chosen.length > 0 && (guests !== searchedGuests || chosen.length !== searchedRooms) && (
            <p className="text-sm text-ink-soft">You searched for {describeStay(searchedGuests, searchedRooms ?? 1)}.</p>
          )}
          {showErrors && chosen.length > 0 && adults < 1 && (
            <Alert tone="danger">At least one adult must stay in one of the rooms.</Alert>
          )}
          {showErrors && !chosen.length && <Alert tone="danger">Select at least one room.</Alert>}
          {error && <Alert tone="danger">{error}</Alert>}
          <Button
            block
            disabled={staff}
            title={staff ? 'Only traveller accounts can book rooms' : undefined}
            loading={pending === 'summary'}
            onClick={review}
          >
            {chosen.length ? `Book ${pluralize(chosen.length, 'room')}` : 'Book rooms'}
          </Button>
          <p className="text-xs text-ink-soft">
            Next you see the final price and policies. Rooms are held for 10 minutes while you pay.
          </p>
        </CardBody>
      </Card>

      <Dialog
        open={!!summary}
        onClose={() => pending !== 'hold' && setSummary(null)}
        title="Review your booking"
        description={summary ? `${summary.hotelName} · ${pluralize(summary.nights, 'night')}` : undefined}
        size="lg"
        footer={
          <>
            <Button variant="secondary" disabled={pending === 'hold'} onClick={() => setSummary(null)}>
              Change rooms
            </Button>
            <Button loading={pending === 'hold'} onClick={hold}>
              Hold rooms and pay
            </Button>
          </>
        }
      >
        {summary && (
          <div className="flex flex-col gap-5">
            <DetailList
              columns={2}
              items={[
                { label: 'Check-in', value: `${formatDate(summary.checkIn)}, from ${timeOrDash(summary.checkInTime)}` },
                {
                  label: 'Check-out',
                  value: `${formatDate(summary.checkOut)}, by ${timeOrDash(summary.checkOutTime)}`,
                },
                { label: 'Guests', value: summary.guestCount },
                { label: 'Total', value: <strong>{formatMoney(summary.totalMinor, summary.currency)}</strong> },
              ]}
            />
            <ul className="flex flex-col divide-y divide-line rounded-control border border-line">
              {summary.rooms.map((r) => (
                <li key={r.roomId} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm">
                  <span>
                    <span className="font-semibold text-ink">
                      {r.roomType} · Room {r.roomLabel}
                    </span>
                    <span className="block text-ink-soft">
                      {pluralize(r.adults, 'adult')}
                      {r.childrenAges.length
                        ? `, ${pluralize(r.childrenAges.length, 'child', 'children')} (${r.childrenAges.length === 1 ? 'age' : 'ages'} ${r.childrenAges.join(', ')})`
                        : ''}
                    </span>
                  </span>
                  <span className="text-ink">
                    {formatMoney(r.pricePerNightMinor, summary.currency)} × {summary.nights} ={' '}
                    <strong>{formatMoney(r.totalMinor, summary.currency)}</strong>
                  </span>
                </li>
              ))}
            </ul>
            <div>
              <h3 className="text-sm font-semibold text-ink">Cancellation policy</h3>
              <CancellationPolicy tiers={summary.cancellationTiers} className="mt-1" />
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
