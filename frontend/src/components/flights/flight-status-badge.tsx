import { Badge, type Tone } from '@/components/ui';
import type { FlightStatus } from './types';

const tones: Record<FlightStatus, Tone> = {
  Scheduled: 'success',
  Departed: 'neutral',
  Cancelled: 'danger',
};

/** FLT-30: the three flight states, coloured the same on every page. */
export function FlightStatusBadge({ status }: { status: FlightStatus }) {
  return <Badge tone={tones[status] ?? 'neutral'}>{status}</Badge>;
}
