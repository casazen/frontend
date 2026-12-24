import { describe, expect, it } from 'vitest';
import type { BookingGuestSlot } from '@/types/booking-workspace.types';
import { minorAgesOf } from '../booking-guests';
import { channelExtranetUrl } from '../channel-extranet';

describe('channelExtranetUrl', () => {
  it('opens the reservation on the channel, and nothing for a booking without one', () => {
    expect(channelExtranetUrl({ source: 'Airbnb', externalCode: 'HM TEST' })).toBe('https://www.airbnb.com/hosting/reservations/details/HM%20TEST');
    expect(channelExtranetUrl({ source: 'BookingCom', externalCode: null })).toMatch(/^https:\/\/admin\.booking\.com/);
    expect(channelExtranetUrl({ source: 'Manual', externalCode: null })).toBeNull();
  });
});

describe('minorAgesOf', () => {
  it('counts the age on the day of arrival', () => {
    const slots = ['2009-10-01', '2009-10-02', '2021-05-10', null].map((dateOfBirth) => ({ dateOfBirth })) as BookingGuestSlot[];
    expect(minorAgesOf({ checkInDate: '2027-10-01T00:00:00Z' }, slots)).toEqual([17, 6]);
  });
});
