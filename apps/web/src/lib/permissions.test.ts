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

  it('keeps personal contact details and identity search from agents and auditors', () => {
    for (const permission of ['party.seeContact', 'party.searchById'] as const) {
      assert.equal(can('AGENT', permission), false);
      assert.equal(can('AUDITOR', permission), false);
      assert.equal(can('CONVEYANCER', permission), true);
    }
  });

  it('mirrors the API on land records: conveyancers file, registrars decide', () => {
    assert.equal(can('CONVEYANCER', 'mutation.apply'), true);
    assert.equal(can('CONVEYANCER', 'mutation.decide'), false);
    assert.equal(can('REGISTRAR', 'mutation.decide'), true);
    assert.equal(can('CONVEYANCER', 'landTax.record'), true);
    assert.equal(can('CONVEYANCER', 'landTax.void'), false);
    assert.equal(can('CONVEYANCER', 'encumbrance.manage'), false);
    assert.equal(can('REGISTRAR', 'encumbrance.manage'), true);
    for (const permission of ['mutation.apply', 'landTax.record', 'encumbrance.manage'] as const) {
      assert.equal(can('AGENT', permission), false, `AGENT ${permission}`);
      assert.equal(can('AUDITOR', permission), false, `AUDITOR ${permission}`);
    }
  });
});

describe('navFor', () => {
  const keys = (role: Parameters<typeof navFor>[0]) => navFor(role).map((item) => item.key);

  it('shows the audit log and administration only to roles that can open them', () => {
    assert.deepEqual(keys('AGENT'), ['overview', 'parcels', 'transfers', 'parties']);
    assert.ok(keys('AUDITOR').includes('audit'));
    assert.ok(keys('AUDITOR').includes('admin'));
    assert.ok(keys('REGISTRAR').includes('audit'));
    assert.ok(!keys('REGISTRAR').includes('admin'));
  });
});
