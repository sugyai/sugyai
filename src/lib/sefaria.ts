import axios from 'axios';
import { isValidRef, getHebrewBooksUrl, normalizeRef } from './tractates';

export { isValidRef, getHebrewBooksUrl };

export interface SefariaTextResponse {
  ref: string;
  heRef?: string;
  he: string[];
  text: string[]; // English translation
  versionTitle?: string;
  heVersionTitle?: string;
  license?: string;
  heLicense?: string;
  versionSource?: string;
  heVersionSource?: string;
  commentary?: SefariaCommentary[];
}

export interface SefariaCommentary {
  ref: string;
  he: string;
  text: string;
  index_title: string;
  collectiveTitle?: string | { en: string; he: string };
  category: string;
  author?: string;
  compDate?: [number, number];
  commentaryNum?: number;
  anchor?: string;
  anchorRef?: string;
  anchorRefExpanded?: string[];
  versionTitle?: string;
  heVersionTitle?: string;
  license?: string;
  heLicense?: string;
}

export function getLicenseUrl(license?: string): string | null {
  if (!license) return null;
  const norm = license.trim().toLowerCase();
  if (norm === 'cc-by-nc') return 'https://creativecommons.org/licenses/by-nc/4.0/';
  if (norm === 'cc-by') return 'https://creativecommons.org/licenses/by/4.0/';
  if (norm === 'cc-by-sa') return 'https://creativecommons.org/licenses/by-sa/4.0/';
  if (norm === 'cc-by-nc-sa') return 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
  if (norm === 'cc0') return 'https://creativecommons.org/publicdomain/zero/1.0/';
  if (norm === 'public domain') return 'https://creativecommons.org/publicdomain/mark/1.0/';
  return null;
}

export function getSefariaPageUrl(ref: string): string {
  return `https://www.sefaria.org/${encodeURIComponent(ref.trim().replace(/\s+/g, '.'))}`;
}

export interface TractatePerek {
  number: number;
  enTitle: string;
  heTitle: string;
  startDaf: number;
  startSide: 'a' | 'b';
  startSegmentIndex: number;
  endDaf: number;
  endSide: 'a' | 'b';
  startRef: string;
}

interface SefariaChapterTitle {
  lang?: string;
  primary?: boolean;
  text?: string;
}

interface SefariaChapterNode {
  title?: string;
  heTitle?: string;
  titles?: SefariaChapterTitle[];
  wholeRef?: string;
}

const perakimCache = new Map<string, TractatePerek[]>();

function parseWholeRefBounds(
  wholeRef: string
): {
  tractate: string;
  startDaf: number;
  startSide: 'a' | 'b';
  startSeg: number;
  endDaf: number;
  endSide: 'a' | 'b';
} | null {
  // Matches e.g. "Bava Metzia 21a:7-33b:6" or "Berakhot 2a-13a"
  const match = wholeRef.match(
    /^(.*?)\s+(\d+)([ab])(?::(\d+))?(?:-(\d+)([ab])(?::\d+)?)?$/i
  );
  if (!match) return null;
  const tractate = match[1].trim();
  const startDaf = parseInt(match[2], 10);
  const startSide = match[3].toLowerCase() as 'a' | 'b';
  const startSeg = match[4] ? Math.max(0, parseInt(match[4], 10) - 1) : 0;
  const endDaf = match[5] ? parseInt(match[5], 10) : startDaf;
  const endSide = (match[6]?.toLowerCase() || startSide) as 'a' | 'b';
  return { tractate, startDaf, startSide, startSeg, endDaf, endSide };
}

