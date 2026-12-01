'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, useConfirm, useToast, type ButtonProps } from '@/components/ui';
import { api } from '@/lib/api/client';
import { ApiError, errorMessage } from '@/lib/api/errors';
import { pluralize } from '@/lib/format';

/**
 * FLT-06: cancel a scheduled flight, always after a confirmation (GEN-03). The backend expires
 * unpaid holds, cancels confirmed bookings with a full refund and notifies the passengers.
 * If some refunds could not start, the flight stays cancelled and repeating the action retries them.
 */
export function CancelFlightButton({
  flightId,
  flightNumber,
  retry = false,
  size = 'sm',
}: {
  flightId: string;
  flightNumber: string;
  /** The flight is already cancelled but some refunds failed: offer "Retry refunds". */
  retry?: boolean;
  size?: ButtonProps['size'];
}) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [pending, setPending] = useState(false);

  async function cancel() {
    const ok = await confirm(
      retry
        ? {
            title: `Retry refunds for ${flightNumber}?`,
            description: 'Refunds that could not start last time will be tried again.',
            confirmLabel: 'Retry refunds',
            tone: 'primary',
          }
        : {
            title: `Cancel flight ${flightNumber}?`,
            description:
              'This cannot be undone. The flight is removed from search, unpaid holds are released, confirmed bookings are cancelled with a 100% refund and every passenger is notified.',
            confirmLabel: 'Cancel flight',
            cancelLabel: 'Keep flight',
            tone: 'danger',
          },
    );
    if (!ok) return;

    setPending(true);
    try {
      const result = await api.post<{ cancelledBookings: number; expiredBookings: number }>(
        `/flights/${flightId}/cancel`,
      );
      toast.success(
        `Flight ${flightNumber} cancelled. ${pluralize(result.cancelledBookings, 'booking')} refunded in full, ${pluralize(
          result.expiredBookings,
          'unpaid hold',
        )} released.`,
      );
    } catch (error) {
      if (error instanceof ApiError && error.code === 'REFUND_HANDOFF_FAILED') {
        toast.error('The flight is cancelled, but some refunds could not start. Use "Retry refunds" to try again.');
      } else {
        toast.error(errorMessage(error));
      }
    } finally {
      setPending(false);
      router.refresh();
    }
  }

  return (
    <Button variant={retry ? 'secondary' : 'danger'} size={size} loading={pending} onClick={cancel}>
      {retry ? 'Retry refunds' : 'Cancel flight'}
    </Button>
  );
}
