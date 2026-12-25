import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import type { TodoActivity } from '@/api/internal-activities.api';
import type { PermissionPredicate } from '@/config/route-manifest';
import { activityRows, withoutRepeats } from '@/features/dashboard/lib/activity-rows';
import { familyOf } from '@/features/dashboard/lib/card-model';
import type { HomeRow } from '@/features/dashboard/lib/home-model';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import i18n from '@/i18n/config';
import { TodoActivityCard, todoActionLink } from '../activity-card';
import { taskGroupIndex } from '../lib/task-categories';

const REQUEST_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PAGE = `/app/short-rent/interventions/${REQUEST_ID}`;
const REASON = '70,00 € a Marco (TEST) per la pulizia del 24 dicembre. Controllo superato: 5 foto su 5, lista completa, finita in orario.';
const ready: TodoActivity = {
  id: 'todo-1', activityType: 'SupplierPaymentReady', action: 'PaySupplier', entityType: 'ServiceRequest', entityId: REQUEST_ID, propertyId: 'home-1', dueAt: null, urgency: 'Medium', reason: REASON,
  createdAt: '2026-12-24T12:00:00Z',
};
const holding = (...granted: string[]): PermissionPredicate => (_area, permission) => granted.includes(permission);

function rowsOf(activity: TodoActivity = ready): HomeRow[] {
  return activityRows([activity], [], {
    t: i18n.t, exists: (key) => i18n.exists(key), locale: 'it', hasPermission: () => true, pathOf: (path) => path, propertyId: '', propertyNames: new Map([['home-1', 'Casa Trastevere (TEST)']]),
  });
}

beforeEach(() => i18n.changeLanguage('it'));

describe('a payment a flow has prepared', () => {
  it('says how much, for what and how the check went, and leads to where the person pays', () => {
    expect(rowsOf()).toMatchObject([{ title: 'Pronto da pagare', reason: REASON, to: PAGE, action: { label: 'Apri il pagamento', to: PAGE } }]);
  });

  it('names the job when the home is not known', () => {
    expect(rowsOf({ ...ready, propertyId: null })).toMatchObject([{ sub: 'Intervento' }]);
  });

  it('is with the payments', () => {
    expect(taskGroupIndex('SupplierPaymentReady')).toBe(taskGroupIndex('PayServiceRequest'));
    expect(familyOf({ row: rowsOf()[0] } as WorkItem)).toBe('money');
  });

  it('is only looked at by who cannot pay', () => {
    expect(todoActionLink(ready, holding('property.read', 'servicerequest.write'))).toMatchObject({ to: PAGE, labelKey: 'activity.todo.cta.PaySupplier' });
    expect(todoActionLink(ready, holding('property.read'))).toMatchObject({ to: PAGE, labelKey: 'dashboard.todo.open' });
    expect(todoActionLink(ready, holding())).toBeNull();
  });

  it('has the same button in the list of the things to do', () => {
    render(<ul><TodoActivityCard activity={ready} propertyNames={new Map([['home-1', 'Casa Trastevere (TEST)']])} hasPermission={() => true} /></ul>, { wrapper: MemoryRouter });

    expect(screen.getByText('Intervento · Casa Trastevere (TEST)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Apri il pagamento' })).toHaveAttribute('href', PAGE);
  });

  it('is one line with the same payment of the summary of the day, and hides no other', () => {
    const pay = (serviceRequestId: string) => ({ id: `pay-${serviceRequestId}`, taskType: 'PayServiceRequest', title: '', to: '', source: { todo: { serviceRequestId } } }) as HomeRow;
    expect(withoutRepeats([pay(REQUEST_ID), pay('another')], rowsOf()).map(({ id }) => id)).toEqual(['pay-another', 'activity-todo-1']);
    expect(withoutRepeats([pay(REQUEST_ID)], [])).toHaveLength(1);
  });
});