export async function fetchTractatePerakim(tractateId: string): Promise<TractatePerek[]> {
  const cached = perakimCache.get(tractateId);
  if (cached) return cached;

  try {
    const response = await axios.get<{
      alt_structs?: { Chapters?: { nodes?: SefariaChapterNode[] } };
    }>(`https://www.sefaria.org/api/v2/raw/index/${encodeURIComponent(tractateId)}`);

    const nodes = response.data?.alt_structs?.Chapters?.nodes || [];
    const parsed: TractatePerek[] = [];

    nodes.forEach((node, idx) => {
      if (!node.wholeRef) return;
      const bounds = parseWholeRefBounds(node.wholeRef);
      if (!bounds) return;

      const rawEn =
        node.titles?.find((t) => t.lang === 'en' && t.primary)?.text ||
        node.title ||
        `Chapter ${idx + 1}`;
      const cleanEn = rawEn.replace(/^Chapter\s+\d+\s*[;:\-–]\s*/i, '').trim() || rawEn;
      const heTitle =
        node.titles?.find((t) => t.lang === 'he' && t.primary)?.text ||
        node.heTitle ||
        '';

      parsed.push({
        number: idx + 1,
        enTitle: cleanEn,
        heTitle: heTitle.trim(),
        startDaf: bounds.startDaf,
        startSide: bounds.startSide,
        startSegmentIndex: bounds.startSeg,
        endDaf: bounds.endDaf,
        endSide: bounds.endSide,
        startRef: `${bounds.tractate} ${bounds.startDaf}${bounds.startSide}`,
      });
    });

    perakimCache.set(tractateId, parsed);
    return parsed;
  } catch {
    perakimCache.set(tractateId, []);
    return [];
  }
}

export type CommentaryCategory = 'rashi' | 'tosafot' | 'rishonim' | 'acharonim' | 'other';

const TRANSLITERATION_MAP: Record<string, string> = {
  Shema: 'שמע',
  Mishna: 'משנה',
  Mishnah: 'משנה',
  Gemara: 'גמרא',
  teruma: 'תרומה',
  terumah: 'תרומה',
  halakha: 'הלכה',
  halakhah: 'הלכה',
  mitzvah: 'מצווה',
  mitzvot: 'מצוות',
  Berakhot: 'ברכות',
  tanna: 'תנא',
  baraita: 'ברייתא',
  beshokhbekha: 'בשכבך',
  'Amora’im': 'אמוראים',
  'Tanna’im': 'תנאים',
  tefillin: 'תפילין',
  tzitzit: 'ציצית',
  mezuzah: 'מזוזה',
  shabbat: 'שבת',
  'beit midrash': 'בית מדרש',
};

export function deTransliterate(input: string | string[]): string {
  if (!input) return '';
  let text = Array.isArray(input) ? input.join(' ') : String(input);

  text = text.replace(/<i>([^<]+)<\/i>/g, (match, word: string) => {
    const cleanWord = word.replace(/[.,;?!]$/, '').trim();
    const punctuation = word.slice(word.lastIndexOf(cleanWord) + cleanWord.length);
    const key = Object.keys(TRANSLITERATION_MAP).find(
      (k) => k.toLowerCase() === cleanWord.toLowerCase()
    );
    if (key) {
      return `\u200E<bdi dir="rtl" class="hebrew-term">${TRANSLITERATION_MAP[key]}</bdi>\u200E${punctuation}`;
    }
    return match;
  });

  return text;
}

