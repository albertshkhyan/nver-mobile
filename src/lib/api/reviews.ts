import { get } from './client';

/** One approved review of another customer for the home screen — the Result of T-06-04. */
export type HomeReviewItem = {
  /** 1 to 5 */
  stars: number;
  text: string | null;
  /** The first word of the author's name, never more. */
  firstName: string;
};

/**
 * GET /api/v1/reviews/home — up to five, the most recently approved first; [] when there is none
 * (the home screen then leaves part 4 out).
 */
export async function listHomeReviews(): Promise<HomeReviewItem[]> {
  const result = await get<{ items: HomeReviewItem[] }>('/api/v1/reviews/home');
  return result.items;
}
