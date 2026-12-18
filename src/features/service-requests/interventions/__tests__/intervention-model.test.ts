import { beforeEach, describe, expect, it } from 'vitest';
import type { ListState } from '@/components/shared/list-view/list-state';
import i18n from '@/i18n/config';
import {
  currentInterventionsSearch,
  hostActionKind,
  INTERVENTION_CHIPS,
  interventionListParams,
  mayDo,
  noteBlocks,
  paymentModeKey,
  placeLabel,
  priceBasisKey,
  readBookingId,
  stayLabel,
  stepCaptions,
} from '../intervention-model';

const state = (overrides: Partial<ListState> = {}): ListState => ({ q: '', chip: 'all', filters: {}, sort: null, columns: null, layout: 'list', page: 1, ...overrides });

describe('the list of the interventions asks the server (SR-08)', () => {
  it('interventionListParams_ChipAndFilters_AreWhatTheServerIsAsked', () => {
    const params = interventionListParams(
      state({ chip: 'topay', q: 'idraulico', page: 3, filters: { property: 'p1', supplier: 's1', type: 'plumbing', date: '2026-10-01..2026-10-31' } }),
    );

    expect(params).toEqual({
      view: 'topay',
      q: 'idraulico',
      propertyId: 'p1',
      supplierOrgId: 's1',
      category: 'plumbing',
      from: '2026-10-01',
      to: '2026-10-31',
      sort: 'scheduled:desc',
      page: 3,
      pageSize: 20,
    });
  });

  it('interventionListParams_EveryChip_IsAViewOfTheApi', () => {
    for (const chip of INTERVENTION_CHIPS) expect(interventionListParams(state({ chip })).view).toBe(chip);
    expect(interventionListParams(state({ chip: 'nope' })).view).toBe('all');
  });

  it('currentInterventionsSearch_OldLinks_BecomeTheAddressOfTheList', () => {
    const next = currentInterventionsSearch(new URLSearchParams('status=Completato&propertyId=p1'));

    expect(next?.get('chip')).toBe('topay');
    expect(next?.get('f_property')).toBe('p1');
    expect(currentInterventionsSearch(new URLSearchParams('chip=topay&bookingId=b1'))).toBeNull();
  });

  it('readBookingId_OnlyAnIdTheApiCanRead_NarrowsTheList', () => {
    const id = '3f2a9c1e-7b1d-4c3a-9e2f-0a1b2c3d4e5f';

    expect(readBookingId(new URLSearchParams(`bookingId=${id}`))).toBe(id);
    expect(readBookingId(new URLSearchParams('bookingId=not-an-id'))).toBeUndefined();
  });
});

describe('what the host may do (SR-08, decision SR-D30)', () => {
  const collaborator = { canManage: false, canRequest: true };
  const manager = { canManage: true, canRequest: true };
  const reader = { canManage: false, canRequest: false };

  it('mayDo_CollaboratorWithoutPropertyWrite_CannotRemindAnswerPayOrCancel', () => {
    for (const action of ['remind', 'acceptProposal', 'rejectProposal', 'confirmFinalAmount', 'pay', 'cancel']) {
      expect(mayDo(action, collaborator), action).toBe(false);
      expect(mayDo(action, manager), action).toBe(true);
    }
  });

  it('mayDo_ServiceRequestWrite_IsWhatMarksPaidAndRequestsAgain', () => {
    expect(mayDo('markPaid', collaborator)).toBe(true);
    expect(mayDo('requestAgain', collaborator)).toBe(true);
    expect(mayDo('markPaid', reader)).toBe(false);
  });

  it('hostActionKind_WordTheVersionDoesNotKnow_IsNothingToDo', () => {
    expect(hostActionKind({ hostAction: { kind: 'respondToQuote' } })).toBe('none');
    expect(hostActionKind({ hostAction: { kind: 'pay' } })).toBe('pay');
    expect(hostActionKind({})).toBe('none');
  });
});

