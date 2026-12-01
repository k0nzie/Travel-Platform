import { Alert } from '@/components/ui';
import { getCurrentUser, serverApi } from '@/lib/api/server';
import type { Airline } from '../types';

/**
 * Server helpers for the airline dashboard. An airline moderator manages exactly one airline,
 * the one in their moderatorAssignment (ACC-13). The backend checks the same assignment on every call.
 */
export async function getAssignedAirlineId(): Promise<string | null> {
  const assignment = (await getCurrentUser())?.moderatorAssignment;
  return assignment?.providerType === 'airline' ? assignment.providerId : null;
}

export async function loadAssignedAirline(): Promise<Airline | null> {
  const id = await getAssignedAirlineId();
  return id ? serverApi<Airline>(`/airlines/${id}`) : null;
}

export function NoAirlineAssigned() {
  return (
    <Alert tone="signal" title="No airline is linked to your account">
      An administrator links each airline moderator to one airline. Ask them to check your account.
    </Alert>
  );
}
