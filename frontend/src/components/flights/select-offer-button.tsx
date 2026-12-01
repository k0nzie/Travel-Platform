'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui';
import { useAuth, useRequireLogin } from '@/lib/auth/auth-context';
import { bookingHref } from './format';
import type { FlightOffer, PassengerCounts } from './types';

/**
 * "Select" on a search result. Guests are sent to log in and come back to the booking page
 * (ACC-10); only travellers can book, so staff accounts see the button disabled.
 */
export function SelectOfferButton({
  offer,
  passengers,
  label = 'Select',
}: {
  offer: Pick<FlightOffer, 'outbound' | 'inbound'>;
  passengers: PassengerCounts;
  label?: string;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const requireLogin = useRequireLogin();
  const href = bookingHref(offer, passengers);
  const staff = !!user && user.role !== 'user';

  return (
    <Button
      block
      disabled={staff}
      title={staff ? 'Only traveller accounts can book flights' : undefined}
      onClick={() => requireLogin(href) && router.push(href)}
    >
      {label}
    </Button>
  );
}
