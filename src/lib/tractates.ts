export type SederName =
  | 'Zeraim (Seeds)'
  | 'Moed (Festivals)'
  | 'Nashim (Women)'
  | 'Nezikin (Damages)'
  | 'Kodashim (Holy Things)'
  | 'Tohorot (Purities)';

export interface TractateInfo {
  id: string; // Sefaria URL-friendly ID, e.g. Rosh_Hashanah
  en: string; // Display name, e.g. Rosh Hashanah
  he: string;
  seder: SederName;
  minDaf?: number; // Defaults to 2
  minSide?: 'a' | 'b'; // Defaults to 'a'
  maxDaf: number;
  hbId?: number;
  hasPerakim?: boolean; // false for tractates without Bavli chapter metadata in Sefaria
  aliases: string[];
}

export const TRACTATES: TractateInfo[] = [
  // Zeraim
  { id: 'Berakhot', en: 'Berakhot', he: 'ברכות', seder: 'Zeraim (Seeds)', maxDaf: 64, hbId: 1, aliases: ['ber', 'brachot', 'berachos'] },

  // Moed
  { id: 'Shabbat', en: 'Shabbat', he: 'שבת', seder: 'Moed (Festivals)', maxDaf: 157, hbId: 2, aliases: ['shab', 'shabbos'] },
  { id: 'Eruvin', en: 'Eruvin', he: 'עירובין', seder: 'Moed (Festivals)', maxDaf: 105, hbId: 3, aliases: ['eruv', 'eiruvin'] },
  { id: 'Pesachim', en: 'Pesachim', he: 'פסחים', seder: 'Moed (Festivals)', maxDaf: 121, hbId: 4, aliases: ['pes', 'pesach'] },
  { id: 'Yoma', en: 'Yoma', he: 'יומא', seder: 'Moed (Festivals)', maxDaf: 88, hbId: 6, aliases: ['yom'] },
  { id: 'Sukkah', en: 'Sukkah', he: 'סוכה', seder: 'Moed (Festivals)', maxDaf: 56, hbId: 7, aliases: ['suk', 'succah'] },
  { id: 'Beitzah', en: 'Beitzah', he: 'ביצה', seder: 'Moed (Festivals)', maxDaf: 40, hbId: 8, aliases: ['beitz', 'betzah'] },
  { id: 'Rosh_Hashanah', en: 'Rosh Hashanah', he: 'ראש השנה', seder: 'Moed (Festivals)', maxDaf: 35, hbId: 9, aliases: ['rh', 'rosh'] },
  { id: 'Taanit', en: 'Taanit', he: 'תענית', seder: 'Moed (Festivals)', maxDaf: 31, hbId: 10, aliases: ['taan', 'taanis'] },
  { id: 'Megillah', en: 'Megillah', he: 'מגילה', seder: 'Moed (Festivals)', maxDaf: 32, hbId: 11, aliases: ['meg'] },
  { id: 'Moed_Katan', en: 'Moed Katan', he: 'מועד קטן', seder: 'Moed (Festivals)', maxDaf: 29, hbId: 12, aliases: ['mk', 'moed'] },
  { id: 'Chagigah', en: 'Chagigah', he: 'חגיגה', seder: 'Moed (Festivals)', maxDaf: 27, hbId: 13, aliases: ['chag', 'hagigah'] },

  // Nashim
  { id: 'Yevamot', en: 'Yevamot', he: 'יבמות', seder: 'Nashim (Women)', maxDaf: 122, hbId: 14, aliases: ['yev', 'yevamos'] },
  { id: 'Ketubot', en: 'Ketubot', he: 'כתובות', seder: 'Nashim (Women)', maxDaf: 112, hbId: 15, aliases: ['ket', 'kesubos', 'ketubos'] },
  { id: 'Nedarim', en: 'Nedarim', he: 'נדרים', seder: 'Nashim (Women)', maxDaf: 91, hbId: 16, aliases: ['ned'] },
  { id: 'Nazir', en: 'Nazir', he: 'נזיר', seder: 'Nashim (Women)', maxDaf: 66, hbId: 17, aliases: ['naz'] },
  { id: 'Sotah', en: 'Sotah', he: 'סוטה', seder: 'Nashim (Women)', maxDaf: 49, hbId: 18, aliases: ['sot'] },
  { id: 'Gittin', en: 'Gittin', he: 'גיטין', seder: 'Nashim (Women)', maxDaf: 90, hbId: 19, aliases: ['git'] },
  { id: 'Kiddushin', en: 'Kiddushin', he: 'קידושין', seder: 'Nashim (Women)', maxDaf: 82, hbId: 20, aliases: ['kid', 'kidd'] },

  // Nezikin
  { id: 'Bava_Kamma', en: 'Bava Kamma', he: 'בבא קמא', seder: 'Nezikin (Damages)', maxDaf: 119, hbId: 21, aliases: ['bk', 'bava kamma', 'kama'] },
  { id: 'Bava_Metzia', en: 'Bava Metzia', he: 'בבא מציעא', seder: 'Nezikin (Damages)', maxDaf: 119, hbId: 22, aliases: ['bm', 'bava metzia', 'metzia'] },
  { id: 'Bava_Batra', en: 'Bava Batra', he: 'בבא בתרא', seder: 'Nezikin (Damages)', maxDaf: 176, hbId: 23, aliases: ['bb', 'bava batra', 'batra'] },
  { id: 'Sanhedrin', en: 'Sanhedrin', he: 'סנהדרין', seder: 'Nezikin (Damages)', maxDaf: 113, hbId: 24, aliases: ['san', 'sanh'] },
  { id: 'Makkot', en: 'Makkot', he: 'מכות', seder: 'Nezikin (Damages)', maxDaf: 24, hbId: 25, aliases: ['mak', 'makkos'] },
  { id: 'Shevuot', en: 'Shevuot', he: 'שבועות', seder: 'Nezikin (Damages)', maxDaf: 49, hbId: 26, aliases: ['shev', 'shevuos'] },
  { id: 'Avodah_Zarah', en: 'Avodah Zarah', he: 'עבודה זרה', seder: 'Nezikin (Damages)', maxDaf: 76, hbId: 27, aliases: ['az', 'avodah'] },
  { id: 'Horayot', en: 'Horayot', he: 'הוריות', seder: 'Nezikin (Damages)', maxDaf: 14, hbId: 28, aliases: ['hor'] },

  // Kodashim
  { id: 'Zevachim', en: 'Zevachim', he: 'זבחים', seder: 'Kodashim (Holy Things)', maxDaf: 120, hbId: 29, aliases: ['zev'] },
  { id: 'Menachot', en: 'Menachot', he: 'מנחות', seder: 'Kodashim (Holy Things)', maxDaf: 110, hbId: 30, aliases: ['men'] },
  { id: 'Chullin', en: 'Chullin', he: 'חולין', seder: 'Kodashim (Holy Things)', maxDaf: 142, hbId: 31, aliases: ['chul', 'hullin'] },
  { id: 'Bekhorot', en: 'Bekhorot', he: 'בכורות', seder: 'Kodashim (Holy Things)', maxDaf: 61, hbId: 32, aliases: ['bekh', 'bechorot'] },
  { id: 'Arakhin', en: 'Arakhin', he: 'ערכין', seder: 'Kodashim (Holy Things)', maxDaf: 34, hbId: 33, aliases: ['arak', 'arachin'] },
  { id: 'Temurah', en: 'Temurah', he: 'תמורה', seder: 'Kodashim (Holy Things)', maxDaf: 34, hbId: 34, aliases: ['tem'] },
  { id: 'Keritot', en: 'Keritot', he: 'כריתות', seder: 'Kodashim (Holy Things)', maxDaf: 28, hbId: 35, aliases: ['ker'] },
  { id: 'Meilah', en: 'Meilah', he: 'מעילה', seder: 'Kodashim (Holy Things)', maxDaf: 22, hbId: 36, aliases: ['mei'] },
  { id: 'Tamid', en: 'Tamid', he: 'תמיד', seder: 'Kodashim (Holy Things)', minDaf: 25, minSide: 'b', maxDaf: 33, hbId: 37, aliases: ['tam'] },

  // Tohorot
  { id: 'Niddah', en: 'Niddah', he: 'נידה', seder: 'Tohorot (Purities)', maxDaf: 73, hbId: 40, aliases: ['nid'] },
];

