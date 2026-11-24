import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { HomeContent, type HomeData } from '@/components/home-content';
import type { GiftRequestItem } from '@/lib/api/gift-requests';
import { firstName, formatOccasionDate, occasionAndRecipient } from '@/lib/gift-request-format';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));

const item = (id: string, partial: Partial<GiftRequestItem> = {}): GiftRequestItem => ({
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

const data = (running: GiftRequestItem[], reviews: HomeData['reviews'] = []): HomeData => ({
  name: 'Anna',
  running,
  reviews,
});

describe('T-01-10 formatting', () => {
  it('greets the first word of the name', () => {
    expect(firstName('Anna Petrosyan')).toBe('Anna');
    expect(firstName('  Anna  ')).toBe('Anna');
    expect(firstName('Lilit')).toBe('Lilit');
  });

  it('writes the date as "14 February 2027", without a time-zone shift', () => {
    expect(formatOccasionDate('2027-02-14')).toBe('14 February 2027');
    expect(formatOccasionDate('2027-01-03')).toBe('3 January 2027');
  });

  it('writes "occasion · who the gift is for", with the typed text for "other"', () => {
    expect(occasionAndRecipient(item('1'))).toBe('Birthday · Partner');
    expect(
      occasionAndRecipient(
        item('1', { occasion: 'other', occasionOther: 'Promotion', recipientRelation: 'other', recipientRelationOther: 'Mentor' }),
      ),
    ).toBe('Promotion · Mentor');
  });
});

describe('T-01-10 home content', () => {
  it('more than three running → three rows and "See all", which opens My Gift Requests', async () => {
    await render(<HomeContent data={data(['1', '2', '3', '4', '5'].map((id) => item(id)))} />);
    expect(screen.getByText('Hello, Anna')).toBeTruthy();
    expect(screen.getAllByText('Birthday · Partner')).toHaveLength(3);
    await fireEvent.press(screen.getByText('See all'));
    expect(router.navigate).toHaveBeenCalledWith('/gift-requests');
  });

  it('one to three running → that many rows, no "See all"', async () => {
    await render(<HomeContent data={data([item('1'), item('2')])} />);
    expect(screen.getAllByText('Birthday · Partner')).toHaveLength(2);
    expect(screen.queryByText('See all')).toBeNull();
  });

  it('no running → the empty box, no "See all"', async () => {
    await render(<HomeContent data={data([])} />);
    expect(screen.getByText('You have no gift requests in progress.')).toBeTruthy();
    expect(screen.queryByText('See all')).toBeNull();
  });

  it('no review → part 4 is not shown; with reviews → its heading and first names', async () => {
    await render(<HomeContent data={data([])} />);
    expect(screen.queryByText('What our customers say')).toBeNull();
    await render(<HomeContent data={data([], [{ stars: 4, text: null, firstName: 'Gor' }])} />);
    expect(screen.getByText('What our customers say')).toBeTruthy();
    expect(screen.getByText('Gor')).toBeTruthy();
  });

  it('a tap on a row opens its request details; "New gift request" opens the form', async () => {
    await render(<HomeContent data={data([item('abc')])} />);
    await fireEvent.press(screen.getByText('Birthday · Partner'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/request/[id]', params: { id: 'abc' } });
    await fireEvent.press(screen.getByText('New gift request'));
    expect(router.push).toHaveBeenCalledWith('/new-request');
  });
});
