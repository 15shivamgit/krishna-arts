// ISO 3166-1 alpha-2 codes for the address form. Names come from the browser (Intl.DisplayNames) in
// the visitor's language, so no translation table is needed. India first, then the countries where
// most buyers of Indian art live, then the rest alphabetically.

const PRIORITY = [
  "IN",
  "US",
  "GB",
  "CA",
  "AU",
  "AE",
  "SG",
  "NZ",
  "DE",
  "NL",
  "FR",
  "SA",
  "QA",
  "KW",
  "OM",
  "BH",
  "MY",
  "NP",
  "MU",
];

const ALL =
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(
    " ",
  );

const ALL_SET = new Set(ALL);

export const COUNTRY_CODES: readonly string[] = [
  ...PRIORITY,
  ...ALL.filter((code) => !PRIORITY.includes(code)),
];

export function isCountryCode(value: string): boolean {
  return ALL_SET.has(value);
}

/** "IN" -> "India" / "भारत". Falls back to the code if the runtime has no region names. */
export function countryName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
