import type { Metadata } from 'next';
import { BudgetOverview } from '@/components/itineraries/budget-overview';
import { CostLedger } from '@/components/itineraries/cost-ledger';
import { getItinerary } from '@/components/itineraries/private-data';
import type { BudgetSummary } from '@/components/itineraries/types';
import { Container, PageSection } from '@/components/layout/container';
import { Alert, buttonClasses, PageHeader } from '@/components/ui';
import { ApiError } from '@/lib/api/errors';
import { getCurrentUser, serverApi } from '@/lib/api/server';
import type { Currency } from '@/lib/api/types';
import { RequireAuth } from '@/lib/auth/require-auth';

export const metadata: Metadata = { title: 'Trip budget', robots: { index: false } };

export default async function BudgetPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <RequireAuth roles={['user']}>
      <Budget id={(await params).id} />
    </RequireAuth>
  );
}

async function Budget({ id }: { id: string }) {
  const [user, itinerary, currencies] = await Promise.all([
    getCurrentUser(),
    getItinerary(id),
    serverApi<Currency[]>('/reference/currencies', { auth: false, revalidate: 86_400 }),
  ]);
  if (!user) return null;

  let summary: BudgetSummary | null = null;
  let message: string | null = null;
  try {
    summary = await serverApi<BudgetSummary>(`/itineraries/${id}/budget-summary`, {
      query: { currency: user.preferredCurrency },
    });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    message =
      error.code === 'FX_UNAVAILABLE'
        ? 'Exchange rates are unavailable. Converted totals will appear when rates are available.'
        : error.message;
  }

  return (
    <Container>
      <PageSection>
        <PageHeader
          title="Trip budget"
          description={itinerary.title}
          back={{ href: `/itineraries/${id}`, label: 'Trip overview' }}
        />
        <div className="space-y-10">
          {summary && <BudgetOverview summary={summary} />}
          {message && (
            <Alert
              tone="danger"
              title="Budget summary unavailable"
              action={
                <a href={`/itineraries/${id}/budget`} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
                  Retry
                </a>
              }
            >
              {message}
            </Alert>
          )}
          <CostLedger itinerary={itinerary} currencies={currencies} preferredCurrency={user.preferredCurrency} />
        </div>
      </PageSection>
    </Container>
  );
}