export const SEDER_ORDER: SederName[] = [
  'Zeraim (Seeds)',
  'Moed (Festivals)',
  'Nashim (Women)',
  'Nezikin (Damages)',
  'Kodashim (Holy Things)',
  'Tohorot (Purities)',
];

export function findTractate(query: string): TractateInfo | undefined {
  const normalized = query.trim().toLowerCase().replace(/_/g, ' ');
  if (!normalized) return undefined;

  // Exact match on en, id, he, or alias
  const exact = TRACTATES.find(
    (t) =>
      t.en.toLowerCase() === normalized ||
      t.id.toLowerCase() === normalized ||
      t.he === normalized ||
      t.aliases.some((a) => a === normalized)
  );
  if (exact) return exact;

  // Prefix match on en or aliases
  return TRACTATES.find(
    (t) =>
      t.en.toLowerCase().startsWith(normalized) ||
      t.aliases.some((a) => a.startsWith(normalized))
  );
}

export function normalizeRef(ref: string): string {
  return ref.trim().replace(/\./g, ' ').replace(/_/g, ' ').replace(/\s+/g, ' ');
}

function isWithinTractateBounds(tractate: TractateInfo, daf: number, side: 'a' | 'b'): boolean {
  const minDaf = tractate.minDaf ?? 2;
  const minSide = tractate.minSide ?? 'a';
  if (Number.isNaN(daf) || daf < minDaf || daf > tractate.maxDaf) return false;
  if (daf === minDaf && minSide === 'b' && side === 'a') return false;
  return true;
}

