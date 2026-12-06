import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DOCUMENT_TYPES, SURVEY_TYPES } from '@landreg/contracts';
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
  ENCUMBRANCE_KINDS,
  INSTRUMENT_TYPES,
  LAND_USES,
  PARTY_ID_TYPES,
} from '../types';
import { bn } from './bn';
import { checkName, dictionaries, findingText } from './dictionaries';
import { en } from './en';

const BANGLA = /[ঀ-৿]/;
/** Bangla entries that are rightly written in English. */
const ENGLISH_IN_BANGLA = new Set(['common.otherLanguage']);

type Leaf = { path: string; value: unknown };

/** Every value in a dictionary, with function entries called on sample arguments. */
function leaves(node: unknown, path = ''): Leaf[] {
  if (typeof node === 'function') {
    const args = Array.from({ length: node.length }, (_, index) => String(index + 2));
    return [{ path, value: (node as (...input: string[]) => unknown)(...args) }];
  }
  if (Array.isArray(node)) return node.flatMap((item, index) => leaves(item, `${path}[${index}]`));
  if (node && typeof node === 'object') {
    return Object.entries(node).flatMap(([key, value]) => leaves(value, path ? `${path}.${key}` : key));
  }
  return [{ path, value: node }];
}

/** The shape of a dictionary: its keys, and whether each entry is text, a function or a list. */
function shape(node: unknown, path = ''): string[] {
  if (typeof node === 'function') return [`${path}()`];
  if (Array.isArray(node)) return [`${path}[${node.length}]`, ...node.flatMap((item) => shape(item, path))];
  if (node && typeof node === 'object') {
    return Object.entries(node).flatMap(([key, value]) => shape(value, path ? `${path}.${key}` : key));
  }
  return [path];
}

/** Maps keyed by API values, which Bangla fills in and English leaves to the API's own text. */
const OPEN_MAPS = ['errors.codes', 'enums.integrityCheck'];
const outsideOpenMaps = (path: string) => !OPEN_MAPS.some((map) => path.startsWith(`${map}.`));

describe('dictionaries', () => {
  it('have the same keys, functions and lists in both languages', () => {
    assert.deepEqual(shape(bn).filter(outsideOpenMaps), shape(en).filter(outsideOpenMaps));
  });

  it('have no empty text and keep Bangla in Unicode NFC, as the API stores it', () => {
    for (const { path, value } of [...leaves(en), ...leaves(bn)]) {
      assert.equal(typeof value, 'string', path);
      const text = value as string;
      assert.ok(text.trim().length > 0, `${path} is empty`);
      assert.equal(text, text.normalize('NFC'), `${path} is not NFC`);
    }
  });

  it('write the Bangla interface in Bangla', () => {
    for (const { path, value } of leaves(bn)) {
      if (ENGLISH_IN_BANGLA.has(path)) continue;
      assert.match(value as string, BANGLA, `${path} has no Bangla text`);
    }
  });

  it('name every value the API can send', () => {
    for (const t of Object.values(dictionaries)) {
      assert.deepEqual(Object.keys(t.enums.auditAction), [...AUDIT_ACTIONS]);
      assert.deepEqual(Object.keys(t.enums.auditEntity), [...AUDIT_ENTITY_TYPES]);
      assert.deepEqual(Object.keys(t.enums.documentType), [...DOCUMENT_TYPES]);
      assert.deepEqual(Object.keys(t.enums.survey), [...SURVEY_TYPES]);
      assert.deepEqual(Object.keys(t.enums.instrumentType), [...INSTRUMENT_TYPES]);
      assert.deepEqual(Object.keys(t.enums.encumbranceKind), [...ENCUMBRANCE_KINDS]);
      assert.deepEqual(Object.keys(t.enums.landUse), [...LAND_USES]);
      assert.deepEqual(Object.keys(t.enums.idType), [...PARTY_ID_TYPES]);
    }
    assert.deepEqual(Object.keys(bn.enums.finding), Object.keys(en.enums.finding));
  });

  it('translates API error codes into Bangla only, keyed by stable codes', () => {
    assert.deepEqual(en.errors.codes, {});
    for (const code of Object.keys(bn.errors.codes)) assert.match(code, /^[A-Z][A-Z_]+$/);
  });
});

describe('findingText and checkName', () => {
  it('translate known API values and fall back to the API text', () => {
    const finding = { code: 'LAND_TAX_ARREARS', message: 'Land development tax is in arrears.' };
    assert.equal(findingText(bn, finding), 'ভূমি উন্নয়ন কর বকেয়া আছে।');
    assert.equal(findingText(bn, { code: 'NEW_CODE', message: 'New.' }), 'New.');
    assert.equal(checkName(bn, 'Registered on the ledger'), 'লেজারে নিবন্ধিত');
    assert.equal(checkName(en, 'Registered on the ledger'), 'Registered on the ledger');
  });
});
