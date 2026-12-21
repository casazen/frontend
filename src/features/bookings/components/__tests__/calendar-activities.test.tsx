import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CalendarActivityLayer, TimelineActivityRow } from '../calendar-activities';
import { useCalendarActivities, type CalendarActivity } from '../../use-calendar-activities';

vi.mock('../../use-calendar-activities', () => ({useCalendarActivities: vi.fn()}));
const date = '2027-06-12';
const cleaning: CalendarActivity = {
  id: 'clean', kind: 'cleaning', propertyId: 'a', propertyName: 'Casa Luna', date,
  startTime: '11:30', endTime: '13:30', title: 'Pulizia dopo la partenza',
  status: 'In corso', supplierName: 'Studio Pulito', href: '/interventi/clean',
};
function draw(activities: CalendarActivity[], isError = false) {
  const refetch = vi.fn();
  vi.mocked(useCalendarActivities).mockReturnValue({activities, isError, isLoading: false, refetch});
  render(
    <MemoryRouter>
      <CalendarActivityLayer enabled query={{from:date, to:date}} properties={[{id:'a'}]}>
        <TimelineActivityRow propertyId="a" days={[date]} />
      </CalendarActivityLayer>
    </MemoryRouter>,
  );
  return refetch;
}
afterEach(cleanup);
describe('Calendar activities', () => {
  it('groups kinds without hiding a duplicate and sorts untimed work last', () => {
    draw([{...cleaning, id:'guest', kind:'guest', title:'Tour', startTime:null},
      {...cleaning, id:'second'}, {...cleaning, id:'fix', kind:'maintenance', title:'Luce', startTime:'09:30'}, cleaning]);
    const marker = screen.getByTestId('calendar-activity-marker');
    expect(marker.querySelectorAll('svg')).toHaveLength(3);
    expect(marker).toHaveTextContent('+1');
    fireEvent.click(marker);
    const rows = within(screen.getByTestId('calendar-agenda')).getAllByRole('listitem');
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveTextContent('Luce');
    expect(rows[3]).toHaveTextContent('Tour');
  });
  it('opens one record from the grid, and preserves the detail link', () => {
    draw([cleaning, cleaning, {...cleaning,id:'excluded',propertyId:'b'}, {...cleaning,id:'late',date:'2027-06-14'}]);
    fireEvent.click(screen.getByTestId('calendar-activity-marker'));
    const detail = screen.getByRole('dialog');
    expect(detail).toHaveTextContent('Studio Pulito');
    expect(detail).toHaveTextContent('11:30 – 13:30');
    expect(within(detail).getByRole('link')).toHaveAttribute('href',cleaning.href);
    fireEvent.keyDown(detail, {key:'Escape'});
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('leaves empty dates clear and offers retry when the read fails', () => {
    const retry = draw([],true);
    expect(screen.queryByTestId('calendar-agenda')).not.toBeInTheDocument();
    expect(screen.queryByTestId('calendar-activity-marker')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button'));
    expect(retry).toHaveBeenCalledOnce();
  });
});
