import {
  BLOCKS_TRANSFER_BY_DEFAULT,
  type DueDiligenceFacts,
  dueDiligenceFindings,
  dueDiligenceVerdict,
  EncumbranceKind,
  fiscalYearLabel,
  fiscalYearOf,
  landTaxStatus,
  type MutationFacts,
  MutationStatus,
  mutationState,
} from './land-record-status';

describe('mutationState', () => {
  const afterTransfer: MutationFacts = {
    ownershipSource: 'TRANSFER',
    ownerPartyId: 'buyer',
    ownerSince: '2021-06-30',
    mutations: [],
  };
  const mutation = (partyId: string, status: MutationStatus, appliedOn = '2021-08-02') => ({
    partyId,
    status,
    appliedOn,
  });

  it('treats a first registration as matching the khatian', () => {
    expect(mutationState({ ...afterTransfer, ownershipSource: 'REGISTRATION' })).toBe('UP_TO_DATE');
  });

  it('expects a buyer to apply for mutation', () => {
    expect(mutationState(afterTransfer)).toBe('NOT_APPLIED');
  });

  it('follows the buyer’s own case: approved, then open, then rejected', () => {
    const facts = (...statuses: MutationStatus[]) => ({
      ...afterTransfer,
      mutations: statuses.map((status) => mutation('buyer', status)),
    });
    expect(mutationState(facts(MutationStatus.Applied))).toBe('PENDING');
    expect(mutationState(facts(MutationStatus.Rejected))).toBe('REJECTED');
    expect(mutationState(facts(MutationStatus.Rejected, MutationStatus.Applied))).toBe('PENDING');
    expect(mutationState(facts(MutationStatus.Rejected, MutationStatus.Approved))).toBe('UP_TO_DATE');
  });

  it('ignores the seller’s cases and the buyer’s cases from an earlier period of ownership', () => {
    expect(
      mutationState({
        ...afterTransfer,
        mutations: [
          mutation('seller', MutationStatus.Approved),
          mutation('buyer', MutationStatus.Approved, '2015-01-10'),
        ],
      }),
    ).toBe('NOT_APPLIED');
  });

  it('counts a case filed on the day the title began', () => {
    expect(
      mutationState({
        ...afterTransfer,
        mutations: [mutation('buyer', MutationStatus.Applied, '2021-06-30')],
      }),
    ).toBe('PENDING');
  });
});

describe('fiscal years', () => {
  it('start on 1 July', () => {
    expect(fiscalYearOf('2026-06-30')).toBe(2025);
    expect(fiscalYearOf('2026-07-01')).toBe(2026);
    expect(fiscalYearOf('2026-12-06')).toBe(2026);
    expect(fiscalYearOf('2027-01-01')).toBe(2026);
  });

  it('are labelled the Bangladeshi way', () => {
    expect(fiscalYearLabel(2025)).toBe('2025-26');
    expect(fiscalYearLabel(2099)).toBe('2099-00');
    expect(fiscalYearLabel(2008)).toBe('2008-09');
  });
});

describe('landTaxStatus', () => {
  const today = '2026-12-06'; // fiscal year 2026-27

  it('is PAID once the current fiscal year is covered', () => {
    expect(landTaxStatus([2025, 2026], today)).toEqual({
      state: 'PAID',
      currentFiscalYear: 2026,
      latestPaidFiscalYear: 2026,
      yearsInArrears: 0,
    });
  });

  it('is DUE when only the current year is outstanding', () => {
    expect(landTaxStatus([2025], today)).toMatchObject({ state: 'DUE', yearsInArrears: 0 });
  });

  it('counts whole earlier years in ARREARS; the latest receipt decides', () => {
    expect(landTaxStatus([2022], today)).toMatchObject({ state: 'ARREARS', yearsInArrears: 3 });
    expect(landTaxStatus([2018, 2024], today)).toMatchObject({ state: 'ARREARS', yearsInArrears: 1 });
  });

  it('is NO_RECORD with nothing recorded', () => {
    expect(landTaxStatus([], today)).toEqual({
      state: 'NO_RECORD',
      currentFiscalYear: 2026,
      latestPaidFiscalYear: null,
      yearsInArrears: null,
    });
  });

  it('turns DUE into ARREARS when the fiscal year closes on 30 June', () => {
    expect(landTaxStatus([2025], '2027-06-30').state).toBe('DUE');
    expect(landTaxStatus([2025], '2027-07-01').state).toBe('ARREARS');
  });
});