export function parseReferenceInput(
  input: string
): { ref: string; tractate: TractateInfo; daf: number; side: 'a' | 'b' } | null {
  const cleaned = normalizeRef(input);
  const match = cleaned.match(/^(.*?)\s+(\d+)\s*([ab])?$/i);
  if (!match) return null;

  const tractate = findTractate(match[1]);
  if (!tractate) return null;

  const daf = parseInt(match[2], 10);
  const defaultSide = daf === (tractate.minDaf ?? 2) ? (tractate.minSide ?? 'a') : 'a';
  const side = (match[3]?.toLowerCase() === 'b' ? 'b' : match[3]?.toLowerCase() === 'a' ? 'a' : defaultSide) as 'a' | 'b';

  if (!isWithinTractateBounds(tractate, daf, side)) {
    return null;
  }

  return {
    ref: `${tractate.en} ${daf}${side}`,
    tractate,
    daf,
    side,
  };
}

export function isValidRef(ref: string): boolean {
  const cleaned = normalizeRef(ref);
  const match = cleaned.match(/^(.*?)\s(\d+)([ab])$/i);
  if (!match) return false;
  const tractate = findTractate(match[1]);
  if (!tractate) return false;
  const daf = parseInt(match[2], 10);
  const side = match[3].toLowerCase() as 'a' | 'b';
  return isWithinTractateBounds(tractate, daf, side);
}

export function getAdjacentRef(ref: string, direction: 'prev' | 'next'): string | null {
  const parsed = parseReferenceInput(ref);
  if (!parsed) return null;

  const { tractate, daf, side } = parsed;
  const minDaf = tractate.minDaf ?? 2;
  const minSide = tractate.minSide ?? 'a';
  if (direction === 'prev') {
    if (side === 'b') {
      if (daf === minDaf && minSide === 'b') return null;
      return `${tractate.en} ${daf}a`;
    }
    if (daf > minDaf) return `${tractate.en} ${daf - 1}b`;
    return null;
  }

  if (side === 'a') return `${tractate.en} ${daf}b`;
  if (daf < tractate.maxDaf) return `${tractate.en} ${daf + 1}a`;
  return null;
}

export function getHebrewBooksUrl(ref: string): string | null {
  const parsed = parseReferenceInput(ref);
  if (!parsed || !parsed.tractate.hbId) return null;
  const dafParam = parsed.side === 'b' ? `${parsed.daf}b` : `${parsed.daf}`;
  return `https://hebrewbooks.org/shas.aspx?mesechta=${parsed.tractate.hbId}&daf=${dafParam}`;
}

const HEB_ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
const HEB_TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
const HEB_HUNDREDS = ['', 'ק', 'ר', 'ש', 'ת'];

export function toHebrewDaf(daf: number, side: 'a' | 'b'): string {
  if (daf <= 0 || daf > 499) return `${daf}${side}`;
  const hundreds = Math.floor(daf / 100);
  const rem = daf % 100;

  let letters = HEB_HUNDREDS[hundreds] || '';
  if (rem === 15) {
    letters += 'טו';
  } else if (rem === 16) {
    letters += 'טז';
  } else {
    letters += (HEB_TENS[Math.floor(rem / 10)] || '') + (HEB_ONES[rem % 10] || '');
  }

  const formatted =
    letters.length > 1
      ? `${letters.slice(0, -1)}״${letters.slice(-1)}`
      : letters;

  return `${formatted}${side === 'a' ? '.' : ':'}`;
}
