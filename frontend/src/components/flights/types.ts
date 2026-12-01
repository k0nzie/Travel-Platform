import type { BookingStatus, UploadedImage } from '@/lib/api/types';

/**
 * Shapes returned by the flights API (Person 2). Field names match the backend responses
 * documented in Swagger under "Flights" and "Airlines".
 *
 * Note: flight prices (cabin `price`, `extraBagPrice`, search `price` / `totalPrice`) are in
 * MAJOR units (e.g. 200 = $200.00), unlike bookings and payments. Show them with formatFare().
 */

export const CABIN_TYPES = ['Economy', 'Premium Economy', 'Business', 'First'] as const;
export type CabinType = (typeof CABIN_TYPES)[number];

export const FLIGHT_STATUSES = ['Scheduled', 'Departed', 'Cancelled'] as const;
export type FlightStatus = (typeof FLIGHT_STATUSES)[number];

export type FlightSort = 'price' | 'duration' | 'departure';

export interface BaggageAllowance {
  freeBags: number;
  maxWeightKg: number | null;
}

export interface FlightCabin {
  id: string;
  cabin: CabinType;
  capacity: number;
  price: number;
  held: number;
  booked: number;
  freeBags?: number;
  maxWeightKg?: number;
  /** Seats left (capacity - held - booked); 0 once the flight is not Scheduled. */
  available: number;
  baggageAllowance: BaggageAllowance;
}

export interface CabinBaggage {
  cabin: CabinType;
  freeBags: number;
  maxWeightKg: number;
}

export interface BaggagePolicy {
  extraBagPrice: number;
  maxExtraBagsPerPassenger: number;
  cabins: CabinBaggage[];
}

export interface CancellationTier {
  minDays: number;
  refundPercent: number;
}

export interface AirlineSummary {
  id: string;
  name: string;
  code: string;
  countryCode: string;
  status: 'active' | 'inactive';
}

export interface Airline extends AirlineSummary {
  description?: string;
  baggagePolicy?: BaggagePolicy | null;
  cancellationTiers: CancellationTier[];
  logo?: UploadedImage | null;
}

/** GET /flights/:id, each search leg and each moderator list item. */
export interface Flight {
  id: string;
  airlineId: string;
  airline?: AirlineSummary;
  flightNumber: string;
  origin: string;
  destination: string;
  status: FlightStatus;
  /** UTC instants; show them in the airport's own time zone (GEN-06). */
  departureAt: string;
  arrivalAt: string;
  /** Airport wall time with offset, e.g. 2030-11-05T10:00:00.000+02:00. */
  departureLocal: string;
  arrivalLocal: string;
  originTimezone: string;
  destinationTimezone: string;
  durationMinutes: number;
  currency: string;
  baggagePolicy: BaggagePolicy | null;
  cancellationTiers: CancellationTier[];
  cabins: FlightCabin[];
}

/** One search result: a one-way flight or a round-trip pair, priced in its cheapest matching cabins. */
export interface FlightOffer {
  outbound: Flight;
  inbound?: Flight;
  /** Fare per seated passenger for the whole itinerary. */
  price: number;
  /** Seated passengers plus lap infants (10% fare), without optional baggage. */
  totalPrice: number;
  durationMinutes: number;
}

export interface Airport {
  id: string;
  iataCode: string;
  name: string;
  cityName: string;
  countryCode: string;
  timezone: string;
}

export interface Country {
  id: string;
  code: string;
  name: string;
}

/**
 * FLT-29: URL filters for a flight's bookings, read by the server page and the client filter form.
 * Kept here, not in the 'use client' form, so Server Components receive the real array.
 */
export const BOOKING_FILTER_KEYS = ['status', 'cabin', 'reference', 'from', 'to'] as const;

/** FLT-29: one row of a flight's booking list. */
export interface FlightBookingRow {
  id: string;
  reference: string;
  passengerNames: string[];
  cabin: CabinType;
  seats: number;
  status: Extract<BookingStatus, 'confirmed' | 'completed' | 'cancelled'>;
  createdAt?: string;
}

/** Passenger counts carried from the search into details and booking. */
export interface PassengerCounts {
  adults: number;
  children: number;
  infants: number;
}
