// Bangladesh reference data shared by the API (validation) and the web app (forms and labels).
//
// Divisions and districts use the ISO 3166-2:BD codes and English names; the Bengali names are the ones
// listed beside them on the ISO 3166-2:BD reference page. Checked against Wikipedia's "ISO 3166-2:BD" and
// "Districts of Bangladesh" pages in December 2026: 8 divisions, 64 districts.

export type DivisionCode = 'BD-A' | 'BD-B' | 'BD-C' | 'BD-D' | 'BD-E' | 'BD-F' | 'BD-G' | 'BD-H';

export interface Division {
  readonly code: DivisionCode;
  readonly name: string;
  readonly nameBn: string;
}

export interface District {
  /** ISO 3166-2:BD district code, BD-01 to BD-64. Part of the parcel's id on the ledger. */
  readonly code: string;
  readonly name: string;
  readonly nameBn: string;
  readonly division: DivisionCode;
}

export const DIVISIONS: readonly Division[] = [
  { code: 'BD-A', name: 'Barishal', nameBn: 'বরিশাল' },
  { code: 'BD-B', name: 'Chattogram', nameBn: 'চট্টগ্রাম' },
  { code: 'BD-C', name: 'Dhaka', nameBn: 'ঢাকা' },
  { code: 'BD-D', name: 'Khulna', nameBn: 'খুলনা' },
  { code: 'BD-E', name: 'Rajshahi', nameBn: 'রাজশাহী' },
  { code: 'BD-F', name: 'Rangpur', nameBn: 'রংপুর' },
  { code: 'BD-G', name: 'Sylhet', nameBn: 'সিলেট' },
  { code: 'BD-H', name: 'Mymensingh', nameBn: 'ময়মনসিংহ' },
];

