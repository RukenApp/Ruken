// Coverage reviewed 2026-12-18. The owner opens a country (2026-12-27: only the ones that won't be a
// headache, so Australia and New Zealand; 2026-12-29: Japan). One opened with `byEmail` takes email only, from 18, until somebody
// has looked at its texts and its rules for teens.
// A country that opens needs its help line in src/lib/words/inbox/en.ts and its name in the Terms; tests say when one is missing.
// https://docs.coinflow.cash/guides/checkout/payment-methods/supported-countries
// https://www.twilio.com/docs/verify/verify-countries-and-regions-deliverability
// A region may ask for an older age than MIN_AGE to make an account (Quebec, owner 2026-12-23).
// Dialing and language data from mledoze/countries, ISO codes and subdivisions from pycountry.
import { ADULT_AGE, MIN_AGE, MIN_AGE_QUEBEC } from "../../lib/account-rules.ts";

export interface CountryEntry {
  code: string;
  name: string;
  dialing: string;
  open: boolean;
  /** We send no texts there, so people join with an email. */
  emailOnly?: true;
  /** Nobody there sends or gets a private message here. A site that carries them has to name someone in that country first. */
  noMessages?: true;
  /** The youngest age for the whole country, where it is older than MIN_AGE. */
  minAge?: number;
  subdivisionKind: "state" | "province" | "region" | null;
  subdivisions?: readonly { code: string; name: string; minAge?: number }[];
  languages: readonly string[];
}

function closed(code: string, dialing: string, languages: string[]): CountryEntry {
  return { code, name: names.of(code) ?? code, dialing, languages, open: false, subdivisionKind: null };
}

/** Open to adults, with an email. */
function byEmail(code: string, dialing: string, languages: string[]): CountryEntry {
  return { ...closed(code, dialing, languages), open: true, emailOnly: true, minAge: ADULT_AGE };
}

