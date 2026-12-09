import { Alert } from '@/components/ui';
import { getCurrentUser, serverApi } from '@/lib/api/server';
import type { Hotel } from '../types';

/**
 * Server helpers for the hotel dashboard. A hotel moderator manages exactly one hotel, the one in
 * their moderatorAssignment (ACC-13). The backend checks the same assignment on every call.
 */
export async function getAssignedHotelId(): Promise<string | null> {
  const assignment = (await getCurrentUser())?.moderatorAssignment;
  return assignment?.providerType === 'hotel' ? assignment.providerId : null;
}

export async function loadAssignedHotel(): Promise<Hotel | null> {
  const id = await getAssignedHotelId();
  return id ? serverApi<Hotel>(`/hotels/${id}`) : null;
}

export function NoHotelAssigned() {
  return (
    <Alert tone="signal" title="No hotel is linked to your account">
      An administrator links each hotel moderator to one hotel. Ask them to check your account.
    </Alert>
  );
}
