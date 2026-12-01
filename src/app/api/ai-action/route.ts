import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_REASONING_MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const GEMINI_FAST_MODEL = process.env.GEMINI_FAST_MODEL || 'gemini-3.5-flash-lite';
const GEMINI_FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite';

function getModelChain(action: AiActionType): string[] {
  const isFast = action === 'translate' || action === 'define';
  const raw = isFast
    ? [GEMINI_FAST_MODEL, GEMINI_REASONING_MODEL, GEMINI_FALLBACK_MODEL, 'gemini-2.5-flash-lite']
    : [GEMINI_REASONING_MODEL, 'gemini-3.8-flash', GEMINI_FALLBACK_MODEL, 'gemini-2.5-flash-lite'];
  return Array.from(new Set(raw.filter(Boolean)));
}

type AiActionType = 'translate' | 'explain' | 'explain_commentary' | 'breakdown' | 'compare' | 'ask' | 'define';

interface SurroundingContext {
  prevSegments?: string[];
  nextSegments?: string[];
  rashiText?: string;
  commentariesSummary?: string;
  englishTranslation?: string;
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
  question?: string;
  term?: string;
  history?: ChatTurn[];
  stream?: boolean;
}

const SYSTEM_RULES = `You are a concise, scholarly Talmud (Bavli) translator and commentator.
CRITICAL RULES:
1. NEVER transliterate technical Talmudic terms into English letters (do NOT write "Mishna", "Gemara", "Shema", "Tanna", "Amora", "Baraita", "Rashi", "Tosafot", "Halakha", "Kushya", "Terutz", "Sugya", "Daf").
2. INSTEAD, always write those terms naturally in their original Hebrew/Aramaic script inside your English sentences (e.g., "the משנה states", "the גמרא asks", "רש"י explains", "this קושיא").
3. NEVER include greetings, roleplay, preambles, or meta-commentary (e.g. no "Greetings", "Sure", "Here is the translation", "Let's dive in", or "adhering to your rules"). Begin immediately with the requested content.
4. Be accurate and grounded directly in the provided text and context.`;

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

function buildPrompt(body: AiRequestBody): string | null {
  const { action, text = '', context = 'Talmudic text', surroundingContext, question, term, history } = body;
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

Task: Provide a clear, deeply insightful explanation of the active segment in context of the broader סוגיא.
Use clean Markdown headings:
### Core Point
One concise sentence summarizing what this segment accomplishes in the גמרא.
### Step-by-Step Reasoning
Unpack who is speaking, what problem or claim is raised, and how it connects to the preceding/following lines.
### Key Terms & Nuances
Briefly highlight 2–4 pivotal Hebrew/Aramaic terms in this line.

Location: ${context}
Active segment:
"${text}"${ctxBlock}`;

    case 'explain_commentary':
      return `${SYSTEM_RULES}

Task: Explain this Talmudic commentary clearly in the context of the גמרא segment it is commenting on.
Use clean Markdown headings:
### Why This Comment Is Needed
What ambiguity, question, or textual nuance in the גמרא prompted this commentary?
### Step-by-Step Explanation
Unpack the commentator's reasoning clearly and thoroughly.
### Key Takeaway
One concise sentence summarizing how this insight affects our understanding of the סוגיא.

Commentary Source: ${context}
Commentary text:
"${text}"${ctxBlock}`;

    case 'breakdown':
      return `${SYSTEM_RULES}

Task: Map the logical שקלא וטריא (argument structure) of this segment and its immediate context using clean Markdown sections:
### 1. Opening Question / Premise (קושיא / מימרא)
### 2. Logical Steps & Evidence (ראיה / סברא)
### 3. Resolution or Remaining Tension (תירוץ / תיובתא)
### 4. Practical / Conceptual Takeaway

Location: ${context}
Active segment:
"${text}"${ctxBlock}`;

    case 'compare':
      return `${SYSTEM_RULES}

Task: Synthesize and compare the commentaries provided below on this segment (such as רש"י, תוספות, and other ראשונים/אחרונים).
Use clean Markdown sections:
### Core Interpretive Tension
What difficulty in the גמרא are the commentators addressing?
### Approaches Compared
Compare each commentator's distinct approach concisely.
### Summary Difference
One sharp sentence capturing how they differ.

Location: ${context}
Active segment:
"${text}"${ctxBlock}`;

    case 'define':
      return `${SYSTEM_RULES}

Task: Give a crisp, high-signal explanation of the Aramaic/Hebrew word or phrase "${term || text}" as used in this Talmudic line.
Keep it concise (under 140 words) with:
- **Literal meaning**
- **Logical role in a סוגיא** (e.g., introducing a proof, objection, or distinction)
- **How it reads right here**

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

Task: Directly answer the user's question grounded in the active segment and context. Be thorough, cite the relevant words from the text, and do not include any greeting or preamble.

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

async function generateOnce(prompt: string, model: string): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  const response = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      temperature: 0.15,
      topK: 40,
      topP: 0.95,
      maxOutputTokens: 8192,
    },
  });
  return response.text || '';
}

async function callGemini(prompt: string, models: string[]): Promise<string> {
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  let lastError: unknown;
  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      return await generateOnce(prompt, model);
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

async function streamGeminiResponse(prompt: string, models: string[]): Promise<Response> {
  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  const encoder = new TextEncoder();

  const tryOpenStream = (model: string) =>
    ai.models.generateContentStream({
      model,
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        temperature: 0.15,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 8192,
      },
    });

  let streamIterable: Awaited<ReturnType<typeof tryOpenStream>> | null = null;
  let lastError: unknown;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      streamIterable = await tryOpenStream(model);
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

    const models = getModelChain(body.action);

    if (body.stream) {
      return await streamGeminiResponse(prompt, models);
    }

    const result = await callGemini(prompt, models);
    return NextResponse.json({ result });
  } catch (error: unknown) {
    console.error('AI Action Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
