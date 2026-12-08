'use client';

import { useState } from 'react';
import { AirportInput } from '@/components/flights/airport-input';
import type { PassengerCounts } from '@/components/flights/types';
import { Button, Field, FieldRow, Input, Select } from '@/components/ui';
import { formatDate } from '@/lib/format';
import type { CityGroup } from './types';

export interface ContextFlightValues {
  kind: 'arrival' | 'between';
  origin: string;
  leg: string;
  roundTrip: boolean;
  departureDate: string;
  returnDate: string;
}

export function FlightContextForm({
  path,
  groups,
  initial,
  passengers,
  errors,
}: {
  path: string;
  groups: CityGroup[];
  initial: ContextFlightValues;
  passengers: PassengerCounts;
  errors: Record<string, string>;
}) {
  const [kind, setKind] = useState(initial.kind);
  const [origin, setOrigin] = useState(initial.origin);
  const [roundTrip, setRoundTrip] = useState(initial.roundTrip);
  const [departureDate, setDepartureDate] = useState(initial.departureDate);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={path} className="space-y-4">
      <Field label="Search for">
        <Select
          name="kind"
          value={kind}
          onChange={(event) => setKind(event.target.value === 'between' ? 'between' : 'arrival')}
        >
          <option value="arrival">Flights to {groups[0].cityName}</option>
          <option value="between" disabled={groups.length < 2}>
            Flights between trip cities
          </option>
        </Select>
      </Field>
      {kind === 'arrival' ? (
        <>
          <FieldRow>
            <Field
              label="Origin airport"
              hint="Search the official airport list and select an IATA code."
              error={errors.origin}
              required
            >
              <AirportInput
                name="origin"
                value={origin}
                onChange={setOrigin}
                required
                placeholder="Airport, city or code"
              />
            </Field>
            <Field label="Trip type">
              <Select
                name="roundTrip"
                value={String(roundTrip)}
                onChange={(event) => setRoundTrip(event.target.value === 'true')}
              >
                <option value="false">One-way</option>
                <option value="true">Round trip</option>
              </Select>
            </Field>
          </FieldRow>
          <FieldRow>
            <Field label="Outbound date" error={errors.departureDate} required>
              <Input
                name="departureDate"
                type="date"
                min={today}
                value={departureDate}
                onChange={(event) => setDepartureDate(event.target.value)}
                required
              />
            </Field>
            {roundTrip && (
              <Field label="Return date" error={errors.returnDate} required>
                <Input
                  name="returnDate"
                  type="date"
                  min={departureDate || today}
                  defaultValue={initial.returnDate}
                  required
                />
              </Field>
            )}
          </FieldRow>
        </>
      ) : (
        <Field label="City leg" error={errors.leg} required>
          <Select name="leg" defaultValue={initial.leg} required>
            {groups.slice(1).map((group, index) => (
              <option value={index + 1} key={group.dayIds[0]}>
                {groups[index].cityName} → {group.cityName} · {formatDate(group.startDate)}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Adults" error={errors.adults}>
          <Input name="adults" type="number" min={1} max={9} defaultValue={passengers.adults} required />
        </Field>
        <Field label="Children" error={errors.children}>
          <Input name="children" type="number" min={0} max={8} defaultValue={passengers.children} required />
        </Field>
        <Field label="Infants" error={errors.infants}>
          <Input name="infants" type="number" min={0} max={9} defaultValue={passengers.infants} required />
        </Field>
      </div>
      <Button type="submit">Search flights</Button>
    </form>
  );
}
