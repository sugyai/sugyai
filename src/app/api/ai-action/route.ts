import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_REASONING_MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const GEMINI_FAST_MODEL = process.env.GEMINI_FAST_MODEL || 'gemini-3.5-flash-lite';
const GEMINI_FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite';

// Remember the last known working model per tier in memory so we don't pay repeated 404 round-trips
let cachedFastModel: string | null = null;
let cachedReasoningModel: string | null = null;

type AiActionType =
  | 'translate'
  | 'explain'
  | 'explain_commentary'
  | 'breakdown'
  | 'flowchart'
  | 'compare'
  | 'ask'
  | 'define';

interface SurroundingContext {
  prevSegments?: string[];
  nextSegments?: string[];
  rashiText?: string;
  commentariesSummary?: string;
  englishTranslation?: string;
}

interface SelectedCommentaryInput {
  title: string;
  ref: string;
  he: string;
  en?: string;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface AiRequestBody {
  action: AiActionType;
  text?: string;
  context?: string;
  surroundingContext?: SurroundingContext;
  selectedCommentaries?: SelectedCommentaryInput[];
  question?: string;
  term?: string;
  history?: ChatTurn[];
  stream?: boolean;
}

function getModelChain(action: AiActionType): { isFast: boolean; models: string[] } {
  const isFast = action === 'translate' || action === 'define';
  const cached = isFast ? cachedFastModel : cachedReasoningModel;
  const raw = isFast
    ? [cached, GEMINI_FAST_MODEL, GEMINI_REASONING_MODEL, GEMINI_FALLBACK_MODEL, 'gemini-2.5-flash-lite']
    : [cached, GEMINI_REASONING_MODEL, 'gemini-3.8-flash', GEMINI_FALLBACK_MODEL, 'gemini-2.5-flash-lite'];
  return {
    isFast,
    models: Array.from(new Set(raw.filter((m): m is string => Boolean(m)))),
  };
}

function getThinkingBudget(action: AiActionType): number {
  // Disable hidden thinking tokens so Flash starts streaming immediately and finishes fast
  if (action === 'compare' || action === 'flowchart') return 128;
  return 0;
}

const SYSTEM_RULES = `You are a scholarly, thorough, and deeply helpful Talmud (Bavli) teacher and translator.
CRITICAL RULES:
1. NEVER transliterate technical Talmudic terms into English letters (do NOT write "Mishna", "Gemara", "Shema", "Tanna", "Amora", "Baraita", "Rashi", "Tosafot", "Halakha", "Kushya", "Terutz", "Sugya", "Daf").
2. INSTEAD, always write those terms naturally in their original Hebrew/Aramaic script inside your English sentences (e.g., "the משנה states", "the גמרא asks", "רש"י explains", "this קושיא").
3. NEVER include greetings, roleplay, preambles, or meta-commentary (e.g. no "Greetings", "Sure", "Here is the explanation", "Let's dive in", or "adhering to your rules"). Begin immediately with the requested content.
4. For clean bidirectional (RTL/LTR) typography:
   - Keep inline Hebrew/Aramaic terms inside English sentences short (1–3 words, e.g., גמרא, טֻמְאַת מֵת, רַבִּי דּוֹסָא).
   - Whenever quoting a longer Hebrew/Aramaic clause or sentence (4+ words), place it on its own Markdown blockquote line (starting with "> ") rather than embedding it inline inside English parentheses.
   - Avoid wrapping Hebrew words directly in ASCII quotes next to "=" (e.g., write: וְטָהֵר, meaning טהר יומא — rather than "וְטָהֵר" = טהר יומא).
5. Ground your explanation in the provided text and context, and unpack implicit background assumptions, scriptural context, and intermediate logical steps so a learner truly understands the סוגיא.`;

function formatSurroundingBlock(surrounding?: SurroundingContext): string {
  if (!surrounding) return '';
  const parts: string[] = [];

  if (surrounding.prevSegments?.length) {
    parts.push(`Preceding segment(s) on the דף:\n${surrounding.prevSegments.join('\n')}`);
  }
  if (surrounding.nextSegments?.length) {
    parts.push(`Following segment(s) on the דף:\n${surrounding.nextSegments.join('\n')}`);
  }
  if (surrounding.englishTranslation) {
    parts.push(`Reference Sefaria English:\n${surrounding.englishTranslation}`);
  }
  if (surrounding.rashiText) {
    parts.push(`רש"י on this segment:\n${surrounding.rashiText}`);
  }
  if (surrounding.commentariesSummary) {
    parts.push(`Key commentaries on this segment:\n${surrounding.commentariesSummary}`);
  }

  return parts.length ? `\n\n--- SURROUNDING STUDY CONTEXT ---\n${parts.join('\n\n')}` : '';
}

function formatSelectedCommentaries(items?: SelectedCommentaryInput[]): string {
  if (!items || items.length === 0) return '';
  return (
    '\n\n--- SELECTED COMMENTARIES TO COMPARE ---\n' +
    items
      .map((c, idx) => {
        const enLine = c.en ? `\nSefaria English: ${c.en.slice(0, 700)}` : '';
        return `${idx + 1}. ${c.title} (${c.ref})\nHebrew/Aramaic: ${c.he.slice(0, 1200)}${enLine}`;
      })
      .join('\n\n')
  );
}

function buildPrompt(body: AiRequestBody): string | null {
  const {
    action,
    text = '',
    context = 'Talmudic text',
    surroundingContext,
    selectedCommentaries,
    question,
    term,
    history,
  } = body;
  const ctxBlock = formatSurroundingBlock(surroundingContext);

  switch (action) {
    case 'translate':
      return `${SYSTEM_RULES}

Task: Translate the following Talmudic commentary or text (Hebrew/Aramaic) into clear, modern English.
- Provide a COMPLETE and exhaustive translation without omitting any clause.
- Maintain logical flow and clarify elliptical Aramaic/Hebrew phrasing smoothly in brackets when helpful.
- Output ONLY the translated text itself. Do NOT add any title, heading, label (such as "Translation of רש"י:"), greeting, preamble, or closing note.

Location / Source: ${context}
Text to translate:
"${text}"${ctxBlock}`;

    case 'explain':
      return `${SYSTEM_RULES}

Task: Write a rich, clear, teacher-level study guide explaining the active segment within the flow of the broader סוגיא. Do not be terse—take the space needed to make every implicit assumption and logical leap crystal clear.
Use clean Markdown headings:
### Core Point & Context
Explain what this segment is doing in the גמרא and how it connects to the preceding and following lines.
### Step-by-Step Walkthrough
Walk through the reasoning carefully: who is speaking, what background law or verse is being assumed, why the question or proof works, and any subtle distinctions being made.
### Key Terms & Nuances
Explain the pivotal Hebrew/Aramaic phrases in this line and how they carry the argument forward.

Location: ${context}
Active segment:
"${text}"${ctxBlock}`;

    case 'explain_commentary':
      return `${SYSTEM_RULES}

Task: Write a thorough, helpful study explanation of this Talmudic commentary in the context of the גמרא segment it addresses. Unpack all elliptical phrasing, unspoken assumptions, and logical steps so a student can follow the commentator effortlessly.
Use clean Markdown headings:
### What Prompted This Comment
Explain the exact textual nuance, ambiguity, or difficulty in the גמרא that bothered the commentator.
### Detailed Walkthrough
Walk through the commentator's argument step by step, filling in any assumed background, verses, or related principles.
### Why It Matters to the סוגיא
Explain how this commentary sharpens or reshapes our reading of the גמרא.

Commentary Source: ${context}
Commentary text:
"${text}"${ctxBlock}`;

    case 'breakdown':
      return `${SYSTEM_RULES}

Task: Map the full שקלא וטריא (argument structure) of this segment and its surrounding context in generous, clear detail so a learner can trace every move:
### 1. Opening Question / Premise (קושיא / מימרא)
### 2. Logical Steps, Assumptions & Evidence (ראיה / סברא)
### 3. Resolution or Remaining Tension (תירוץ / תיובתא)
### 4. Conceptual & Practical Takeaway

Location: ${context}
Active segment:
"${text}"${ctxBlock}`;

    case 'flowchart':
      return `${SYSTEM_RULES}

Task: Generate a visual flowchart of the סוגיא and שקלא וטריא around the active segment as valid JSON matching this EXACT TypeScript schema:
{
  "title": "Short descriptive title of this argument",
  "summary": "1-2 sentence overview of the logical arc",
  "nodes": [
    {
      "id": "n1",
      "type": "mishnah" | "question" | "answer" | "proof" | "refutation" | "conclusion",
      "hebrewLabel": "e.g. משנה / קושיא / תירוץ / ראיה / פירכא / מסקנה",
      "title": "Short scannable node heading (4-8 words)",
      "summary": "1-2 clear sentences for the card",
      "detail": "Richer 2-4 sentence explanation when the user clicks to expand this step"
    }
  ],
  "edges": [
    { "from": "n1", "to": "n2", "label": "optional short transition label like 'Challenges' or 'Option A'" }
  ]
}
Guidelines:
- Include 4 to 7 well-structured nodes capturing the actual back-and-forth flow (branch into 2 paths when the גמרא presents multiple answers or opinions).
- Return ONLY raw JSON, no markdown code fences.

Location: ${context}
Active segment:
"${text}"${ctxBlock}`;

    case 'compare': {
      const selectedBlock = formatSelectedCommentaries(selectedCommentaries);
      const selectedNames = selectedCommentaries?.map((c) => c.title).join(', ');
      return `${SYSTEM_RULES}

Task: Compare and analyze the following selected commentaries${selectedNames ? ` (${selectedNames})` : ''} on this segment of the גמרא.
CRITICAL: Do NOT force a fake disagreement if they are not actually arguing! Explicitly assess whether they are in direct dispute, offering complementary explanations of different textual points, or operating on different conceptual layers.
Use clean Markdown headings:
### Do They Actually Disagree?
State clearly up front whether these commentators are arguing with one another, agreeing, or addressing different questions/layers in the text.
### Each Commentator's Approach
Walk through each selected commentator's position clearly, explaining what textual nuance they focus on and why.
### Analysis of the Dispute (or Complementarity)
If they disagree, pinpoint the exact conceptual or Halakhic root of their argument. If they do not disagree, explain how their insights fit together to enrich the סוגיא.

Location: ${context}
Active segment:
"${text}"${ctxBlock}${selectedBlock}`;
    }

    case 'define':
      return `${SYSTEM_RULES}

Task: Explain the Aramaic/Hebrew word or phrase "${term || text}" clearly and helpfully as used in this Talmudic line, covering:
- **Literal meaning & root**
- **Logical role in a סוגיא** (how the גמרא typically deploys this phrase)
- **How it functions right here** in the active segment

Location: ${context}
Full segment for context:
"${text}"`;

    case 'ask': {
      const historyBlock =
        history && history.length > 0
          ? `\n\n--- PRIOR CHAVRUTA EXCHANGE ---\n${history
              .slice(-6)
              .map((m) => `${m.role === 'user' ? 'Student' : 'Chavruta'}: ${m.content}`)
              .join('\n\n')}`
          : '';
      return `${SYSTEM_RULES}

Task: Give a thorough, thoughtful, well-explained answer to the user's question grounded in the active segment and context. Cite the relevant words from the text, walk through any subtle logic or background assumptions, and do not include any greeting or preamble.

Location: ${context}
Active segment:
"${text}"${ctxBlock}${historyBlock}

Student's question:
"${question || ''}"`;
    }

    default:
      return null;
  }
}

function shouldFallback(error: unknown): boolean {
  const err = error as { message?: string };
  const msg = err?.message?.toLowerCase() || '';
  return (
    msg.includes('not found') ||
    msg.includes('404') ||
    msg.includes('busy') ||
    msg.includes('503') ||
    msg.includes('overloaded') ||
    msg.includes('429')
  );
}

function isThinkingConfigError(error: unknown): boolean {
  const err = error as { message?: string };
  const msg = err?.message?.toLowerCase() || '';
  return (
    msg.includes('thinking') ||
    msg.includes('invalid_argument') ||
    msg.includes('invalid argument') ||
    msg.includes('"code":400') ||
    msg.includes('"code": 400')
  );
}

function buildConfig(temperature: number, thinkingBudget: number, jsonMode: boolean, includeThinking: boolean) {
  return {
    temperature,
    topK: 40,
    topP: 0.95,
    maxOutputTokens: 8192,
    ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    ...(includeThinking ? { thinkingConfig: { thinkingBudget } } : {}),
  };
}

async function generateOnce(
  prompt: string,
  model: string,
  temperature: number,
  thinkingBudget: number,
  jsonMode: boolean
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  try {
    const response = await ai.models.generateContent({
      model,
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: buildConfig(temperature, thinkingBudget, jsonMode, true),
    });
    return response.text || '';
  } catch (err) {
    if (isThinkingConfigError(err)) {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: buildConfig(temperature, thinkingBudget, jsonMode, false),
      });
      return response.text || '';
    }
    throw err;
  }
}

