'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, CalendarIcon, Field, Input } from '@/components/ui';
import { todayIso } from '@/lib/format';
import { addDays } from './format';

/**
 * Dates on the hotel page (HTL-02, HTL-15). Writes checkIn and checkOut into the URL; the page
 * then loads the rooms free for that stay on the server.
 */
export function StayPicker({ checkIn = '', checkOut = '' }: { checkIn?: string; checkOut?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const today = todayIso();
  const [values, setValues] = useState({ checkIn, checkOut });
  const [errors, setErrors] = useState<{ checkIn?: string; checkOut?: string }>({});

  function submit(e: FormEvent) {
    e.preventDefault();
    const found: typeof errors = {};
    if (!values.checkIn) found.checkIn = 'Choose a check-in date.';
    else if (values.checkIn < today) found.checkIn = 'Check-in cannot be in the past.';
    if (!values.checkOut) found.checkOut = 'Choose a check-out date.';
    else if (values.checkIn && values.checkOut <= values.checkIn) found.checkOut = 'At least one night after check-in.';
    setErrors(found);
    if (Object.keys(found).length) return;
    const next = new URLSearchParams(params.toString());
    next.set('checkIn', values.checkIn);
    next.set('checkOut', values.checkOut);
    router.push(`${pathname}?${next.toString()}#rooms`, { scroll: false });
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
      <Field label="Check-in" error={errors.checkIn}>
        <Input
          type="date"
          min={today}
          value={values.checkIn}
          onChange={(e) => {
            const value = e.target.value;
            setValues((v) => ({
              checkIn: value,
              checkOut: value && (!v.checkOut || v.checkOut <= value) ? addDays(value, 1) : v.checkOut,
            }));
          }}
        />
      </Field>
      <Field label="Check-out" error={errors.checkOut}>
        <Input
          type="date"
          min={values.checkIn ? addDays(values.checkIn, 1) : today}
          value={values.checkOut}
          onChange={(e) => setValues((v) => ({ ...v, checkOut: e.target.value }))}
        />
      </Field>
      <Button type="submit" className="sm:mt-[1.625rem]" icon={<CalendarIcon className="size-4" />}>
        {checkIn ? 'Change dates' : 'Show free rooms'}
      </Button>
    </form>
  );
}
