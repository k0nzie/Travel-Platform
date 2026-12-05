'use client';

import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Dialog,
  Field,
  FieldRow,
  Input,
  PenIcon,
  PlusIcon,
  useConfirm,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { useSubmit } from '@/lib/hooks/use-submit';
import { formatDate, pluralize, todayIso, toMinor } from '@/lib/format';
import { isIsoDay, nightsBetween, PLATFORM_CURRENCY } from '../format';
import type { BlockedRange, DateRange, ManagedRoom } from '../types';

/*
 * The room page of the hotel dashboard (HTL-03…06). Every date range here is like a stay:
 * startDate is the first night and endDate is the day after the last night (not included).
 */

const base = (room: ManagedRoom) => `/hotels/${room.hotelId}/rooms/${room.id}`;

/** "12 Dec 2026 – 15 Dec 2026 · 3 nights" */
export function describeRange(range: DateRange) {
  return `${formatDate(range.startDate)} – ${formatDate(range.endDate)} · ${pluralize(
    nightsBetween(range.startDate, range.endDate),
    'night',
  )}`;
}

/** Checks a pair of date inputs; returns field errors keyed startDate / endDate. */
function checkRange(range: DateRange): Record<string, string> {
  const found: Record<string, string> = {};
  if (!isIsoDay(range.startDate)) found.startDate = 'Choose the first night.';
  if (!isIsoDay(range.endDate)) found.endDate = 'Choose the end date.';
  else if (isIsoDay(range.startDate) && range.endDate <= range.startDate)
    found.endDate = 'Must be after the first night.';
  return found;
}

function RangeInputs({
  value,
  onChange,
  errors,
}: {
  value: DateRange;
  onChange: (next: DateRange) => void;
  errors: Record<string, string | undefined>;
}) {
  return (
    <FieldRow>
      <Field label="First night" error={errors.startDate} required>
        <Input
          type="date"
          value={value.startDate}
          onChange={(e) => onChange({ ...value, startDate: e.target.value })}
        />
      </Field>
      <Field label="Until (not included)" hint="The last night is the day before." error={errors.endDate} required>
        <Input
          type="date"
          min={value.startDate || undefined}
          value={value.endDate}
          onChange={(e) => onChange({ ...value, endDate: e.target.value })}
        />
      </Field>
    </FieldRow>
  );
}

/* ---------- beds, occupancy, price ---------- */

