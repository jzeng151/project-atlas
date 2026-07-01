import type { AssessmentItemType } from '../model/types';

/**
 * The narrow LLM slice: one generate-questions call via OpenRouter, nothing
 * more. Drafts always land behind the approval gate — nothing an LLM writes
 * can assess the user until explicitly approved.
 */

export interface DraftQuestion {
  type: AssessmentItemType;
  prompt: string;
  answer: string;
  /** Multiple-choice options (quiz only); must contain the answer. */
  options?: string[];
}

const KEY_STORAGE = 'atlas.openrouter.key';
const MODEL_STORAGE = 'atlas.openrouter.model';
export const DEFAULT_MODEL = 'anthropic/claude-haiku-4.5';

export function getApiKey(): string | null {
  return localStorage.getItem(KEY_STORAGE) ?? import.meta.env.VITE_OPENROUTER_API_KEY ?? null;
}

export function setApiKey(key: string): void {
  if (key) localStorage.setItem(KEY_STORAGE, key);
  else localStorage.removeItem(KEY_STORAGE);
}

export function getModel(): string {
  return localStorage.getItem(MODEL_STORAGE) ?? DEFAULT_MODEL;
}

export function setModel(model: string): void {
  if (model && model !== DEFAULT_MODEL) localStorage.setItem(MODEL_STORAGE, model);
  else localStorage.removeItem(MODEL_STORAGE);
}

const SYSTEM_PROMPT = `You write assessment items for a personal knowledge tool. Given a topic, produce a JSON object {"questions": [...]} and nothing else. Each question is either {"type":"flashcard","prompt":...,"answer":...} or {"type":"quiz","prompt":...,"answer":...,"options":[four strings, one of which is exactly the answer]}. Questions must test real understanding of the topic — no trivia about wording, no questions answerable from the prompt itself. Mix difficulties. Keep prompts and answers concise.`;

export function buildUserPrompt(
  body: { title: string; description: string; notes: string },
  count: number,
): string {
  const notes = body.notes.slice(0, 4000); // keep the call thin
  return [
    `Topic: ${body.title}`,
    body.description && `Description: ${body.description}`,
    notes && `My notes:\n${notes}`,
    `Write ${count} questions (mix flashcard and quiz).`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** Parse + validate a model response into safe drafts. Exported for tests. */
export function parseDraftResponse(text: string): DraftQuestion[] {
  // Models sometimes fence the JSON despite instructions.
  const cleaned = text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('Model response contained no JSON object');
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw new Error('Model response was not valid JSON');
  }
  const questions = (parsed as { questions?: unknown }).questions;
  if (!Array.isArray(questions)) throw new Error('Model response had no "questions" array');

  const drafts: DraftQuestion[] = [];
  for (const q of questions) {
    if (typeof q !== 'object' || q === null) continue;
    const { type, prompt, answer, options } = q as Record<string, unknown>;
    if (typeof prompt !== 'string' || !prompt.trim() || typeof answer !== 'string' || !answer.trim()) continue;
    if (type === 'flashcard') {
      drafts.push({ type, prompt: prompt.trim(), answer: answer.trim() });
    } else if (type === 'quiz') {
      if (!Array.isArray(options) || options.length < 2) continue;
      const opts = options.filter((o): o is string => typeof o === 'string' && o.trim().length > 0).map((o) => o.trim());
      if (opts.length < 2 || !opts.includes(answer.trim())) continue;
      drafts.push({ type, prompt: prompt.trim(), answer: answer.trim(), options: opts });
    }
  }
  if (drafts.length === 0) throw new Error('Model returned no usable questions');
  return drafts;
}

export async function draftQuestions(
  body: { title: string; description: string; notes: string },
  count = 6,
): Promise<DraftQuestion[]> {
  const key = getApiKey();
  if (!key) throw new Error('No OpenRouter API key — add one in settings');

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: getModel(),
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: buildUserPrompt(body, count) },
      ],
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`OpenRouter request failed (${res.status}): ${detail.slice(0, 200)}`);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('OpenRouter returned an empty response');
  return parseDraftResponse(content);
}