async function callGemini(
  prompt: string,
  models: string[],
  isFast: boolean,
  temperature: number,
  thinkingBudget: number,
  jsonMode = false
): Promise<string> {
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  let lastError: unknown;
  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      const text = await generateOnce(prompt, model, temperature, thinkingBudget, jsonMode);
      if (isFast) cachedFastModel = model;
      else cachedReasoningModel = model;
      return text;
    } catch (error) {
      lastError = error;
      console.warn(`[AI] Model ${model} failed:`, error);
      if (!shouldFallback(error) || i === models.length - 1) {
        throw error;
      }
    }
  }
  throw lastError;
}

async function streamGeminiResponse(
  prompt: string,
  models: string[],
  isFast: boolean,
  temperature: number,
  thinkingBudget: number
): Promise<Response> {
  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  const encoder = new TextEncoder();

  const tryOpenStream = async (model: string) => {
    try {
      return await ai.models.generateContentStream({
        model,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: buildConfig(temperature, thinkingBudget, false, true),
      });
    } catch (err) {
      if (isThinkingConfigError(err)) {
        return await ai.models.generateContentStream({
          model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: buildConfig(temperature, thinkingBudget, false, false),
        });
      }
      throw err;
    }
  };

  let streamIterable: Awaited<ReturnType<typeof tryOpenStream>> | null = null;
  let lastError: unknown;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      streamIterable = await tryOpenStream(model);
      if (isFast) cachedFastModel = model;
      else cachedReasoningModel = model;
      break;
    } catch (error) {
      lastError = error;
      console.warn(`[AI] Stream model ${model} failed:`, error);
      if (!shouldFallback(error) || i === models.length - 1) {
        throw error;
      }
    }
  }

  if (!streamIterable) {
    throw lastError instanceof Error ? lastError : new Error('No available Gemini model');
  }

  const activeStream = streamIterable;
  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of activeStream) {
          const text = chunk.text || '';
          if (text) {
            controller.enqueue(encoder.encode(text));
          }
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as AiRequestBody;
    const prompt = buildPrompt(body);

    if (!prompt) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    if (!GEMINI_API_KEY) {
      const msg = '[KEY REQUIRED] Please configure GEMINI_API_KEY in your .env file to use AI features.';
      if (body.stream) {
        return new Response(msg, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
      return NextResponse.json({ result: msg });
    }

    const { isFast, models } = getModelChain(body.action);
    const temperature = body.action === 'translate' || body.action === 'flowchart' ? 0.15 : 0.35;
    const thinkingBudget = getThinkingBudget(body.action);

    if (body.action === 'flowchart') {
      const raw = await callGemini(prompt, models, isFast, temperature, thinkingBudget, true);
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const flowchart = JSON.parse(cleaned);
      return NextResponse.json({ flowchart });
    }

    if (body.stream) {
      return await streamGeminiResponse(prompt, models, isFast, temperature, thinkingBudget);
    }

    const result = await callGemini(prompt, models, isFast, temperature, thinkingBudget, false);
    return NextResponse.json({ result });
  } catch (error: unknown) {
    console.error('AI Action Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
