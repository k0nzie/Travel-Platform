import { notFound } from 'next/navigation';
import { ApiError } from '@/lib/api/errors';
import { serverApi } from '@/lib/api/server';
import type { Flight } from '../types';
import { getAssignedAirlineId } from './assigned-airline';

/**
 * One of the moderator's own flights for the dashboard pages, or a 404 for anything else.
 * Another airline's flight is reported as not found rather than revealed.
 */
export async function loadOwnFlight(id: string): Promise<Flight> {
  const airlineId = await getAssignedAirlineId();
  let flight: Flight;
  try {
    flight = await serverApi<Flight>(`/flights/${id}`);
  } catch (error) {
    if (error instanceof ApiError && (error.isNotFound || error.status === 400)) notFound();
    throw error;
  }
  if (!airlineId || flight.airlineId !== airlineId) notFound();
  return flight;
}
