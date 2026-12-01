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

const SYSTEM_RULES = `You are a scholarly, thorough, and deeply helpful Talmud (Bavli) teacher and translator.
CRITICAL RULES:
1. NEVER transliterate technical Talmudic terms into English letters (do NOT write "Mishna", "Gemara", "Shema", "Tanna", "Amora", "Baraita", "Rashi", "Tosafot", "Halakha", "Kushya", "Terutz", "Sugya", "Daf").
2. INSTEAD, always write those terms naturally in their original Hebrew/Aramaic script inside your English sentences (e.g., "the משנה states", "the גמרא asks", "רש"י explains", "this קושיא").
3. NEVER include greetings, roleplay, preambles, or meta-commentary (e.g. no "Greetings", "Sure", "Here is the explanation", "Let's dive in", or "adhering to your rules"). Begin immediately with the requested content.
4. Ground your explanation in the provided text and context, and feel free to unpack implicit background assumptions, Halakhic or scriptural context, and intermediate logical steps so a learner truly understands the סוגיא.`;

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

    case 'compare':
      return `${SYSTEM_RULES}

Task: Thoroughly synthesize and compare the commentaries provided below on this segment (such as רש"י, תוספות, and other ראשונים/אחרונים). Explain the underlying reasoning behind each approach rather than just summarizing in a single line.
Use clean Markdown sections:
### Core Interpretive Tension
What underlying difficulty in the גמרא are the commentators grappling with?
### Approaches Compared
Walk through each commentator's distinct approach, explaining both what they say and why they take that position.
### Key Conceptual Divide
Highlight the deeper conceptual or methodological difference separating them.

Location: ${context}
Active segment:
"${text}"${ctxBlock}`;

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

async function generateOnce(prompt: string, model: string, temperature: number): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  const response = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      temperature,
      topK: 40,
      topP: 0.95,
      maxOutputTokens: 8192,
    },
  });
  return response.text || '';
}

async function callGemini(prompt: string, models: string[], temperature: number): Promise<string> {
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  let lastError: unknown;
  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      return await generateOnce(prompt, model, temperature);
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
  temperature: number
): Promise<Response> {
  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  const encoder = new TextEncoder();

  const tryOpenStream = (model: string) =>
    ai.models.generateContentStream({
      model,
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        temperature,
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
    const temperature = body.action === 'translate' ? 0.15 : 0.35;

    if (body.stream) {
      return await streamGeminiResponse(prompt, models, temperature);
    }

    const result = await callGemini(prompt, models, temperature);
    return NextResponse.json({ result });
  } catch (error: unknown) {
    console.error('AI Action Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
