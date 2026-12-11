/** Person 6B — shapes returned by the admin endpoints. */

export type ProviderType = 'airline' | 'hotel';

/** GET /admin/providers/:type */
export interface ProviderRow {
  id: string;
  type: ProviderType;
  name: string;
  /** Airline code (e.g. "MS"); null for hotels. */
  code: string | null;
  /** Airline: country code. Hotel: "City, CC". */
  location: string;
  status: 'active' | 'inactive';
  createdAt: string;
  /** ACC-13: everyone assigned to this provider (a provider may have several moderators). */
  moderators: Array<{ id: string; name: string; email: string; status: 'active' | 'suspended' | 'deactivated' }>;
}

export type ReportContentType = 'post' | 'comment' | 'review' | 'itinerary';
export type ReportStatus = 'pending' | 'dismissed' | 'resolved';

interface PersonRef {
  id: string;
  name: string;
  email: string;
}

/** The reported item as the backend returns it (null if it was deleted). */
export type ReportedContent = {
  id: string;
  hidden?: boolean;
  /** post, itinerary */
  title?: string;
  /** post, comment */
  content?: string;
  /** review */
  rating?: number;
  review?: string;
  hotelId?: string;
  /** itinerary */
  visibility?: string;
} | null;

/** GET /admin/reports */
export interface ReportRow {
  id: string;
  reporterId: PersonRef | null;
  contentType: ReportContentType;
  contentId: string;
  reason: string;
  status: ReportStatus;
  reviewedBy?: PersonRef | null;
  reviewedAt?: string;
  resolutionNote?: string;
  createdAt: string;
  content: ReportedContent;
}

/** GET /admin/bookings — flight and hotel bookings in one list (ACC-17). */
interface AdminBookingBase {
  id: string;
  reference: string;
  userId: { id: string; name: string; email: string } | null;
  status: import('@/lib/api/types').BookingStatus;
  totalMinor: number;
  currency: string;
  createdAt: string;
}
export interface AdminFlightBooking extends AdminBookingBase {
  bookingType: 'flight';
  legs: Array<{
    flightNumber: string;
    airlineName: string;
    origin: { iataCode: string; cityName: string };
    destination: { iataCode: string; cityName: string };
    departureAt: string;
  }>;
}
export interface AdminHotelBooking extends AdminBookingBase {
  bookingType: 'hotel';
  hotelName: string;
  checkIn: string;
  checkOut: string;
  rooms: unknown[];
}
export type AdminBooking = AdminFlightBooking | AdminHotelBooking;
