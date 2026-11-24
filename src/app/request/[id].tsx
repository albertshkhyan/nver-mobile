import { useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/screen';

/** Stand-in route. The request details are built in T-02-14. */
export default function RequestDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Screen title={`Request details (T-02-14) ${id ?? ''}`} />;
}