const names = new Intl.DisplayNames(["en"], { type: "region" });
export const COUNTRIES: readonly CountryEntry[] = [
  {
    code: "US",
    name: "United States",
    dialing: "+1",
    languages: ["en", "es"],
    open: true,
    subdivisionKind: "state",
    subdivisions: [
      { code: "AK", name: "Alaska" },
      { code: "AL", name: "Alabama" },
      { code: "AR", name: "Arkansas" },
      { code: "AZ", name: "Arizona" },
      { code: "CA", name: "California" },
      { code: "CO", name: "Colorado" },
      { code: "CT", name: "Connecticut" },
      { code: "DC", name: "District of Columbia" },
      { code: "DE", name: "Delaware" },
      { code: "FL", name: "Florida" },
      { code: "GA", name: "Georgia" },
      { code: "HI", name: "Hawaii" },
      { code: "IA", name: "Iowa" },
      { code: "ID", name: "Idaho" },
      { code: "IL", name: "Illinois" },
      { code: "IN", name: "Indiana" },
      { code: "KS", name: "Kansas" },
      { code: "KY", name: "Kentucky" },
      { code: "LA", name: "Louisiana" },
      { code: "MA", name: "Massachusetts" },
      { code: "MD", name: "Maryland" },
      { code: "ME", name: "Maine" },
      { code: "MI", name: "Michigan" },
      { code: "MN", name: "Minnesota" },
      { code: "MO", name: "Missouri" },
      { code: "MS", name: "Mississippi" },
      { code: "MT", name: "Montana" },
      { code: "NC", name: "North Carolina" },
      { code: "ND", name: "North Dakota" },
      { code: "NE", name: "Nebraska" },
      { code: "NH", name: "New Hampshire" },
      { code: "NJ", name: "New Jersey" },
      { code: "NM", name: "New Mexico" },
      { code: "NV", name: "Nevada" },
      { code: "NY", name: "New York" },
      { code: "OH", name: "Ohio" },
      { code: "OK", name: "Oklahoma" },
      { code: "OR", name: "Oregon" },
      { code: "PA", name: "Pennsylvania" },
      { code: "RI", name: "Rhode Island" },
      { code: "SC", name: "South Carolina" },
      { code: "SD", name: "South Dakota" },
      { code: "TN", name: "Tennessee" },
      { code: "TX", name: "Texas" },
      { code: "UT", name: "Utah" },
      { code: "VA", name: "Virginia" },
      { code: "VT", name: "Vermont" },
      { code: "WA", name: "Washington" },
      { code: "WI", name: "Wisconsin" },
      { code: "WV", name: "West Virginia" },
      { code: "WY", name: "Wyoming" },
    ],
  },
  {
    code: "CA",
    name: "Canada",
    dialing: "+1",
    languages: ["en", "fr"],
    open: true,
    subdivisionKind: "province",
    subdivisions: [
      { code: "AB", name: "Alberta" },
      { code: "BC", name: "British Columbia" },
      { code: "MB", name: "Manitoba" },
      { code: "NB", name: "New Brunswick" },
      { code: "NL", name: "Newfoundland and Labrador" },
      { code: "NS", name: "Nova Scotia" },
      { code: "NT", name: "Northwest Territories" },
      { code: "NU", name: "Nunavut" },
      { code: "ON", name: "Ontario" },
      { code: "PE", name: "Prince Edward Island" },
      { code: "QC", name: "Quebec", minAge: MIN_AGE_QUEBEC },
      { code: "SK", name: "Saskatchewan" },
      { code: "YT", name: "Yukon" },
    ],
  },
  closed("AD", "+376", ["ca"]),
  closed("AE", "+971", ["ar"]),
  closed("AF", "+93", ["prs", "ps", "tk"]),
  closed("AG", "+1268", ["en"]),
  closed("AI", "+1264", ["en"]),
  closed("AL", "+355", ["sq"]),
  closed("AM", "+374", ["hy"]),
  closed("AO", "+244", ["pt"]),
  closed("AQ", "+672", []),
  closed("AR", "+54", ["gn", "es"]),
  closed("AS", "+1684", ["en", "sm"]),
  closed("AT", "+43", ["bar"]),
  byEmail("AU", "+61", ["en"]),
  closed("AW", "+297", ["nl", "pap"]),
  closed("AX", "+35818", ["sv"]),
  closed("AZ", "+994", ["az", "ru"]),
  closed("BA", "+387", ["bs", "hr", "sr"]),
  closed("BB", "+1246", ["en"]),
  closed("BD", "+880", ["bn"]),
  closed("BE", "+32", ["de", "fr", "nl"]),
  closed("BF", "+226", ["fr"]),
  closed("BG", "+359", ["bg"]),
  closed("BH", "+973", ["ar"]),
  closed("BI", "+257", ["fr", "rn"]),
  closed("BJ", "+229", ["fr"]),
  closed("BL", "+590", ["fr"]),
  closed("BM", "+1441", ["en"]),
  closed("BN", "+673", ["ms"]),
  closed("BO", "+591", ["ay", "gn", "qu", "es"]),
  closed("BQ", "+599", ["en", "nl", "pap"]),
  closed("BR", "+55", ["pt"]),
  closed("BS", "+1242", ["en"]),
  closed("BT", "+975", ["dz"]),
  closed("BV", "+47", ["no"]),
  closed("BW", "+267", ["en", "tn"]),
  closed("BY", "+375", ["be", "ru"]),
  closed("BZ", "+501", ["bjz", "en", "es"]),
  closed("CC", "+61", ["en"]),
  closed("CD", "+243", ["fr", "kg", "ln", "lua", "sw"]),
  closed("CF", "+236", ["fr", "sg"]),
  closed("CG", "+242", ["fr", "kg", "ln"]),
  closed("CH", "+41", ["fr", "gsw", "it", "rm"]),
  closed("CI", "+225", ["fr"]),
  closed("CK", "+682", ["en", "rar"]),
  closed("CL", "+56", ["es"]),
  closed("CM", "+237", ["en", "fr"]),
  closed("CN", "+86", ["zh"]),
  closed("CO", "+57", ["es"]),
  closed("CR", "+506", ["es"]),
  closed("CU", "+53", ["es"]),
  closed("CV", "+238", ["pt"]),
  closed("CW", "+599", ["en", "nl", "pap"]),
  closed("CX", "+61", ["en"]),
  closed("CY", "+357", ["el", "tr"]),
  closed("CZ", "+420", ["cs", "sk"]),
  closed("DE", "+49", ["de"]),
  closed("DJ", "+253", ["ar", "fr"]),
  closed("DK", "+45", ["da"]),
  closed("DM", "+1767", ["en"]),
  closed("DO", "+1", ["es"]),
  closed("DZ", "+213", ["ar"]),
  closed("EC", "+593", ["es"]),
  closed("EE", "+372", ["et"]),
  closed("EG", "+20", ["ar"]),
  closed("EH", "+212", ["ber", "mey", "es"]),
  closed("ER", "+291", ["ar", "en", "ti"]),
  closed("ES", "+34", ["es"]),
  closed("ET", "+251", ["am"]),
  closed("FI", "+358", ["fi", "sv"]),
  closed("FJ", "+679", ["en", "fj", "hif"]),
  closed("FK", "+500", ["en"]),
  closed("FM", "+691", ["en"]),
  closed("FO", "+298", ["da", "fo"]),
  closed("FR", "+33", ["fr"]),
  closed("GA", "+241", ["fr"]),
  closed("GB", "+44", ["en"]),
  closed("GD", "+1473", ["en"]),
  closed("GE", "+995", ["ka"]),
  closed("GF", "+594", ["fr"]),
  closed("GG", "+44", ["en", "fr", "nfr"]),
  closed("GH", "+233", ["en"]),
  closed("GI", "+350", ["en"]),
  closed("GL", "+299", ["kl"]),
  closed("GM", "+220", ["en"]),
  closed("GN", "+224", ["fr"]),
  closed("GP", "+590", ["fr"]),
  closed("GQ", "+240", ["fr", "pt", "es"]),
  closed("GR", "+30", ["el"]),
  closed("GS", "+500", ["en"]),
  closed("GT", "+502", ["es"]),
  closed("GU", "+1671", ["ch", "en", "es"]),
  closed("GW", "+245", ["pt", "pov"]),
  closed("GY", "+592", ["en"]),
  closed("HK", "+852", ["en", "zh"]),
  closed("HM", "+672", ["en"]),
  closed("HN", "+504", ["es"]),
  closed("HR", "+385", ["hr"]),
  closed("HT", "+509", ["fr", "ht"]),
  closed("HU", "+36", ["hu"]),
  closed("ID", "+62", ["id"]),
  closed("IE", "+353", ["en", "ga"]),
  closed("IL", "+972", ["ar", "he"]),
  closed("IM", "+44", ["en", "gv"]),
  closed("IN", "+91", ["en", "hi", "ta"]),
  closed("IO", "+246", ["en"]),
  closed("IQ", "+964", ["ar", "arc", "ckb"]),
  closed("IR", "+98", ["fa"]),
  closed("IS", "+354", ["is"]),
  closed("IT", "+39", ["it"]),
  closed("JE", "+44", ["en", "fr", "nrf"]),
  closed("JM", "+1876", ["en", "jam"]),
  closed("JO", "+962", ["ar"]),
  // Its telecommunications law asks a site that carries messages between particular people for a notice and a representative there.
  // https://www.soumu.go.jp/main_content/001060213.pdf (pages 13, 14 and 29, read 2026-12-29)
  { ...byEmail("JP", "+81", ["ja"]), noMessages: true },
  closed("KE", "+254", ["en", "sw"]),
  closed("KG", "+996", ["ky", "ru"]),
  closed("KH", "+855", ["km"]),
  closed("KI", "+686", ["en", "gil"]),
  closed("KM", "+269", ["ar", "fr", "zdj"]),
  closed("KN", "+1869", ["en"]),
  closed("KP", "+850", ["ko"]),
  closed("KR", "+82", ["ko"]),
  closed("KW", "+965", ["ar"]),
  closed("KY", "+1345", ["en"]),
  closed("KZ", "+7", ["kk", "ru"]),
  closed("LA", "+856", ["lo"]),
  closed("LB", "+961", ["ar", "fr"]),
  closed("LC", "+1758", ["en"]),
  closed("LI", "+423", ["de"]),
  closed("LK", "+94", ["si", "ta"]),
  closed("LR", "+231", ["en"]),
  closed("LS", "+266", ["en", "st"]),
  closed("LT", "+370", ["lt"]),
  closed("LU", "+352", ["de", "fr", "lb"]),
  closed("LV", "+371", ["lv"]),
  closed("LY", "+218", ["ar"]),
  closed("MA", "+212", ["ar", "ber"]),
  closed("MC", "+377", ["fr"]),
  closed("MD", "+373", ["ro"]),
  closed("ME", "+382", ["cnr"]),
  closed("MF", "+590", ["fr"]),
  closed("MG", "+261", ["fr", "mg"]),
  closed("MH", "+692", ["en", "mh"]),
  closed("MK", "+389", ["mk"]),
  closed("ML", "+223", ["fr"]),
  closed("MM", "+95", ["my"]),
  closed("MN", "+976", ["mn"]),
  closed("MO", "+853", ["pt", "zh"]),
  closed("MP", "+1670", ["cal", "ch", "en"]),
  closed("MQ", "+596", ["fr"]),
  closed("MR", "+222", ["ar"]),
  closed("MS", "+1664", ["en"]),
  closed("MT", "+356", ["en", "mt"]),
  closed("MU", "+230", ["en", "fr", "mfe"]),
  closed("MV", "+960", ["dv"]),
  closed("MW", "+265", ["en", "ny"]),
  closed("MX", "+52", ["es"]),
  closed("MY", "+60", ["en", "ms"]),
  closed("MZ", "+258", ["pt"]),
  closed("NA", "+264", ["af", "de", "en", "hz", "hgm", "kwn", "loz", "ng", "tn"]),
  closed("NC", "+687", ["fr"]),
  closed("NE", "+227", ["fr"]),
  closed("NF", "+672", ["en", "pih"]),
  closed("NG", "+234", ["en"]),
  closed("NI", "+505", ["es"]),
  closed("NL", "+31", ["nl"]),
  closed("NO", "+47", ["nn", "nb", "smi"]),
  closed("NP", "+977", ["ne"]),
  closed("NR", "+674", ["en", "na"]),
  closed("NU", "+683", ["en", "niu"]),
  byEmail("NZ", "+64", ["en", "mi", "nzs"]),
  closed("OM", "+968", ["ar"]),
  closed("PA", "+507", ["es"]),
  closed("PE", "+51", ["ay", "qu", "es"]),
  closed("PF", "+689", ["fr"]),
  closed("PG", "+675", ["en", "ho", "tpi"]),
  closed("PH", "+63", ["en", "fil"]),
  closed("PK", "+92", ["en", "ur"]),
  closed("PL", "+48", ["pl"]),
  closed("PM", "+508", ["fr"]),
  closed("PN", "+64", ["en"]),
  closed("PR", "+1", ["en", "es"]),
  closed("PS", "+970", ["ar"]),
  closed("PT", "+351", ["pt"]),
  closed("PW", "+680", ["en", "pau"]),
  closed("PY", "+595", ["gn", "es"]),
  closed("QA", "+974", ["ar"]),
  closed("RE", "+262", ["fr"]),
  closed("RO", "+40", ["ro"]),
  closed("RS", "+381", ["sr"]),
  closed("RU", "+7", ["ru"]),
  closed("RW", "+250", ["en", "fr", "rw"]),
  closed("SA", "+966", ["ar"]),
  closed("SB", "+677", ["en"]),
  closed("SC", "+248", ["crs", "en", "fr"]),
  closed("SD", "+249", ["ar", "en"]),
  closed("SE", "+46", ["sv"]),
  closed("SG", "+65", ["en", "ms", "ta", "zh"]),
  closed("SH", "+290", ["en"]),
  closed("SI", "+386", ["sl"]),
  closed("SJ", "+4779", ["no"]),
  closed("SK", "+421", ["sk"]),
  closed("SL", "+232", ["en"]),
  closed("SM", "+378", ["it"]),
  closed("SN", "+221", ["fr"]),
  closed("SO", "+252", ["ar", "so"]),
  closed("SR", "+597", ["nl"]),
  closed("SS", "+211", ["en"]),
  closed("ST", "+239", ["pt"]),
  closed("SV", "+503", ["es"]),
  closed("SX", "+1721", ["en", "fr", "nl"]),
  closed("SY", "+963", ["ar"]),
  closed("SZ", "+268", ["en", "ss"]),
  closed("TC", "+1649", ["en"]),
  closed("TD", "+235", ["ar", "fr"]),
  closed("TF", "+262", ["fr"]),
  closed("TG", "+228", ["fr"]),
  closed("TH", "+66", ["th"]),
  closed("TJ", "+992", ["ru", "tg"]),
  closed("TK", "+690", ["en", "sm", "tkl"]),
  closed("TL", "+670", ["pt", "tet"]),
  closed("TM", "+993", ["ru", "tk"]),
  closed("TN", "+216", ["ar"]),
  closed("TO", "+676", ["en", "to"]),
  closed("TR", "+90", ["tr"]),
  closed("TT", "+1868", ["en"]),
  closed("TV", "+688", ["en", "tvl"]),
  closed("TW", "+886", ["zh"]),
  closed("TZ", "+255", ["en", "sw"]),
  closed("UA", "+380", ["uk"]),
  closed("UG", "+256", ["en", "sw"]),
  closed("UM", "+1", ["en"]),
  closed("UY", "+598", ["es"]),
  closed("UZ", "+998", ["ru", "uz"]),
  closed("VA", "+39", ["it", "la"]),
  closed("VC", "+1784", ["en"]),
  closed("VE", "+58", ["es"]),
  closed("VG", "+1284", ["en"]),
  closed("VI", "+1340", ["en"]),
  closed("VN", "+84", ["vi"]),
  closed("VU", "+678", ["bi", "en", "fr"]),
  closed("WF", "+681", ["fr"]),
  closed("WS", "+685", ["en", "sm"]),
  closed("XK", "+383", ["sq", "sr"]),
  closed("YE", "+967", ["ar"]),
  closed("YT", "+262", ["fr"]),
  closed("ZA", "+27", ["af", "en", "nr", "nso", "st", "ss", "tn", "ts", "ve", "xh", "zu"]),
  closed("ZM", "+260", ["en"]),
  closed("ZW", "+263", [
    "bwg",
    "en",
    "kck",
    "khi",
    "ndc",
    "nd",
    "ny",
    "sn",
    "st",
    "toi",
    "tn",
    "ts",
    "ve",
    "xh",
    "zib",
  ]),
];

