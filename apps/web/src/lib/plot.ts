// How plots and places are named on screen, in the reader's language. A plot is known by its survey and
// dag number, within a mouza (with its JL number), an upazila and a district.

import { DISTRICTS, DIVISIONS, type District, type Division, findDistrict } from '@landreg/contracts';
import type { Formatter } from './format';
import type { Dictionary } from './i18n/dictionaries';
import type { Locale } from './i18n/locale';
import type { PlotParticulars } from './types';

/** "Dhaka" or "ঢাকা"; the code itself if it is not a district. */
export function districtName(code: string, locale: Locale): string {
  const district = findDistrict(code);
  if (!district) return code;
  return locale === 'bn' ? district.nameBn : district.name;
}

/** "RS dag 1234" or "আরএস দাগ ১২৩৪". */
export function plotTitle(
  plot: Pick<PlotParticulars, 'surveyType' | 'dagNumber'>,
  t: Dictionary,
  f: Formatter,
): string {
  return t.plot.title(t.enums.surveyShort[plot.surveyType], f.digits(plot.dagNumber));
}

/** "Mouza Bhakurta, JL 56 · Savar, Dhaka" or "মৌজা Bhakurta, জে.এল. ৫৬ · Savar, ঢাকা". */
export function plotPlace(plot: PlotParticulars, t: Dictionary, f: Formatter): string {
  return `${t.plot.mouza(plot.mouza, f.digits(plot.jlNumber))} · ${plot.upazila}, ${districtName(plot.districtCode, f.locale)}`;
}

export interface DivisionGroup {
  division: Division;
  label: string;
  districts: { district: District; label: string }[];
}

// Code-point order, not localeCompare: browsers and the server must sort Bangla names identically, or
// a form rendered on the server would not hydrate. For Bangla it follows the alphabet closely enough.
const byLabel = (a: { label: string }, b: { label: string }) =>
  a.label < b.label ? -1 : a.label > b.label ? 1 : 0;

/** All 64 districts under their 8 divisions, each sorted by name in the reader's language. */
export function districtsByDivision(locale: Locale): DivisionGroup[] {
  const name = (entry: { name: string; nameBn: string }) => (locale === 'bn' ? entry.nameBn : entry.name);
  return DIVISIONS.map((division) => ({
    division,
    label: name(division),
    districts: DISTRICTS.filter((district) => district.division === division.code)
      .map((district) => ({ district, label: name(district) }))
      .sort(byLabel),
  })).sort(byLabel);
}
