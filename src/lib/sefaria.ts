import axios from 'axios';
import { isValidRef, getHebrewBooksUrl, normalizeRef } from './tractates';

export { isValidRef, getHebrewBooksUrl };

export interface SefariaTextResponse {
  ref: string;
  heRef?: string;
  he: string[];
  text: string[]; // English translation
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
      return `<span dir="rtl" class="hebrew-term">${TRANSLITERATION_MAP[key]}</span>${punctuation}`;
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

  const boldMatch = textContent.match(/<(b|strong)>([\s\S]*?)<\/\1>/i);
  if (boldMatch && boldMatch.index !== undefined && boldMatch.index < 50) {
    const dh = boldMatch[2].replace(/<[^>]*>/g, '').trim();
    if (dh.length > 0 && dh.length < 200) {
      return dh;
    }
  }

  const cleanText = textContent.replace(/<[^>]*>/g, '').trim();
  const match = cleanText.match(/\.|–|:|וכו/);

  if (match && match.index !== undefined && match.index > 0) {
    if (match.index > 150) return '';
    const isVekul = cleanText.substring(match.index, match.index + 3) === 'וכו';
    const dh = cleanText.substring(0, match.index + (isVekul ? 3 : 0)).trim();
    if (dh.length > cleanText.length * 0.7) return '';
    return dh;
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
    .get<SefariaTextResponse>(
      `https://www.sefaria.org/api/texts/${encodeURIComponent(key)}?commentary=1&context=1`
    )
    .then((response) => {
      pageCache.set(key, response.data);
      inflightRequests.delete(key);
      return response.data;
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
