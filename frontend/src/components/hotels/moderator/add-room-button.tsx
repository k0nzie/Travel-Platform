'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert, Button, Dialog, Field, FieldRow, Input, PlusIcon, useToast } from '@/components/ui';
import { api } from '@/lib/api/client';
import { useSubmit } from '@/lib/hooks/use-submit';
import { toMinor } from '@/lib/format';
import { PLATFORM_CURRENCY } from '../format';
import type { ManagedRoom } from '../types';

const EMPTY = { roomLabel: '', roomType: '', beds: '1', maxOccupancy: '2', price: '' };

/** HTL-03: add one individually bookable room. Its label must be unique in the hotel. */
export function AddRoomButton({ hotelId }: { hotelId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (key: keyof typeof EMPTY, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const { submit, pending, fieldErrors, formError, reset } = useSubmit(async () => {
    const room = await api.post<ManagedRoom>(`/hotels/${hotelId}/rooms`, {
      roomLabel: form.roomLabel.trim(),
      roomType: form.roomType.trim(),
      beds: Number(form.beds),
      maxOccupancy: Number(form.maxOccupancy),
      pricePerNightMinor: toMinor(form.price, PLATFORM_CURRENCY),
    });
    toast.success(`Room ${room.roomLabel} added`);
    setOpen(false);
    setForm(EMPTY);
    // Straight to the room so the moderator can publish its bookable dates (HTL-04).
    router.push(`/moderator/hotel/rooms/${room.id}`);
  });

  function save() {
    const found: Record<string, string> = {};
    const whole = (v: string) => /^\d+$/.test(v.trim()) && Number(v) >= 1;
    if (!form.roomLabel.trim()) found.roomLabel = 'Enter a room number or name.';
    else if (form.roomLabel.trim().length > 80) found.roomLabel = 'At most 80 characters.';
    if (!form.roomType.trim()) found.roomType = 'Enter a room type, e.g. Deluxe double.';
    else if (form.roomType.trim().length > 80) found.roomType = 'At most 80 characters.';
    if (!whole(form.beds)) found.beds = 'At least 1 bed.';
    if (!whole(form.maxOccupancy)) found.maxOccupancy = 'At least 1 guest.';
    if (!(Number(form.price) > 0)) found.pricePerNightMinor = 'Enter a price above 0.';
    setErrors(found);
    if (!Object.keys(found).length) void submit();
  }

  const err = (key: string) => errors[key] ?? fieldErrors[key];
  const close = () => {
    if (pending) return;
    setOpen(false);
    setErrors({});
    reset();
  };

  return (
    <>
      <Button icon={<PlusIcon className="size-4" />} onClick={() => setOpen(true)}>
        Add room
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title="Add a room"
        description="Each room is booked on its own. Add its bookable dates next."
        footer={
          <>
            <Button variant="secondary" disabled={pending} onClick={close}>
              Cancel
            </Button>
            <Button type="submit" form="add-room-form" loading={pending}>
              Add room
            </Button>
          </>
        }
      >
        <form
          id="add-room-form"
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {formError && <Alert tone="danger">{formError}</Alert>}
          <FieldRow>
            <Field label="Room number or name" error={err('roomLabel')} required>
              <Input value={form.roomLabel} placeholder="e.g. 101" onChange={(e) => set('roomLabel', e.target.value)} />
            </Field>
            <Field label="Room type" error={err('roomType')} required>
              <Input
                value={form.roomType}
                placeholder="e.g. Deluxe double"
                onChange={(e) => set('roomType', e.target.value)}
              />
            </Field>
          </FieldRow>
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
              placeholder="e.g. 120"
              onChange={(e) => set('price', e.target.value)}
            />
          </Field>
        </form>
      </Dialog>
    </>
  );
}