describe('the notes of a request are read as a list of things to do', () => {
  it('noteBlocks_LinesWithABullet_AreOneListInTheOrderTheyWereWritten', () => {
    expect(noteBlocks('- cambio biancheria\n- pulizia generale\n• pulizia bagno\n* pulizia vetri')).toEqual([
      { kind: 'list', items: ['cambio biancheria', 'pulizia generale', 'pulizia bagno', 'pulizia vetri'] },
    ]);
  });

  it('noteBlocks_FreeText_IsKeptAsWrittenLineByLine', () => {
    expect(noteBlocks('Citofono guasto.\nChiamare al 333 prima di salire.')).toEqual([{ kind: 'text', text: 'Citofono guasto.\nChiamare al 333 prima di salire.' }]);
  });

  it('noteBlocks_TextThenBulletsThenText_KeepsEachPartInItsPlace', () => {
    expect(noteBlocks('Cosa fare:\n- aria alle stanze\n- cambio lenzuola\n\nChiavi nella cassetta')).toEqual([
      { kind: 'text', text: 'Cosa fare:' },
      { kind: 'list', items: ['aria alle stanze', 'cambio lenzuola'] },
      { kind: 'text', text: 'Chiavi nella cassetta' },
    ]);
  });

  it('noteBlocks_ADashWithoutASpace_IsPartOfTheText_NotABullet', () => {
    expect(noteBlocks('-5 gradi in cantina')).toEqual([{ kind: 'text', text: '-5 gradi in cantina' }]);
  });

  it('noteBlocks_NothingOrOnlyBlankLines_IsNoBlock', () => {
    expect(noteBlocks(undefined)).toEqual([]);
    expect(noteBlocks(null)).toEqual([]);
    expect(noteBlocks('  \r\n \n')).toEqual([]);
  });
});

describe('what the cards of the page say', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it('stepCaptions_EachStepTheRequestWentThrough_HasItsDateAndHourInRome', () => {
    const captions = stepCaptions(
      {
        history: [
          { status: 'Richiesto', at: '2026-11-28T21:17:00Z', actor: 'Host' },
          { status: 'PresoInCarico', at: '2026-11-29T08:05:00Z', actor: 'Supplier' },
        ],
      },
      'it',
    );

    expect(captions).toEqual({ Richiesto: '28 nov, 22:17', PresoInCarico: '29 nov, 09:05' });
  });

  it('stepCaptions_NoHistoryOrADateThatCannotBeRead_GivesNothingToShow', () => {
    expect(stepCaptions({}, 'it')).toEqual({});
    expect(stepCaptions({ history: [{ status: 'Richiesto', at: 'not-a-date', actor: 'Host' }] }, 'it')).toEqual({});
  });

  it('placeLabel_NameAndCity_OrAWordForAPropertyWithoutName', () => {
    const t = i18n.t.bind(i18n);

    expect(placeLabel({ propertyId: 'p-1', propertyName: ' Casa Mare ', propertyCity: 'Rimini' }, t)).toBe('Casa Mare · Rimini');
    expect(placeLabel({ propertyId: 'p-1', propertyName: null, propertyCity: null }, t)).toBe("Vedi l'immobile");
  });

  it('placeLabel_WithoutAProperty_SaysSoWithWhereTheHostWrote', () => {
    const t = i18n.t.bind(i18n);

    expect(placeLabel({ propertyId: null, propertyName: null, location: 'Darsena, pontile B' }, t)).toBe('Senza immobile · Darsena, pontile B');
    expect(placeLabel({ propertyId: null }, t)).toBe('Senza immobile');
  });

  it('stayLabel_TheGuestAndTheDatesOfTheStay', () => {
    const t = i18n.t.bind(i18n);

    expect(stayLabel({ bookingId: 'b-1', guestName: ' Luca La Malfa ', checkIn: '2026-11-29', checkOut: '2026-12-01' }, 'it', t)).toBe('Luca La Malfa · dal 29 nov al 1 dic');
  });

  it('paymentModeKey_OnlyOnceTheSupplierHasTakenTheJob', () => {
    expect(paymentModeKey({ status: 'Richiesto', paymentMode: 'Online' })).toBeUndefined();
    expect(paymentModeKey({ status: 'Completato', paymentMode: 'Online' })).toBe('longRentRequests.detail.paymentMode.Online');
    expect(paymentModeKey({ status: 'Pagato', paymentMode: 'Manual' })).toBe('longRentRequests.detail.paymentMode.Manual');
    expect(paymentModeKey({ status: 'Pagato', paymentMode: 'Other' })).toBeUndefined();
    expect(paymentModeKey({ status: 'Pagato', paymentMode: 'toString' })).toBeUndefined();
    expect(paymentModeKey({ status: 'Pagato' })).toBeUndefined();
  });

  it('priceBasisKey_OnlyABasisTheVersionKnows', () => {
    expect(priceBasisKey({ price: { amountCents: 100, basis: 'quoted' } })).toBe('longRentRequests.detail.priceBasis.quoted');
    expect(priceBasisKey({ price: { amountCents: 100, basis: 'toString' } })).toBeNull();
    expect(priceBasisKey({})).toBeNull();
  });
});