export const DISTRICTS: readonly District[] = [
  { code: 'BD-01', name: 'Bandarban', nameBn: 'বান্দরবান', division: 'BD-B' },
  { code: 'BD-02', name: 'Barguna', nameBn: 'বরগুনা', division: 'BD-A' },
  { code: 'BD-03', name: 'Bogura', nameBn: 'বগুড়া', division: 'BD-E' },
  { code: 'BD-04', name: 'Brahmanbaria', nameBn: 'ব্রাহ্মণবাড়িয়া', division: 'BD-B' },
  { code: 'BD-05', name: 'Bagerhat', nameBn: 'বাগেরহাট', division: 'BD-D' },
  { code: 'BD-06', name: 'Barishal', nameBn: 'বরিশাল', division: 'BD-A' },
  { code: 'BD-07', name: 'Bhola', nameBn: 'ভোলা', division: 'BD-A' },
  { code: 'BD-08', name: 'Cumilla', nameBn: 'কুমিল্লা', division: 'BD-B' },
  { code: 'BD-09', name: 'Chandpur', nameBn: 'চাঁদপুর', division: 'BD-B' },
  { code: 'BD-10', name: 'Chattogram', nameBn: 'চট্টগ্রাম', division: 'BD-B' },
  { code: 'BD-11', name: "Cox's Bazar", nameBn: 'কক্সবাজার', division: 'BD-B' },
  { code: 'BD-12', name: 'Chuadanga', nameBn: 'চুয়াডাঙ্গা', division: 'BD-D' },
  { code: 'BD-13', name: 'Dhaka', nameBn: 'ঢাকা', division: 'BD-C' },
  { code: 'BD-14', name: 'Dinajpur', nameBn: 'দিনাজপুর', division: 'BD-F' },
  { code: 'BD-15', name: 'Faridpur', nameBn: 'ফরিদপুর', division: 'BD-C' },
  { code: 'BD-16', name: 'Feni', nameBn: 'ফেনী', division: 'BD-B' },
  { code: 'BD-17', name: 'Gopalganj', nameBn: 'গোপালগঞ্জ', division: 'BD-C' },
  { code: 'BD-18', name: 'Gazipur', nameBn: 'গাজীপুর', division: 'BD-C' },
  { code: 'BD-19', name: 'Gaibandha', nameBn: 'গাইবান্ধা', division: 'BD-F' },
  { code: 'BD-20', name: 'Habiganj', nameBn: 'হবিগঞ্জ', division: 'BD-G' },
  { code: 'BD-21', name: 'Jamalpur', nameBn: 'জামালপুর', division: 'BD-H' },
  { code: 'BD-22', name: 'Jashore', nameBn: 'যশোর', division: 'BD-D' },
  { code: 'BD-23', name: 'Jhenaidah', nameBn: 'ঝিনাইদহ', division: 'BD-D' },
  { code: 'BD-24', name: 'Joypurhat', nameBn: 'জয়পুরহাট', division: 'BD-E' },
  { code: 'BD-25', name: 'Jhalakathi', nameBn: 'ঝালকাঠি', division: 'BD-A' },
  { code: 'BD-26', name: 'Kishoreganj', nameBn: 'কিশোরগঞ্জ', division: 'BD-C' },
  { code: 'BD-27', name: 'Khulna', nameBn: 'খুলনা', division: 'BD-D' },
  { code: 'BD-28', name: 'Kurigram', nameBn: 'কুড়িগ্রাম', division: 'BD-F' },
  { code: 'BD-29', name: 'Khagrachhari', nameBn: 'খাগড়াছড়ি', division: 'BD-B' },
  { code: 'BD-30', name: 'Kushtia', nameBn: 'কুষ্টিয়া', division: 'BD-D' },
  { code: 'BD-31', name: 'Lakshmipur', nameBn: 'লক্ষ্মীপুর', division: 'BD-B' },
  { code: 'BD-32', name: 'Lalmonirhat', nameBn: 'লালমনিরহাট', division: 'BD-F' },
  { code: 'BD-33', name: 'Manikganj', nameBn: 'মানিকগঞ্জ', division: 'BD-C' },
  { code: 'BD-34', name: 'Mymensingh', nameBn: 'ময়মনসিংহ', division: 'BD-H' },
  { code: 'BD-35', name: 'Munshiganj', nameBn: 'মুন্সীগঞ্জ', division: 'BD-C' },
  { code: 'BD-36', name: 'Madaripur', nameBn: 'মাদারীপুর', division: 'BD-C' },
  { code: 'BD-37', name: 'Magura', nameBn: 'মাগুরা', division: 'BD-D' },
  { code: 'BD-38', name: 'Moulvibazar', nameBn: 'মৌলভীবাজার', division: 'BD-G' },
  { code: 'BD-39', name: 'Meherpur', nameBn: 'মেহেরপুর', division: 'BD-D' },
  { code: 'BD-40', name: 'Narayanganj', nameBn: 'নারায়ণগঞ্জ', division: 'BD-C' },
  { code: 'BD-41', name: 'Netrakona', nameBn: 'নেত্রকোণা', division: 'BD-H' },
  { code: 'BD-42', name: 'Narsingdi', nameBn: 'নরসিংদী', division: 'BD-C' },
  { code: 'BD-43', name: 'Narail', nameBn: 'নড়াইল', division: 'BD-D' },
  { code: 'BD-44', name: 'Natore', nameBn: 'নাটোর', division: 'BD-E' },
  { code: 'BD-45', name: 'Chapai Nawabganj', nameBn: 'চাঁপাইনবাবগঞ্জ', division: 'BD-E' },
  { code: 'BD-46', name: 'Nilphamari', nameBn: 'নীলফামারী', division: 'BD-F' },
  { code: 'BD-47', name: 'Noakhali', nameBn: 'নোয়াখালী', division: 'BD-B' },
  { code: 'BD-48', name: 'Naogaon', nameBn: 'নওগাঁ', division: 'BD-E' },
  { code: 'BD-49', name: 'Pabna', nameBn: 'পাবনা', division: 'BD-E' },
  { code: 'BD-50', name: 'Pirojpur', nameBn: 'পিরোজপুর', division: 'BD-A' },
  { code: 'BD-51', name: 'Patuakhali', nameBn: 'পটুয়াখালী', division: 'BD-A' },
  { code: 'BD-52', name: 'Panchagarh', nameBn: 'পঞ্চগড়', division: 'BD-F' },
  { code: 'BD-53', name: 'Rajbari', nameBn: 'রাজবাড়ী', division: 'BD-C' },
  { code: 'BD-54', name: 'Rajshahi', nameBn: 'রাজশাহী', division: 'BD-E' },
  { code: 'BD-55', name: 'Rangpur', nameBn: 'রংপুর', division: 'BD-F' },
  { code: 'BD-56', name: 'Rangamati', nameBn: 'রাঙ্গামাটি', division: 'BD-B' },
  { code: 'BD-57', name: 'Sherpur', nameBn: 'শেরপুর', division: 'BD-H' },
  { code: 'BD-58', name: 'Satkhira', nameBn: 'সাতক্ষীরা', division: 'BD-D' },
  { code: 'BD-59', name: 'Sirajganj', nameBn: 'সিরাজগঞ্জ', division: 'BD-E' },
  { code: 'BD-60', name: 'Sylhet', nameBn: 'সিলেট', division: 'BD-G' },
  { code: 'BD-61', name: 'Sunamganj', nameBn: 'সুনামগঞ্জ', division: 'BD-G' },
  { code: 'BD-62', name: 'Shariatpur', nameBn: 'শরিয়তপুর', division: 'BD-C' },
  { code: 'BD-63', name: 'Tangail', nameBn: 'টাঙ্গাইল', division: 'BD-C' },
  { code: 'BD-64', name: 'Thakurgaon', nameBn: 'ঠাকুরগাঁও', division: 'BD-F' },
];

export const DISTRICT_CODES: readonly string[] = DISTRICTS.map((district) => district.code);

export function findDistrict(code: string): District | undefined {
  return DISTRICTS.find((district) => district.code === code);
}

export function findDivision(code: string): Division | undefined {
  return DIVISIONS.find((division) => division.code === code);
}

/**
 * Cadastral surveys whose record of rights (khatian) and plot (dag) numbers identify land. CS: Cadastral
 * Survey; SA: State Acquisition; PS: Pakistan Survey; RS: Revisional Survey; DIARA: survey of riverine (char)
 * land; BS: Bangladesh Survey, also called BRS; CITY: city survey (mohanagar jarip); BDS: Bangladesh Digital
 * Survey.
 */
export const SURVEY_TYPES = ['CS', 'SA', 'PS', 'RS', 'DIARA', 'BS', 'CITY', 'BDS'] as const;
export type SurveyType = (typeof SURVEY_TYPES)[number];
