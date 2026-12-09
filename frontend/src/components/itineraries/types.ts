import type { PublicAuthor, UploadedImage } from '@/lib/api/types';

// The controllers describe requests in Swagger. These read models follow the
// serializer and itinerary-response.ts, whose response schemas are absent there.
export type Visibility = 'private' | 'public';

export interface Country {
  id: string;
  code: string;
  name: string;
}

export interface City {
  id: string;
  code?: string | null;
  name: string;
  countryCode: string;
}

export interface ItinerarySummary {
  id: string;
  title: string;
  description: string | null;
  countryCodes: string[];
  startDate: string;
  endDate: string | null;
  dayCount: number;
  cities: string[];
  visibility: Visibility;
  budgetCurrency: string | null;
  clonedFrom: { itineraryId: string; ownerId: string; ownerName: string; title: string; clonedAt: string } | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CityGroup {
  cityId: string;
  cityCode: string;
  cityName: string;
  countryCode: string;
  startDate: string;
  endDate: string;
  firstDayNumber: number;
  lastDayNumber: number;
  dayIds: string[];
  dayCount: number;
}

export interface Activity {
  id: string;
  itineraryId: string;
  dayId: string;
  title: string;
  description: string | null;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  attraction: { id: string; code: string | null; name: string } | null;
  costMinor: number | null;
  costCurrency: string | null;
  images: UploadedImage[];
  createdAt?: string;
  updatedAt?: string;
}

export type BudgetCategory = 'food' | 'accommodation' | 'local_transport' | 'activities';
export type TransportMode = 'flight' | 'train' | 'bus' | 'car' | 'ferry' | 'other';

export interface BudgetEntry {
  id: string;
  itineraryId: string;
  dayId: string;
  category: BudgetCategory;
  description: string | null;
  amountMinor: number;
  currency: string;
}

type TravelCity = Pick<CityGroup, 'cityId' | 'cityCode' | 'cityName'>;

export interface TransportCost {
  id: string;
  itineraryId: string;
  from: TravelCity;
  to: TravelCity;
  mode: TransportMode;
  dayId: string | null;
  travelDate: string | null;
  description: string | null;
  amountMinor: number;
  currency: string;
}

export interface ItineraryDay extends TravelCity {
  id: string;
  dayNumber: number;
  date: string;
  countryCode: string;
  title: string | null;
  notes: string | null;
  activities: Activity[];
  budgets: BudgetEntry[];
}

export interface ItineraryDetail extends ItinerarySummary {
  ownerId: string;
  days: ItineraryDay[];
  cityGroups: CityGroup[];
  transportCosts: TransportCost[];
}

export interface PublicItinerarySummary extends ItinerarySummary {
  author: PublicAuthor;
}

export interface PublicItineraryDetail extends ItineraryDetail {
  author: PublicAuthor;
}

export interface BudgetSummary {
  itineraryId: string;
  currency: string;
  ratesAt: string | null;
  ratesStale: boolean;
  byCategoryMinor: Record<BudgetCategory, number>;
  dailyBudgetMinor: number;
  transportMinor: number;
  totalMinor: number;
  days: Array<{
    dayId: string;
    dayNumber: number;
    date: string;
    cityName: string;
    totalMinor: number;
    byCategoryMinor: Record<BudgetCategory, number>;
  }>;
  cityGroups: Array<
    Pick<CityGroup, 'cityId' | 'cityName' | 'startDate' | 'endDate' | 'dayCount'> & { subtotalMinor: number }
  >;
  transport: Array<TransportCost & { convertedMinor: number }>;
}
