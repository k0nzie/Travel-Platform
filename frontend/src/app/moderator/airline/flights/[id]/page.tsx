import type { Metadata } from 'next';
import { FlightStatusBadge } from '@/components/flights/flight-status-badge';
import { formatFare } from '@/components/flights/format';
import { loadAssignedAirline } from '@/components/flights/moderator/assigned-airline';
import { CancelFlightButton } from '@/components/flights/moderator/cancel-flight-button';
import { FlightForm } from '@/components/flights/moderator/flight-form';
import { loadOwnFlight } from '@/components/flights/moderator/load-own-flight';
import {
  Alert,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  DetailList,
  PageHeader,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { formatDateTime, formatDuration } from '@/lib/format';

export const metadata: Metadata = { title: 'Flight' };

/** Person 2: edit (FLT-04, FLT-05) or cancel (FLT-06) one flight; read-only once departed or cancelled (FLT-30). */
export default async function AirlineFlightPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [flight, airline] = await Promise.all([loadOwnFlight(id), loadAssignedAirline()]);
  const editable = flight.status === 'Scheduled' && new Date(flight.departureAt).getTime() > Date.now();

  return (
    <>
      <PageHeader
        back={{ href: '/moderator/airline/flights', label: 'Flights' }}
        title={flight.flightNumber}
        description={`${flight.origin} → ${flight.destination} · departs ${formatDateTime(
          flight.departureAt,
          flight.originTimezone,
        )} local time`}
        actions={
          <>
            <FlightStatusBadge status={flight.status} />
            <ButtonLink href={`/moderator/airline/flights/${flight.id}/bookings`} variant="secondary" size="sm">
              Bookings
            </ButtonLink>
            {editable && <CancelFlightButton flightId={flight.id} flightNumber={flight.flightNumber} />}
          </>
        }
      />

      {editable && airline ? (
        <FlightForm airlineId={airline.id} airlineCode={airline.code} currency={flight.currency} flight={flight} />
      ) : (
        <div className="flex flex-col gap-6">
          {flight.status === 'Cancelled' ? (
            <Alert
              tone="danger"
              title="This flight is cancelled"
              action={<CancelFlightButton flightId={flight.id} flightNumber={flight.flightNumber} retry />}
            >
              Confirmed bookings were cancelled with a full refund and passengers were notified. If you were told some
              refunds could not start, retry them here.
            </Alert>
          ) : (
            <Alert tone="info" title="This flight has departed">
              Departed flights can no longer be edited or cancelled.
            </Alert>
          )}

          <Card>
            <CardHeader title="Schedule" />
            <CardBody>
              <DetailList
                columns={3}
                items={[
                  {
                    label: `Departure (${flight.originTimezone})`,
                    value: formatDateTime(flight.departureAt, flight.originTimezone),
                  },
                  {
                    label: `Arrival (${flight.destinationTimezone})`,
                    value: formatDateTime(flight.arrivalAt, flight.destinationTimezone),
                  },
                  { label: 'Flying time', value: formatDuration(flight.durationMinutes) },
                ]}
              />
            </CardBody>
          </Card>

          <Table>
            <THead>
              <tr>
                <TH>Cabin</TH>
                <TH>Fare</TH>
                <TH>Seats</TH>
                <TH>Booked</TH>
                <TH>On hold</TH>
              </tr>
            </THead>
            <TBody>
              {flight.cabins.map((c) => (
                <TR key={c.id}>
                  <TD className="font-semibold">{c.cabin}</TD>
                  <TD>{formatFare(c.price, flight.currency)}</TD>
                  <TD>{c.capacity}</TD>
                  <TD>{c.booked}</TD>
                  <TD>{c.held}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      )}
    </>
  );
}