export const OPEN_COUNTRIES = COUNTRIES.filter(country => country.open);

export function countryOf(code: string): CountryEntry | null {
  return OPEN_COUNTRIES.find(country => country.code === code) ?? null;
}

/** The countries whose people send and get no private messages. */
export const NO_MESSAGES: readonly string[] = COUNTRIES.filter(country => country.noMessages).map(
  country => country.code,
);

/** Whether we text people there. Only then can a phone number from there be somebody's. */
export const textsReach = (country: CountryEntry): boolean => country.open && !country.emailOnly;

const openFirst = (a: CountryEntry, b: CountryEntry) => Number(b.open) - Number(a.open);
const IN_ENGLISH = [...COUNTRIES].sort(openFirst);

/** The countries by their names in `locale`, the open ones first. English keeps our own order among them, and another language has its own. */
export function countriesIn(locale: string): readonly CountryEntry[] {
  if (locale === "en") return IN_ENGLISH;
  const names = new Intl.DisplayNames([locale], { type: "region" });
  return COUNTRIES.map(country => ({ ...country, name: names.of(country.code) ?? country.name })).sort(
    (a, b) => openFirst(a, b) || a.name.localeCompare(b.name, locale),
  );
}

/** One country's name in `locale`. */
export const countryName = (code: string, locale: string) =>
  countriesIn(locale).find(country => country.code === code)?.name ?? code;