describe('BLOCKS_TRANSFER_BY_DEFAULT', () => {
  it('has a default for every kind', () => {
    for (const kind of Object.values(EncumbranceKind)) {
      expect(typeof BLOCKS_TRANSFER_BY_DEFAULT[kind]).toBe('boolean');
    }
  });

  it('blocks for mortgages, court orders, attachment and Government claims, not for leases or suits', () => {
    expect(BLOCKS_TRANSFER_BY_DEFAULT[EncumbranceKind.Mortgage]).toBe(true);
    expect(BLOCKS_TRANSFER_BY_DEFAULT[EncumbranceKind.CourtInjunction]).toBe(true);
    expect(BLOCKS_TRANSFER_BY_DEFAULT[EncumbranceKind.Attachment]).toBe(true);
    expect(BLOCKS_TRANSFER_BY_DEFAULT[EncumbranceKind.GovernmentClaim]).toBe(true);
    expect(BLOCKS_TRANSFER_BY_DEFAULT[EncumbranceKind.Lease]).toBe(false);
    expect(BLOCKS_TRANSFER_BY_DEFAULT[EncumbranceKind.LisPendens]).toBe(false);
  });
});

describe('due diligence', () => {
  const clean: DueDiligenceFacts = {
    integrityOk: true,
    blockingEncumbrances: 0,
    otherActiveEncumbrances: 0,
    pendingTransfer: false,
    mutation: 'UP_TO_DATE',
    landTax: landTaxStatus([2026], '2026-12-06'),
    hasKhatianCopy: true,
  };
  const codes = (facts: Partial<DueDiligenceFacts>) =>
    dueDiligenceFindings({ ...clean, ...facts }).map((finding) => finding.code);

  it('finds nothing in a clean record', () => {
    expect(dueDiligenceFindings(clean)).toEqual([]);
    expect(dueDiligenceVerdict([])).toBe('CLEAR');
  });

  it.each<[string, Partial<DueDiligenceFacts>, string]>([
    ['INTEGRITY_FAILED', { integrityOk: false }, 'BLOCKED'],
    ['BLOCKING_ENCUMBRANCE', { blockingEncumbrances: 1 }, 'BLOCKED'],
    ['ACTIVE_ENCUMBRANCE', { otherActiveEncumbrances: 2 }, 'REVIEW'],
    ['PENDING_TRANSFER', { pendingTransfer: true }, 'REVIEW'],
    ['MUTATION_NOT_APPLIED', { mutation: 'NOT_APPLIED' }, 'REVIEW'],
    ['MUTATION_PENDING', { mutation: 'PENDING' }, 'REVIEW'],
    ['MUTATION_REJECTED', { mutation: 'REJECTED' }, 'REVIEW'],
    ['LAND_TAX_ARREARS', { landTax: landTaxStatus([2020], '2026-12-06') }, 'REVIEW'],
    ['LAND_TAX_NO_RECORD', { landTax: landTaxStatus([], '2026-12-06') }, 'REVIEW'],
    ['LAND_TAX_DUE', { landTax: landTaxStatus([2025], '2026-12-06') }, 'CLEAR'],
    ['NO_KHATIAN_COPY', { hasKhatianCopy: false }, 'CLEAR'],
  ])('reports %s', (code, facts, verdict) => {
    const findings = dueDiligenceFindings({ ...clean, ...facts });
    expect(findings.map((finding) => finding.code)).toEqual([code]);
    expect(dueDiligenceVerdict(findings)).toBe(verdict);
  });

  it('lists the most serious findings first', () => {
    expect(codes({ hasKhatianCopy: false, pendingTransfer: true, blockingEncumbrances: 1 })).toEqual([
      'BLOCKING_ENCUMBRANCE',
      'PENDING_TRANSFER',
      'NO_KHATIAN_COPY',
    ]);
  });
});
