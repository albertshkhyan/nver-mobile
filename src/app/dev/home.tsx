import { useLocalSearchParams } from 'expo-router';

import { HomeContent, type HomeData } from '@/components/home-content';
import { ThemedView } from '@/components/themed-view';
import type { GiftRequestItem } from '@/lib/api/gift-requests';

/**
 * Development-only preview of the home screen with the sample data of the Figma frames
 * (73:106 full scroll, 82:176 no gift requests, 82:384 without reviews), including part 4,
 * whose endpoint does not exist yet (T-06-04). Open nver:///dev/home?variant=empty|noreviews.
 */
const row = (id: string, partial: Partial<GiftRequestItem>): GiftRequestItem => ({
  id,
  status: 'registered',
  group: 'pending',
  occasion: 'birthday',
  occasionOther: null,
  recipientRelation: 'partner',
  recipientRelationOther: null,
  occasionDate: '2027-02-14',
  hasUnreadMessage: false,
  createdAt: '2026-11-24T10:00:00Z',
  ...partial,
});

const RUNNING = [
  row('1', { occasion: 'anniversary', occasionDate: '2027-02-14' }),
  row('2', {
    occasion: 'birthday',
    recipientRelation: 'parent',
    occasionDate: '2027-01-03',
    status: 'preparing',
    hasUnreadMessage: true,
  }),
  row('3', {
    occasion: 'graduation',
    recipientRelation: 'child',
    occasionDate: '2026-12-20',
    status: 'ready_for_pickup',
  }),
  row('4', { status: 'in_progress' }),
];

const REVIEWS = [
  {
    stars: 5,
    text: 'The concierge found exactly what my mother loves. Beautifully wrapped and ready on time.',
    firstName: 'Lilit',
  },
  { stars: 4, text: 'Thoughtful options and quick answers in the chat.', firstName: 'Aram' },
  { stars: 5, text: 'A perfect anniversary gift. Thank you!', firstName: 'Narek' },
  { stars: 5, text: 'Elegant and personal.', firstName: 'Ani' },
  { stars: 4, text: null, firstName: 'Gor' },
];

export default function HomePreview() {
  const { variant } = useLocalSearchParams<{ variant?: string }>();
  const data: HomeData = {
    name: 'Anna',
    running: variant === 'empty' ? [] : RUNNING,
    reviews: variant === 'noreviews' ? [] : REVIEWS,
  };
  return (
    <ThemedView style={{ flex: 1 }}>
      <HomeContent data={data} />
    </ThemedView>
  );
}
