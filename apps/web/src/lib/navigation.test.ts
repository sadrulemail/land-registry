import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { firstParam, isUuid, pageParam, safeNextPath, withQuery } from './navigation';

describe('isUuid', () => {
  it('accepts record ids and rejects anything else', () => {
    assert.equal(isUuid('9b1c6a2e-3f4d-4a5b-8c6d-7e8f9a0b1c2d'), true);
    assert.equal(isUuid('9b1c6a2e'), false);
    assert.equal(isUuid('../admin'), false);
  });
});

describe('safeNextPath', () => {
  it('keeps paths on this site', () => {
    assert.equal(safeNextPath('/parcels/9b1c?tab=history'), '/parcels/9b1c?tab=history');
    assert.equal(safeNextPath(['/transfers', '/audit']), '/transfers');
  });

  it('refuses anything that could leave the site', () => {
    for (const value of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '/\t/evil.example',
      'parcels',
    ]) {
      assert.equal(safeNextPath(value), '/', JSON.stringify(value));
    }
  });

  it('does not loop back to the sign-in page', () => {
    assert.equal(safeNextPath('/login?next=/audit'), '/');
    assert.equal(safeNextPath(undefined), '/');
  });
});

describe('search parameters', () => {
  it('reads the first, trimmed value', () => {
    assert.equal(firstParam(['  NT-10452 ', 'x']), 'NT-10452');
    assert.equal(firstParam('   '), undefined);
  });

  it('reads page numbers defensively', () => {
    assert.equal(pageParam('3'), 3);
    for (const value of [undefined, '0', '-2', '2.5', 'abc', '99999999']) {
      assert.equal(pageParam(value), 1, String(value));
    }
  });

  it('builds list URLs without empty parameters or page 1', () => {
    assert.equal(
      withQuery('/parcels', { search: 'harbour', jurisdiction: undefined, page: 1 }),
      '/parcels?search=harbour',
    );
    assert.equal(withQuery('/transfers', { status: 'PENDING', page: 2 }), '/transfers?status=PENDING&page=2');
    assert.equal(withQuery('/parties', {}), '/parties');
  });
});
