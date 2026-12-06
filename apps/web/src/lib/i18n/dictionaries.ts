import { bn } from './bn';
import { type Dictionary, en } from './en';
import type { PartyKind } from '../types';
import type { Locale } from './locale';

export type { Dictionary };

/** Both dictionaries. Plain objects, so Server and Client Components share them without a fetch. */
export const dictionaries: Readonly<Record<Locale, Dictionary>> = { bn, en };

/** A finding's text in the reader's language, falling back to the API's English message. */
export function findingText(t: Dictionary, finding: { code: string; message: string }): string {
  return t.enums.finding[finding.code] ?? finding.message;
}

/** An integrity check's name in the reader's language; the API names checks in English. */
export function checkName(t: Dictionary, name: string): string {
  return t.enums.integrityCheck[name] ?? name;
}

/**
 * A party's name for the reader: the Bangla name on a Bangla page when one is recorded, otherwise the
 * English legal name. Deeds name parties in Bangla, so Bangla readers recognise that form first.
 */
export function partyName(party: { displayName: string; nameBn: string | null }, locale: Locale): string {
  return locale === 'bn' && party.nameBn ? party.nameBn : party.displayName;
}

/** A party as a choice in a list: both names when both are recorded, and what kind of party it is. */
export function partyOption(
  party: { displayName: string; nameBn: string | null; kind: PartyKind },
  t: Dictionary,
): string {
  const names = party.nameBn ? `${party.displayName} (${party.nameBn})` : party.displayName;
  return `${names} · ${t.enums.partyKind[party.kind]}`;
}