export function stripHtml(input: string | string[]): string {
  if (!input) return '';
  const text = Array.isArray(input) ? input.join(' ') : String(input);
  return text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function extractDivreiHamaschil(he: string | string[]): string {
  if (!he) return '';
  const textContent = Array.isArray(he) ? he.join(' ') : String(he);

  // 1. Bold tags near the start (common in Sefaria for Rashash, Ritva, Ramban, Chatam Sofer, etc.)
  const boldMatch = textContent.match(/<(b|strong)>([\s\S]*?)<\/\1>/i);
  if (boldMatch && boldMatch.index !== undefined && boldMatch.index < 60) {
    const dh = boldMatch[2].replace(/<[^>]*>/g, '').trim();
    if (dh.length > 0 && dh.length < 200) {
      return dh;
    }
  }

  const cleanText = textContent.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

  // 2. Explicit dash separator (ASCII hyphen " - ", en-dash "–", em-dash "—") — standard in Rashi & Tosafot
  const dashMatch = cleanText.match(/\s+[-–—]\s+|–|—/);
  if (dashMatch && dashMatch.index !== undefined && dashMatch.index > 0 && dashMatch.index <= 160) {
    const dh = cleanText.substring(0, dashMatch.index).trim();
    if (dh.length > 0 && dh.length <= cleanText.length * 0.85) {
      return dh;
    }
  }

  // 3. Explicit "ד"ה" or "ד״ה" marker anywhere in the text (e.g., Piskei Tosafot)
  const explicitDhMatch = cleanText.match(/(?:ד["״]ה\s+[^.:–—]{2,100})/);
  if (explicitDhMatch) {
    return explicitDhMatch[0].trim();
  }

  // 4. Period, colon, or "וכו'" / "כו'" separator near the start
  const punctMatch = cleanText.match(/\.|:|וכו['׳]?|\sכו['׳]/);
  if (punctMatch && punctMatch.index !== undefined && punctMatch.index > 0 && punctMatch.index <= 150) {
    const token = punctMatch[0];
    const includeToken = token.includes('כו');
    const dh = cleanText
      .substring(0, punctMatch.index + (includeToken ? token.length : 0))
      .trim();
    if (dh.length > 0 && dh.length <= cleanText.length * 0.75) {
      return dh;
    }
  }

  return '';
}

export function isDirectPageCommentary(comm: SefariaCommentary): boolean {
  return comm.category === 'Commentary';
}

export function getCommentarySegmentIndex(comm: SefariaCommentary): number | null {
  const source = comm.anchorRef || comm.anchor;
  if (!source) return null;
  const match = source.match(/:(\d+)(?:-\d+)?$/);
  if (!match) return null;
  const num = parseInt(match[1], 10);
  return Number.isNaN(num) || num < 1 ? null : num - 1;
}

export function getCommentaryTitle(comm: SefariaCommentary): string {
  if (comm.collectiveTitle) {
    return typeof comm.collectiveTitle === 'string'
      ? comm.collectiveTitle
      : comm.collectiveTitle.en;
  }
  return comm.index_title.split(' on ')[0];
}

export function classifyCommentary(comm: SefariaCommentary): CommentaryCategory {
  const title = getCommentaryTitle(comm).trim().toLowerCase();
  if (comm.category === 'Commentary') {
    if (title === 'rashi') return 'rashi';
    if (title === 'tosafot') return 'tosafot';
  }
  if (comm.compDate && comm.compDate[0] < 1500) return 'rishonim';
  if (comm.compDate && comm.compDate[0] >= 1500) return 'acharonim';
  return 'other';
}

const pageCache = new Map<string, SefariaTextResponse>();
const inflightRequests = new Map<string, Promise<SefariaTextResponse>>();

export async function getTalmudText(ref: string): Promise<SefariaTextResponse> {
  const key = normalizeRef(ref);
  const cached = pageCache.get(key);
  if (cached) return cached;

  const existing = inflightRequests.get(key);
  if (existing) return existing;

  const request = axios
    .get<SefariaTextResponse & { error?: string }>(
      `https://www.sefaria.org/api/texts/${encodeURIComponent(key)}?commentary=1&context=1`
    )
    .then((response) => {
      const payload = response.data;
      if (!payload || payload.error || !payload.ref || !Array.isArray(payload.he)) {
        inflightRequests.delete(key);
        throw new Error(payload?.error || `No Talmud text found for "${key}".`);
      }
      pageCache.set(key, payload);
      inflightRequests.delete(key);
      return payload;
    })
    .catch((err) => {
      inflightRequests.delete(key);
      throw err;
    });

  inflightRequests.set(key, request);
  return request;
}

export function prefetchTalmudText(ref: string | null): void {
  if (!ref) return;
  const key = normalizeRef(ref);
  if (pageCache.has(key) || inflightRequests.has(key)) return;
  void getTalmudText(key).catch(() => {
    // Silent background prefetch
  });
}

interface SefariaCalendarItem {
  title?: { en?: string };
  ref?: string;
  url?: string;
}

export async function fetchDafYomiRef(): Promise<string | null> {
  try {
    const response = await axios.get<{ calendar_items?: SefariaCalendarItem[] }>(
      'https://www.sefaria.org/api/calendars'
    );
    const items = response.data.calendar_items || [];
    const dafYomi = items.find((item) => item.title?.en?.toLowerCase() === 'daf yomi');
    if (!dafYomi?.ref) return null;
    const normalized = normalizeRef(dafYomi.ref);
    // Daf Yomi ref might be "Berakhot 2" -> default to 2a if side omitted
    if (/^\D+\s+\d+$/.test(normalized)) {
      return `${normalized}a`;
    }
    return normalized;
  } catch {
    return null;
  }
}
