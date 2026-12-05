import { Role } from '../../common/auth/role';
import {
  approvalProblem,
  cancellationProblem,
  finalizationProblem,
  type InitiationFacts,
  initiationProblem,
} from './transfer-policy';
import { TransferStatus } from './transfer.entity';

const valid: InitiationFacts = {
  parcelId: 'parcel-1',
  currentOwnerId: 'party-a',
  toPartyId: 'party-b',
  deed: { parcelId: 'parcel-1', docType: 'DEED' },
  deedAlreadyUsed: false,
  hasPendingTransfer: false,
  completionDate: '2026-11-30',
  ownedSince: '2014-03-12',
  today: '2026-12-05',
  consideration: 250_000,
  currency: 'GBP',
};

describe('initiationProblem', () => {
  it('accepts a well-formed transfer', () => {
    expect(initiationProblem(valid)).toBeNull();
    expect(initiationProblem({ ...valid, consideration: undefined, currency: undefined })).toBeNull();
  });

  it.each<[string, Partial<InitiationFacts>]>([
    ['TRANSFER_ALREADY_PENDING', { hasPendingTransfer: true }],
    ['SAME_OWNER', { toPartyId: 'party-a' }],
    ['DEED_FOR_OTHER_PARCEL', { deed: { parcelId: 'parcel-2', docType: 'DEED' } }],
    ['NOT_A_DEED', { deed: { parcelId: 'parcel-1', docType: 'SURVEY' } }],
    ['DEED_ALREADY_USED', { deedAlreadyUsed: true }],
    ['DATE_IN_FUTURE', { completionDate: '2026-12-06' }],
    ['COMPLETION_BEFORE_OWNERSHIP', { completionDate: '2014-03-11' }],
    ['CONSIDERATION_NEEDS_CURRENCY', { currency: undefined }],
  ])('refuses with %s', (code, change) => {
    expect(initiationProblem({ ...valid, ...change })?.code).toBe(code);
  });

  it('allows completion on the day the current title began and on today', () => {
    expect(initiationProblem({ ...valid, completionDate: valid.ownedSince })).toBeNull();
    expect(initiationProblem({ ...valid, completionDate: valid.today })).toBeNull();
  });
});

describe('approvalProblem', () => {
  const base = {
    status: TransferStatus.Pending,
    initiatorAddress: '0xAaAa000000000000000000000000000000000001',
    approverAddress: '0xbbbb000000000000000000000000000000000002',
    approvedBy: [] as string[],
  };

  it('accepts a first approval from another account', () => {
    expect(approvalProblem(base)).toBeNull();
  });

  it('stops the initiator approving their own transfer, whatever the address case', () => {
    expect(approvalProblem({ ...base, approverAddress: base.initiatorAddress.toLowerCase() })?.code).toBe(
      'INITIATOR_CANNOT_APPROVE',
    );
  });

  it('stops a second approval from the same account', () => {
    expect(approvalProblem({ ...base, approvedBy: [base.approverAddress.toUpperCase()] })?.code).toBe(
      'ALREADY_APPROVED',
    );
  });

  it('refuses closed transfers', () => {
    expect(approvalProblem({ ...base, status: TransferStatus.Completed })?.code).toBe('TRANSFER_NOT_PENDING');
  });
});

describe('finalizationProblem', () => {
  it('needs a pending transfer with enough approvals', () => {
    expect(finalizationProblem(TransferStatus.Pending, 2, 2)).toBeNull();
    expect(finalizationProblem(TransferStatus.Pending, 1, 2)?.code).toBe('APPROVALS_OUTSTANDING');
    expect(finalizationProblem(TransferStatus.Cancelled, 2, 2)?.code).toBe('TRANSFER_NOT_PENDING');
  });
});

describe('cancellationProblem', () => {
  const base = {
    status: TransferStatus.Pending,
    initiatorId: 'user-1',
    actorId: 'user-1',
    actorRole: Role.Conveyancer,
  };

  it('lets the initiator or any registrar cancel', () => {
    expect(cancellationProblem(base)).toBeNull();
    expect(cancellationProblem({ ...base, actorId: 'user-9', actorRole: Role.Registrar })).toBeNull();
  });

  it('refuses other conveyancers and closed transfers', () => {
    expect(cancellationProblem({ ...base, actorId: 'user-2' })?.code).toBe('NOT_ALLOWED_TO_CANCEL');
    expect(cancellationProblem({ ...base, status: TransferStatus.Completed })?.code).toBe(
      'TRANSFER_NOT_PENDING',
    );
  });
});
