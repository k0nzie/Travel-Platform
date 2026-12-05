'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  Field,
  FieldRow,
  IconButton,
  Input,
  PlusIcon,
  TrashIcon,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { useSubmit } from '@/lib/hooks/use-submit';
import { describeTiers } from '../format';
import type { CancellationTier, Hotel } from '../types';

interface Row {
  key: number;
  minDays: string;
  refundPercent: string;
}

const MAX_TIERS = 20;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
let nextKey = 1;
const row = (tier?: CancellationTier): Row => ({
  key: nextKey++,
  minDays: tier ? String(tier.minDays) : '',
  refundPercent: tier ? String(tier.refundPercent) : '',
});

/**
 * HTL-09 check-in and check-out times and HTL-10 refund tiers, saved together. A cancelled
 * reservation gets the refund of the highest threshold at or below the days left before check-in.
 */
export function HotelPoliciesForm({ hotel }: { hotel: Hotel }) {
  const router = useRouter();
  const toast = useToast();
  const [times, setTimes] = useState({
    checkInTime: hotel.checkInTime ?? '14:00',
    checkOutTime: hotel.checkOutTime ?? '12:00',
  });
  const [rows, setRows] = useState<Row[]>(() =>
    hotel.cancellationTiers.length ? hotel.cancellationTiers.map(row) : [row()],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filled = rows.filter((r) => r.minDays.trim() !== '' || r.refundPercent.trim() !== '');
  const tiers: CancellationTier[] = filled.map((r) => ({
    minDays: Number(r.minDays),
    refundPercent: Number(r.refundPercent),
  }));

  const { submit, pending, fieldErrors, formError } = useSubmit(async () => {
    await api.put<Hotel>(`/hotels/${hotel.id}/policies`, { ...times, cancellationTiers: tiers });
    toast.success('Policies saved');
    router.refresh();
  });

  function save() {
    const found: Record<string, string> = {};
    if (!TIME.test(times.checkInTime)) found.checkInTime = 'Use a time such as 14:00.';
    if (!TIME.test(times.checkOutTime)) found.checkOutTime = 'Use a time such as 12:00.';
    const seen = new Set<number>();
    for (const r of filled) {
      const days = Number(r.minDays);
      const percent = Number(r.refundPercent);
      if (!/^\d+$/.test(r.minDays.trim())) found[`${r.key}.minDays`] = 'Whole days, 0 or more.';
      else if (seen.has(days)) found[`${r.key}.minDays`] = 'Each number of days can be used once.';
      seen.add(days);
      if (r.refundPercent.trim() === '' || !(percent >= 0 && percent <= 100))
        found[`${r.key}.refundPercent`] = 'Between 0 and 100.';
    }
    setErrors(found);
    if (!Object.keys(found).length) void submit();
  }

  const rowError = (r: Row, key: 'minDays' | 'refundPercent') =>
    errors[`${r.key}.${key}`] ?? fieldErrors[`cancellationTiers.${filled.indexOf(r)}.${key}`];
  const update = (key: number, change: Partial<Row>) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...change } : r)));
  const tierErrors = Object.keys(errors).some((k) => k.includes('.'));
  const preview = tierErrors ? [] : describeTiers(tiers.filter((t) => !Number.isNaN(t.minDays)));

  return (
    <Card>
      <CardHeader
        title="Check-in, check-out and cancellation"
        description="Shown on your hotel page and before travellers pay."
      />
      <CardBody>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="flex flex-col gap-5"
        >
          {formError && <Alert tone="danger">{formError}</Alert>}
          {fieldErrors.cancellationTiers && <Alert tone="danger">{fieldErrors.cancellationTiers}</Alert>}

          <FieldRow>
            <Field label="Check-in from" error={errors.checkInTime ?? fieldErrors.checkInTime} required>
              <Input
                type="time"
                value={times.checkInTime}
                onChange={(e) => setTimes((t) => ({ ...t, checkInTime: e.target.value }))}
              />
            </Field>
            <Field label="Check-out by" error={errors.checkOutTime ?? fieldErrors.checkOutTime} required>
              <Input
                type="time"
                value={times.checkOutTime}
                onChange={(e) => setTimes((t) => ({ ...t, checkOutTime: e.target.value }))}
              />
            </Field>
          </FieldRow>

          <div>
            <h3 className="text-sm font-semibold text-ink">Refund tiers</h3>
            <p className="text-sm text-ink-soft">Counted in whole days before check-in.</p>
          </div>
          <ul className="flex flex-col gap-3">
            {rows.map((r, i) => (
              <li key={r.key} className="grid grid-cols-[1fr_1fr_auto] items-start gap-3">
                <Field label="Days before check-in, at least" hideLabel={i > 0} error={rowError(r, 'minDays')}>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    placeholder="e.g. 7"
                    value={r.minDays}
                    onChange={(e) => update(r.key, { minDays: e.target.value })}
                  />
                </Field>
                <Field label="Refund (%)" hideLabel={i > 0} error={rowError(r, 'refundPercent')}>
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step="any"
                    placeholder="e.g. 100"
                    value={r.refundPercent}
                    onChange={(e) => update(r.key, { refundPercent: e.target.value })}
                  />
                </Field>
                <IconButton
                  aria-label={`Remove tier ${i + 1}`}
                  className={i === 0 ? 'mt-[1.625rem]' : undefined}
                  onClick={() => setRows((all) => (all.length > 1 ? all.filter((x) => x.key !== r.key) : [row()]))}
                >
                  <TrashIcon className="size-4" />
                </IconButton>
              </li>
            ))}
          </ul>
          <div>
            <Button
              variant="secondary"
              size="sm"
              icon={<PlusIcon className="size-4" />}
              disabled={rows.length >= MAX_TIERS}
              onClick={() => setRows((all) => [...all, row()])}
            >
              Add tier
            </Button>
          </div>

          <div className="rounded-control bg-sunken/60 px-4 py-3 text-sm">
            <p className="font-semibold text-ink">What travellers will see</p>
            {preview.length ? (
              <ul className="mt-1 list-disc pl-5 text-ink-soft">
                {preview.map((s) => (
                  <li key={s}>{s}</li>
                ))}
                <li>Closer to check-in than that: no refund.</li>
              </ul>
            ) : (
              <p className="mt-1 text-ink-soft">No refunds on cancellation.</p>
            )}
          </div>

          <div>
            <Button type="submit" loading={pending}>
              Save policies
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
