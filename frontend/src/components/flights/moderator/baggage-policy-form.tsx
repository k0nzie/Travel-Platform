'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  Field,
  FieldRow,
  Input,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { useSubmit } from '@/lib/hooks/use-submit';
import { CABIN_TYPES, type Airline, type BaggagePolicy, type CabinType } from '../types';

interface CabinRow {
  enabled: boolean;
  freeBags: string;
  maxWeightKg: string;
}

const isWhole = (v: string) => /^\d+$/.test(v.trim());
const isPositive = (v: string) => v.trim() !== '' && Number(v) > 0;

/**
 * FLT-08: the airline-wide baggage policy. Each cabin's free allowance applies to every flight
 * unless the flight's cabin sets its own (FLT-04). Extra bags have one price per bag.
 */
export function BaggagePolicyForm({ airline }: { airline: Airline }) {
  const router = useRouter();
  const toast = useToast();
  const policy = airline.baggagePolicy;
  const [extraBagPrice, setExtraBagPrice] = useState(policy ? String(policy.extraBagPrice) : '');
  const [maxExtra, setMaxExtra] = useState(policy ? String(policy.maxExtraBagsPerPassenger) : '0');
  const [cabins, setCabins] = useState<Record<CabinType, CabinRow>>(
    () =>
      Object.fromEntries(
        CABIN_TYPES.map((cabin) => {
          const found = policy?.cabins.find((c) => c.cabin === cabin);
          return [
            cabin,
            {
              enabled: !!found,
              freeBags: found ? String(found.freeBags) : '1',
              maxWeightKg: found ? String(found.maxWeightKg) : '23',
            },
          ];
        }),
      ) as Record<CabinType, CabinRow>,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const enabled = CABIN_TYPES.filter((c) => cabins[c].enabled);

  const { submit, pending, fieldErrors, formError } = useSubmit(async () => {
    const body: BaggagePolicy = {
      extraBagPrice: Number(extraBagPrice),
      maxExtraBagsPerPassenger: Number(maxExtra),
      cabins: enabled.map((cabin) => ({
        cabin,
        freeBags: Number(cabins[cabin].freeBags),
        maxWeightKg: Number(cabins[cabin].maxWeightKg),
      })),
    };
    await api.put<Airline>(`/airlines/${airline.id}/baggage-policy`, body);
    toast.success('Baggage policy saved');
    router.refresh();
  });

  function save() {
    const found: Record<string, string> = {};
    if (!isPositive(extraBagPrice)) found.extraBagPrice = 'Enter a price above 0.';
    if (!isWhole(maxExtra)) found.maxExtraBagsPerPassenger = 'Enter a whole number, 0 or more.';
    for (const cabin of enabled) {
      if (!isWhole(cabins[cabin].freeBags)) found[`${cabin}.freeBags`] = 'Whole number, 0 or more.';
      if (!isPositive(cabins[cabin].maxWeightKg)) found[`${cabin}.maxWeightKg`] = 'Above 0 kg.';
    }
    setErrors(found);
    if (!Object.keys(found).length) void submit();
  }

  // The backend reports cabin errors by position in the array it received ("cabins.1.freeBags").
  const cabinError = (cabin: CabinType, key: 'freeBags' | 'maxWeightKg') =>
    errors[`${cabin}.${key}`] ?? fieldErrors[`cabins.${enabled.indexOf(cabin)}.${key}`];
  const setCabin = (cabin: CabinType, change: Partial<CabinRow>) =>
    setCabins((all) => ({ ...all, [cabin]: { ...all[cabin], ...change } }));

  return (
    <Card>
      <CardHeader
        title="Baggage policy"
        description="Applies to all your flights. A flight's cabin can override its free allowance."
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
          <FieldRow>
            <Field
              label="Price per extra bag"
              hint="In the platform currency, per bag and per flight."
              error={errors.extraBagPrice ?? fieldErrors.extraBagPrice}
              required
            >
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={extraBagPrice}
                onChange={(e) => setExtraBagPrice(e.target.value)}
              />
            </Field>
            <Field
              label="Extra bags allowed per passenger"
              hint="0 means extra bags cannot be bought."
              error={errors.maxExtraBagsPerPassenger ?? fieldErrors.maxExtraBagsPerPassenger}
              required
            >
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={maxExtra}
                onChange={(e) => setMaxExtra(e.target.value)}
              />
            </Field>
          </FieldRow>

          <div>
            <p className="mb-2 text-sm font-semibold text-ink">Free checked bags per cabin</p>
            <Table>
              <THead>
                <tr>
                  <TH>Cabin</TH>
                  <TH>Free bags</TH>
                  <TH>Max kg per bag</TH>
                </tr>
              </THead>
              <TBody>
                {CABIN_TYPES.map((cabin) => (
                  <TR key={cabin}>
                    <TD>
                      <Checkbox
                        label={cabin}
                        checked={cabins[cabin].enabled}
                        onChange={(e) => setCabin(cabin, { enabled: e.target.checked })}
                      />
                    </TD>
                    <TD>
                      <Field label={`${cabin} free bags`} hideLabel error={cabinError(cabin, 'freeBags')}>
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={1}
                          disabled={!cabins[cabin].enabled}
                          value={cabins[cabin].freeBags}
                          onChange={(e) => setCabin(cabin, { freeBags: e.target.value })}
                          className="w-24"
                        />
                      </Field>
                    </TD>
                    <TD>
                      <Field label={`${cabin} max kg per bag`} hideLabel error={cabinError(cabin, 'maxWeightKg')}>
                        <Input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="0.5"
                          disabled={!cabins[cabin].enabled}
                          value={cabins[cabin].maxWeightKg}
                          onChange={(e) => setCabin(cabin, { maxWeightKg: e.target.value })}
                          className="w-28"
                        />
                      </Field>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <p className="mt-2 text-sm text-ink-soft">Unticked cabins get no free checked bags.</p>
          </div>

          <div>
            <Button type="submit" loading={pending}>
              Save baggage policy
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
