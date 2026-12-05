import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeSha256, sha256Hex } from './file-hash';

describe('sha256Hex', () => {
  it('matches the standard SHA-256 test vectors', async () => {
    assert.equal(
      await sha256Hex(new Blob(['abc'])),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    assert.equal(
      await sha256Hex(new ArrayBuffer(0)),
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });

  it('changes completely when one byte changes', async () => {
    const original = await sha256Hex(new Blob(['Deed of transfer, NT-10452']));
    const altered = await sha256Hex(new Blob(['Deed of transfer, NT-10453']));
    assert.notEqual(original, altered);
  });
});

describe('normalizeSha256', () => {
  const hash = 'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD';

  it('accepts pasted fingerprints with or without 0x', () => {
    assert.equal(normalizeSha256(`  0x${hash} `), hash.toLowerCase());
    assert.equal(normalizeSha256(hash), hash.toLowerCase());
  });

  it('rejects anything that is not 32 bytes of hex', () => {
    assert.equal(normalizeSha256(hash.slice(1)), null);
    assert.equal(normalizeSha256(`${hash.slice(1)}g`), null);
    assert.equal(normalizeSha256(''), null);
  });
});
