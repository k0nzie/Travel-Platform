import type { BookingStatus, Page, PublicAuthor, UploadedImage } from '@/lib/api/types';

/**
 * Hotel types (Person 4), matching the backend responses. Money is always in minor units
 * (pricePerNightMinor, totalMinor), so show it with formatMoney from '@/lib/format'.
 * Dates such as checkIn, startDate are calendar days "YYYY-MM-DD"; a stay is [checkIn, checkOut).
 */

export type HotelSort = 'price_asc' | 'price_desc' | 'rating_asc' | 'rating_desc';

/** HTL-10: highest threshold at or below the days left before check-in wins. */
export interface CancellationTier {
  minDays: number;
  refundPercent: number;
}

/** GET /hotels/:id (HTL-02). With checkIn and checkOut it also lists the rooms free for that stay. */
export interface Hotel {
  id: string;
  name: string;
  address: string;
  cityId: string;
  cityName: string;
  countryCode: string;
  description: string | null;
  starClass: number;
  amenities: string[];
  status: 'active' | 'inactive';
  checkInTime: string | null;
  checkOutTime: string | null;
  cancellationTiers: CancellationTier[];
  averageRating: number;
  ratingsCount: number;
  photos: UploadedImage[];
  createdAt: string;
  updatedAt: string;
  checkIn?: string;
  checkOut?: string;
  nights?: number;
  availableRooms?: AvailableRoom[];
}

/** One row of GET /hotels/search (HTL-11, HTL-12). */
export interface HotelSearchResult {
  id: string;
  name: string;
  cityName: string;
  countryCode: string;
  starClass: number;
  averageRating: number;
  ratingsCount: number;
  availableRoomCount: number;
  cheapestQualifyingRoomPricePerNightMinor: number;
  checkInTime: string | null;
  checkOutTime: string | null;
}

export interface HotelSearchPage extends Page<HotelSearchResult> {
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  requestedRooms: number;
}

/** A room free for the whole stay (HTL-15). */
export interface AvailableRoom {
  id: string;
  hotelId: string;
  roomLabel: string;
  roomType: string;
  beds: number;
  maxOccupancy: number;
  pricePerNightMinor: number;
  totalStayPriceMinor: number;
}

/** HTL-16: who sleeps in one room. Children are 0-17 on the day of the stay. */
export interface RoomGuests {
  roomId: string;
  adults: number;
  childrenAges: number[];
}

export interface HotelBookingRequest {
  hotelId: string;
  checkIn: string;
  checkOut: string;
  rooms: RoomGuests[];
}

export interface BookedRoom extends RoomGuests {
  roomLabel: string;
  roomType: string;
  maxOccupancy: number;
  pricePerNightMinor: number;
  totalMinor: number;
}

/** POST /hotel-bookings/summary: the server's price, nothing held. */
export interface HotelBookingSummary {
  hotelId: string;
  hotelName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: BookedRoom[];
  guestCount: number;
  currency: string;
  totalMinor: number;
  checkInTime: string | null;
  checkOutTime: string | null;
  cancellationTiers: CancellationTier[];
}

/** A reservation (POST /hotel-bookings/hold, GET /hotel-bookings, GET /hotel-bookings/:id). */
export interface HotelBooking {
  id: string;
  reference: string;
  status: BookingStatus;
  hotelId: string;
  hotelName: string;
  checkIn: string;
  checkOut: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  cancellationTiers: CancellationTier[];
  nights: number;
  guestCount: number;
  rooms: BookedRoom[];
  totalMinor: number;
  currency: string;
  holdExpiresAt: string;
  confirmedAt: string | null;
  expiredAt: string | null;
  paymentId: string | null;
  createdAt: string;
}

/** HTL-23 */
export interface HotelReview {
  id: string;
  hotelId: string;
  bookingId: string;
  rating: number;
  review: string;
  createdAt: string;
  updatedAt: string;
}

/** GET /hotel-bookings/:id/review */
export interface BookingReviewState {
  bookingId: string;
  canReview: boolean;
  review: HotelReview | null;
}

/** GET /hotels/:id/reviews (HTL-24), newest first. */
export interface PublicReview {
  id: string;
  rating: number;
  review: string;
  createdAt: string;
  updatedAt: string;
  author: PublicAuthor;
}

export interface HotelReviewsPage extends Page<PublicReview> {
  hotelId: string;
  hotelName: string;
  averageRating: number;
  ratingsCount: number;
}

// ---------- hotel moderator ----------

export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface BlockedRange extends DateRange {
  reason: string | null;
}

/** GET /hotels/:id/rooms and /hotels/:id/rooms/:roomId/details (HTL-03…06). */
export interface ManagedRoom {
  id: string;
  hotelId: string;
  roomLabel: string;
  roomType: string;
  beds: number;
  maxOccupancy: number;
  pricePerNightMinor: number;
  status: 'active' | 'inactive';
  availabilityRanges: DateRange[];
  blockedRanges: BlockedRange[];
  createdAt: string;
  updatedAt: string;
}

export type RoomDayStatus =
  | { date: string; status: 'Available' }
  | { date: string; status: 'Booked'; bookingReference: string | null }
  | { date: string; status: 'Blocked'; reason: string };

export interface RoomStatusRow {
  roomId: string;
  roomLabel: string;
  roomType: string;
  roomStatus: 'active' | 'inactive';
  days: RoomDayStatus[];
}

/** GET /hotels/:id/rooms/status (HTL-08). */
export interface RoomStatusPage extends Page<RoomStatusRow> {
  hotelId: string;
  startDate: string;
  endDate: string;
}

/** GET /hotels/:id/reservations (HTL-22). */
export interface StaffReservation {
  id: string;
  reference: string;
  hotelId: string;
  hotelName: string;
  guest: { id: string; name: string | null; email: string | null };
  guestCount: number;
  checkIn: string;
  checkOut: string;
  status: BookingStatus;
  rooms: Array<RoomGuests & { roomLabel: string; roomType: string }>;
  totalMinor: number;
  currency: string;
  createdAt: string;
}