/** HTL-03: beds, occupancy and nightly price. Label and type stay as created. */
export function RoomDetailsForm({ room }: { room: ManagedRoom }) {
  const router = useRouter();
  const toast = useToast();
  const unit = toMinor(1, PLATFORM_CURRENCY);
  const [form, setForm] = useState({
    beds: String(room.beds),
    maxOccupancy: String(room.maxOccupancy),
    price: String(room.pricePerNightMinor / unit),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const { submit, pending, fieldErrors, formError } = useSubmit(async () => {
    await api.patch<ManagedRoom>(base(room), {
      beds: Number(form.beds),
      maxOccupancy: Number(form.maxOccupancy),
      pricePerNightMinor: toMinor(form.price, PLATFORM_CURRENCY),
    });
    toast.success('Room saved');
    router.refresh();
  });

  function save() {
    const found: Record<string, string> = {};
    const whole = (v: string) => /^\d+$/.test(v.trim()) && Number(v) >= 1;
    if (!whole(form.beds)) found.beds = 'At least 1 bed.';
    if (!whole(form.maxOccupancy)) found.maxOccupancy = 'At least 1 guest.';
    if (!(Number(form.price) > 0)) found.pricePerNightMinor = 'Enter a price above 0.';
    setErrors(found);
    if (!Object.keys(found).length) void submit();
  }

  const err = (key: string) => errors[key] ?? fieldErrors[key];

  return (
    <Card>
      <CardHeader title="Room details" description="New prices apply to new bookings only." />
      <CardBody>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {formError && <Alert tone="danger">{formError}</Alert>}
          <FieldRow>
            <Field label="Beds" error={err('beds')} required>
              <Input type="number" min={1} step={1} value={form.beds} onChange={(e) => set('beds', e.target.value)} />
            </Field>
            <Field label="Sleeps up to" error={err('maxOccupancy')} required>
              <Input
                type="number"
                min={1}
                step={1}
                value={form.maxOccupancy}
                onChange={(e) => set('maxOccupancy', e.target.value)}
              />
            </Field>
          </FieldRow>
          <Field label={`Price per night (${PLATFORM_CURRENCY})`} error={err('pricePerNightMinor')} required>
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={form.price}
              onChange={(e) => set('price', e.target.value)}
            />
          </Field>
          <div>
            <Button type="submit" loading={pending} disabled={room.status !== 'active'}>
              Save room
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

/* ---------- a date range dialog, shared by bookable and blocked dates ---------- */

type RangeValue = DateRange & { reason?: string };

function RangeDialog({
  formId,
  title,
  description,
  initial,
  submitLabel,
  withReason = false,
  onClose,
  onSave,
}: {
  formId: string;
  title: string;
  description?: ReactNode;
  initial: RangeValue;
  submitLabel: string;
  withReason?: boolean;
  onClose: () => void;
  onSave: (value: RangeValue) => Promise<void>;
}) {
  const [value, setValue] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { submit, pending, fieldErrors, formError } = useSubmit(async () => {
    await onSave(value);
  });

  function save() {
    const found = checkRange(value);
    if (withReason && (value.reason ?? '').length > 200) found.reason = 'At most 200 characters.';
    setErrors(found);
    if (!Object.keys(found).length) void submit();
  }

  const close = () => {
    if (!pending) onClose();
  };

  return (
    <Dialog
      open
      onClose={close}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" disabled={pending} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={pending}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {formError && <Alert tone="danger">{formError}</Alert>}
        <RangeInputs
          value={value}
          onChange={(next) => setValue((v) => ({ ...v, ...next }))}
          errors={{
            startDate: errors.startDate ?? fieldErrors.startDate,
            endDate: errors.endDate ?? fieldErrors.endDate,
          }}
        />
        {withReason && (
          <Field
            label="Reason"
            hint="Optional, shown on your status calendar."
            error={errors.reason ?? fieldErrors.reason}
          >
            <Input
              value={value.reason ?? ''}
              maxLength={200}
              placeholder="e.g. Air conditioning repair"
              onChange={(e) => setValue((v) => ({ ...v, reason: e.target.value }))}
            />
          </Field>
        )}
      </form>
    </Dialog>
  );
}

/* ---------- bookable dates ---------- */

/** HTL-04: the dates a room can be booked. Ranges cannot overlap; a change must keep live bookings inside. */
export function RoomAvailability({ room }: { room: ManagedRoom }) {
  const router = useRouter();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<DateRange | null>(null);
  const active = room.status === 'active';
  const today = todayIso();

  return (
    <Card>
      <CardHeader
        title="Bookable dates"
        description="Travellers can only book nights inside these ranges."
        actions={
          <Button
            size="sm"
            variant="secondary"
            icon={<PlusIcon className="size-4" />}
            disabled={!active}
            onClick={() => setAdding(true)}
          >
            Add dates
          </Button>
        }
      />
      <CardBody>
        {room.availabilityRanges.length ? (
          <ul className="divide-y divide-line">
            {room.availabilityRanges.map((range) => {
              const past = range.endDate <= today;
              return (
                <li key={`${range.startDate}-${range.endDate}`} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className={past ? 'flex-1 text-ink-soft' : 'flex-1 text-ink'}>{describeRange(range)}</span>
                  {past && <Badge>Past</Badge>}
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<PenIcon className="size-4" />}
                    disabled={!active}
                    onClick={() => setEditing(range)}
                  >
                    Change
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-signal-ink">No bookable dates yet, so this room never shows in search.</p>
        )}
      </CardBody>

      {adding && (
        <RangeDialog
          formId="add-availability-form"
          title="Add bookable dates"
          initial={{ startDate: today, endDate: '' }}
          submitLabel="Add dates"
          onClose={() => setAdding(false)}
          onSave={async (value) => {
            await api.post(`${base(room)}/availability`, { startDate: value.startDate, endDate: value.endDate });
            toast.success('Bookable dates added');
            setAdding(false);
            router.refresh();
          }}
        />
      )}
      {editing && (
        <RangeDialog
          formId="edit-availability-form"
          title="Change bookable dates"
          description="Nights already booked must stay inside the new range."
          initial={editing}
          submitLabel="Save dates"
          onClose={() => setEditing(null)}
          onSave={async (value) => {
            await api.patch(`${base(room)}/availability`, {
              originalStartDate: editing.startDate,
              originalEndDate: editing.endDate,
              startDate: value.startDate,
              endDate: value.endDate,
            });
            toast.success('Bookable dates changed');
            setEditing(null);
            router.refresh();
          }}
        />
      )}
    </Card>
  );
}

/* ---------- blocked dates ---------- */

/** HTL-05: take a room out of sale for some nights (maintenance). Booked nights cannot be blocked. */
export function RoomBlocks({ room }: { room: ManagedRoom }) {
  const router = useRouter();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const today = todayIso();
  const active = room.status === 'active';
  const upcoming: BlockedRange[] = room.blockedRanges.filter((b) => b.endDate > today);

  return (
    <Card>
      <CardHeader
        title="Blocked dates"
        description="Blocked nights cannot be booked, even inside bookable dates."
        actions={
          <Button
            size="sm"
            variant="secondary"
            icon={<PlusIcon className="size-4" />}
            disabled={!active}
            onClick={() => setAdding(true)}
          >
            Block dates
          </Button>
        }
      />
      <CardBody>
        {upcoming.length ? (
          <ul className="divide-y divide-line">
            {upcoming.map((block) => (
              <li key={`${block.startDate}-${block.endDate}`} className="py-2.5">
                <p className="text-ink">{describeRange(block)}</p>
                {block.reason && <p className="text-sm text-ink-soft">{block.reason}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-soft">No upcoming blocked dates.</p>
        )}
      </CardBody>
      {adding && (
        <RangeDialog
          formId="block-dates-form"
          withReason
          title="Block dates"
          description="Only nights with no booking can be blocked."
          initial={{ startDate: today, endDate: '', reason: '' }}
          submitLabel="Block dates"
          onClose={() => setAdding(false)}
          onSave={async (value) => {
            const reason = value.reason?.trim();
            await api.post(`${base(room)}/blocks`, {
              startDate: value.startDate,
              endDate: value.endDate,
              ...(reason ? { reason } : {}),
            });
            toast.success('Dates blocked');
            setAdding(false);
            router.refresh();
          }}
        />
      )}
    </Card>
  );
}

/* ---------- deactivate and delete ---------- */

/** HTL-06: deactivating stops new bookings; deleting is only for rooms that were never reserved. */
export function RoomDangerZone({ room }: { room: ManagedRoom }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState<'deactivate' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function deactivate() {
    const ok = await confirm({
      title: `Deactivate room ${room.roomLabel}?`,
      description: 'It stops appearing in search and cannot be booked again. Existing bookings are kept.',
      confirmLabel: 'Deactivate room',
      tone: 'danger',
    });
    if (!ok) return;
    setBusy('deactivate');
    setError(null);
    try {
      await api.patch(`${base(room)}/deactivate`);
      toast.success(`Room ${room.roomLabel} deactivated`);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    const ok = await confirm({
      title: `Delete room ${room.roomLabel}?`,
      description: 'The room and its dates are removed for good. A room that was ever reserved cannot be deleted.',
      confirmLabel: 'Delete room',
      tone: 'danger',
    });
    if (!ok) return;
    setBusy('delete');
    setError(null);
    try {
      await api.delete(`/hotels/${room.hotelId}/rooms/${room.id}`);
      toast.success(`Room ${room.roomLabel} deleted`);
      router.push('/moderator/hotel/rooms');
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardHeader title="Remove this room" />
      <CardBody className="flex flex-col gap-3">
        {error && <Alert tone="danger">{error}</Alert>}
        <p className="text-sm text-ink-soft">
          Deactivate a room that has had bookings. Delete a room only if it was added by mistake.
        </p>
        <div className="flex flex-wrap gap-2">
          {room.status === 'active' && (
            <Button variant="secondary" loading={busy === 'deactivate'} disabled={!!busy} onClick={deactivate}>
              Deactivate room
            </Button>
          )}
          <Button variant="danger" loading={busy === 'delete'} disabled={!!busy} onClick={remove}>
            Delete room
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
