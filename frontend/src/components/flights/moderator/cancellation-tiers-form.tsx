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
  IconButton,
  Input,
  PlusIcon,
  TrashIcon,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { useSubmit } from '@/lib/hooks/use-submit';
import { describeTiers } from '../format';
import type { Airline, CancellationTier } from '../types';

interface Row {
  key: number;
  minDays: string;
  refundPercent: string;
}

const MAX_TIERS = 20;
let nextKey = 1;
const row = (tier?: CancellationTier): Row => ({
  key: nextKey++,
  minDays: tier ? String(tier.minDays) : '',
  refundPercent: tier ? String(tier.refundPercent) : '',
});

/**
 * FLT-09: refund tiers. A cancelled booking gets the refund of the highest threshold that is
 * at or below the days left before departure; below every threshold there is no refund.
 */
export function CancellationTiersForm({ airline }: { airline: Airline }) {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = useState<Row[]>(() =>
    airline.cancellationTiers.length ? airline.cancellationTiers.map(row) : [row()],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filled = rows.filter((r) => r.minDays.trim() !== '' || r.refundPercent.trim() !== '');
  const tiers: CancellationTier[] = filled.map((r) => ({
    minDays: Number(r.minDays),
    refundPercent: Number(r.refundPercent),
  }));

  const { submit, pending, fieldErrors, formError } = useSubmit(async () => {
    await api.put<Airline>(`/airlines/${airline.id}/cancellation-policy`, { tiers });
    toast.success('Cancellation policy saved');
    router.refresh();
  });

  function save() {
    const found: Record<string, string> = {};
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
    errors[`${r.key}.${key}`] ?? fieldErrors[`tiers.${filled.indexOf(r)}.${key}`];
  const update = (key: number, change: Partial<Row>) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...change } : r)));
  const preview = Object.keys(errors).length ? [] : describeTiers(tiers.filter((t) => !Number.isNaN(t.minDays)));

  return (
    <Card>
      <CardHeader
        title="Cancellation policy"
        description="Refund tiers for confirmed bookings, counted in whole days before departure."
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
          {fieldErrors.tiers && <Alert tone="danger">{fieldErrors.tiers}</Alert>}

          <ul className="flex flex-col gap-3">
            {rows.map((r, i) => (
              <li key={r.key} className="grid grid-cols-[1fr_1fr_auto] items-start gap-3">
                <Field label="Days before departure, at least" hideLabel={i > 0} error={rowError(r, 'minDays')}>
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
                <li>Closer to departure than that: no refund.</li>
              </ul>
            ) : (
              <p className="mt-1 text-ink-soft">No refunds on cancellation.</p>
            )}
          </div>

          <div>
            <Button type="submit" loading={pending}>
              Save cancellation policy
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
