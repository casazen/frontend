import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NightAvailability } from '../night-availability';
import { useStayAvailability } from '@/queries/use-bookings';
import { useCalendarChanges } from '@/queries/use-calendar-changes';

vi.mock('@/queries/use-bookings', () => ({ useStayAvailability: vi.fn() }));
vi.mock('@/queries/use-calendar-changes', () => ({ useCalendarChanges: vi.fn() }));
vi.mock('@/hooks/use-feature-flags', () => ({useFeatureFlags: () => ({flags:{octorateConnector:true}})}));

const date='2027-08-14';
function draw(checked:boolean) {
  vi.mocked(useStayAvailability).mockReturnValue({isError:false, isFetching:false, refetch:vi.fn(), data:{
    state:checked?'occupied':'ok', channelManagerChecked:checked, conflicts:checked?[
      {id:'one',type:'block',title:'Uso personale'}, {id:'two',type:'channelManager',title:'Octorate'},
    ]:[],
  }} as unknown as ReturnType<typeof useStayAvailability>);
  vi.mocked(useCalendarChanges).mockReturnValue({data:[
    {id:'a',kind:'DayRules',requestedAt:'2027-08-13T08:00:00Z',from:date,to:date,properties:[{propertyId:'house',state:'Failed'}]},
    {id:'b',kind:'Bulk',requestedAt:'2027-08-13T08:00:00Z',from:date,to:date,properties:[{propertyId:'other',state:'Failed'}]},
  ],checkAgain:vi.fn()} as unknown as ReturnType<typeof useCalendarChanges>);
  render(<MemoryRouter><NightAvailability propertyId="house" date={date} mirrored /></MemoryRouter>);
  expect(screen.queryByTestId('night-result')).not.toBeInTheDocument();
  fireEvent.click(screen.getByTestId('night-availability-open'));
}
afterEach(cleanup);
describe('Night availability',()=>{
  it('keeps two independent conflicts separate from a failed send for this property',()=>{
    draw(true);
    expect(useStayAvailability).toHaveBeenCalledWith({propertyId:'house',from:date,to:'2027-08-15'});
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getAllByRole('link')[0]).toHaveAttribute('href',expect.stringContaining('focus=one'));
    expect(screen.getByTestId('night-changes').querySelectorAll('strong')).toHaveLength(1);
    expect(screen.getByText('Octorate')).toBeInTheDocument();
  });
  it('treats a missing channel response as incomplete even when local dates are clear',()=>{
    draw(false);
    expect(screen.getByRole('status')).toHaveTextContent(/incomplet/i);
    expect(screen.queryByText(/nessun conflitto|no conflicts/i)).not.toBeInTheDocument();
  });
});
