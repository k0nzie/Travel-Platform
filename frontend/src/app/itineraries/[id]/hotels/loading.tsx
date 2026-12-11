import { Container, PageSection } from '@/components/layout/container';
import { LoadingState } from '@/components/ui';

export default function LoadingItineraryHotels() {
  return (
    <Container>
      <PageSection>
        <LoadingState label="Loading itinerary hotels…" />
      </PageSection>
    </Container>
  );
}
