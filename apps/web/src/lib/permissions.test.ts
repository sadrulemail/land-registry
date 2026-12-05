import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ROLE_ORGANIZATION_KINDS, can, navFor, signsOnLedger } from './permissions';

describe('role rules for new accounts', () => {
  it('requires signing keys only for roles that write to the ledger', () => {
    assert.equal(signsOnLedger('REGISTRAR'), true);
    assert.equal(signsOnLedger('CONVEYANCER'), true);
    assert.equal(signsOnLedger('AGENT'), false);
    assert.equal(signsOnLedger('ADMIN'), false);
  });

  it('keeps registry roles inside the registry office', () => {
    assert.deepEqual(ROLE_ORGANIZATION_KINDS.REGISTRAR, ['REGISTRY_OFFICE']);
    assert.ok(!ROLE_ORGANIZATION_KINDS.CONVEYANCER.includes('REGISTRY_OFFICE'));
  });
});

describe('can', () => {
  it('keeps ledger-changing actions with the roles that sign them', () => {
    assert.equal(can('REGISTRAR', 'parcel.register'), true);
    assert.equal(can('CONVEYANCER', 'parcel.register'), false);
    assert.equal(can('CONVEYANCER', 'transfer.initiate'), true);
    assert.equal(can('REGISTRAR', 'transfer.initiate'), false);
    assert.equal(can('REGISTRAR', 'transfer.approve'), true);
    assert.equal(can('CONVEYANCER', 'transfer.approve'), false);
  });

  it('gives read-only roles no write controls', () => {
    for (const permission of [
      'parcel.register',
      'document.upload',
      'party.create',
      'transfer.initiate',
    ] as const) {
      assert.equal(can('AGENT', permission), false, `AGENT ${permission}`);
      assert.equal(can('AUDITOR', permission), false, `AUDITOR ${permission}`);
    }
  });

  it('keeps personal contact details from agents and auditors', () => {
    assert.equal(can('AGENT', 'party.seeContact'), false);
    assert.equal(can('AUDITOR', 'party.seeContact'), false);
    assert.equal(can('CONVEYANCER', 'party.seeContact'), true);
  });
});

describe('navFor', () => {
  const labels = (role: Parameters<typeof navFor>[0]) => navFor(role).map((item) => item.label);

  it('shows the audit log and administration only to roles that can open them', () => {
    assert.deepEqual(labels('AGENT'), ['Overview', 'Parcels', 'Transfers', 'Parties']);
    assert.ok(labels('AUDITOR').includes('Audit log'));
    assert.ok(labels('AUDITOR').includes('Administration'));
    assert.ok(labels('REGISTRAR').includes('Audit log'));
    assert.ok(!labels('REGISTRAR').includes('Administration'));
  });
});