/** How old someone who lives there must be to make an account. */
export function minAgeIn(countryCode: string | null, regionCode: string | null): number {
  const country = COUNTRIES.find(({ code }) => code === countryCode);
  return country?.subdivisions?.find(({ code }) => code === regionCode)?.minAge ?? country?.minAge ?? MIN_AGE;
}

/** Where someone lives, as in "Ontario, Canada", as far as their account says. */
export function livesIn(countryCode: string | null, regionCode: string | null): string | null {
  const country = COUNTRIES.find(({ code }) => code === countryCode);
  return country
    ? [country.subdivisions?.find(({ code }) => code === regionCode)?.name, country.name].filter(Boolean).join(", ")
    : null;
}

/**
 * As `minAgeIn`, but for someone whose region isn't known, it is the highest that it could be. Someone whose country isn't known
 * is taken to live where under-18s can join: nobody younger could have joined from anywhere else.
 */
export function strictestAgeIn(countryCode: string | null, regionCode: string | null): number {
  const country = COUNTRIES.find(({ code }) => code === countryCode);
  const regions = (country ? [country] : COUNTRIES).flatMap(({ subdivisions }) => subdivisions ?? []);
  if (country && regions.some(({ code }) => code === regionCode)) return minAgeIn(countryCode, regionCode);
  return Math.max(country?.minAge ?? MIN_AGE, ...regions.map(({ minAge }) => minAge ?? MIN_AGE));
}

/** Whether the youngest age depends on the region, so sign-up asks for it before it keeps or texts anything. */
export function regionSetsAge(country: CountryEntry): boolean {
  return !!country.subdivisions?.some(({ minAge }) => minAge !== undefined);
}
