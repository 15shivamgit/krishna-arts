// Indian states and union territories for the address form (state dropdown when the country is India).

export interface IndiaState {
  code: string;
  name: string;
}

export const INDIA_STATES: readonly IndiaState[] = [
  { code: "01", name: "Jammu and Kashmir" },
  { code: "02", name: "Himachal Pradesh" },
  { code: "03", name: "Punjab" },
  { code: "04", name: "Chandigarh" },
  { code: "05", name: "Uttarakhand" },
  { code: "06", name: "Haryana" },
  { code: "07", name: "Delhi" },
  { code: "08", name: "Rajasthan" },
  { code: "09", name: "Uttar Pradesh" },
  { code: "10", name: "Bihar" },
  { code: "11", name: "Sikkim" },
  { code: "12", name: "Arunachal Pradesh" },
  { code: "13", name: "Nagaland" },
  { code: "14", name: "Manipur" },
  { code: "15", name: "Mizoram" },
  { code: "16", name: "Tripura" },
  { code: "17", name: "Meghalaya" },
  { code: "18", name: "Assam" },
  { code: "19", name: "West Bengal" },
  { code: "20", name: "Jharkhand" },
  { code: "21", name: "Odisha" },
  { code: "22", name: "Chhattisgarh" },
  { code: "23", name: "Madhya Pradesh" },
  { code: "24", name: "Gujarat" },
  { code: "26", name: "Dadra and Nagar Haveli and Daman and Diu" },
  { code: "27", name: "Maharashtra" },
  { code: "29", name: "Karnataka" },
  { code: "30", name: "Goa" },
  { code: "31", name: "Lakshadweep" },
  { code: "32", name: "Kerala" },
  { code: "33", name: "Tamil Nadu" },
  { code: "34", name: "Puducherry" },
  { code: "35", name: "Andaman and Nicobar Islands" },
  { code: "36", name: "Telangana" },
  { code: "37", name: "Andhra Pradesh" },
  { code: "38", name: "Ladakh" },
];

// Alternate spellings customers type or that older datasets use.
const ALIASES: Record<string, string> = {
  orissa: "21",
  pondicherry: "34",
  "jammu & kashmir": "01",
  "andaman & nicobar islands": "35",
  "andaman and nicobar": "35",
  "dadra and nagar haveli": "26",
  "daman and diu": "26",
  "nct of delhi": "07",
  "new delhi": "07",
  uttaranchal: "05",
};

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

const byCode = new Map(INDIA_STATES.map((state) => [state.code, state]));
const byName = new Map(INDIA_STATES.map((state) => [normalize(state.name), state]));

export function isValidStateCode(code: string): boolean {
  return byCode.has(code);
}

export function getStateByCode(code: string): IndiaState | undefined {
  return byCode.get(code);
}

export function getStateByName(name: string): IndiaState | undefined {
  const key = normalize(name).replace(/&/g, "and");
  const direct = byName.get(key);
  if (direct) return direct;
  const aliasCode = ALIASES[normalize(name)] ?? ALIASES[key];
  return aliasCode ? byCode.get(aliasCode) : undefined;
}

export function getStateCodeByName(name: string): string | undefined {
  return getStateByName(name)?.code;
}
