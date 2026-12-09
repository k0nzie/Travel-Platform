import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ApiError } from '@/lib/api/errors';
import { serverApi } from '@/lib/api/server';
import type { Country, ItineraryDetail } from './types';

export const getItinerary = cache(async (id: string) => {
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  try {
    return await serverApi<ItineraryDetail>(`/itineraries/${id}`);
  } catch (error) {
    if (error instanceof ApiError && (error.isNotFound || error.isForbidden)) notFound();
    throw error;
  }
});

export function getCountries() {
  return serverApi<Country[]>('/reference/countries', { auth: false, revalidate: 86_400 });
}
