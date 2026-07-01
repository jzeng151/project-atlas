import { getApiKey, getModel } from './openrouter';

/**
 * The unknown-unknowns engine: given what a galaxy already holds, ask what is
 * conspicuously missing. Proposals only ever become candidates in the staging
 * area — the user confirms what joins their universe.
 */
export interface GapProposal {
  title: string;
  reason: string;
}

const GAPS_SYSTEM = `You map gaps in a personal knowledge graph. Given a domain and the topics the user already tracks, propose the most conspicuously missing topics — fundamentals or adjacent concepts a competent practitioner of the domain would expect to find. Return a JSON object {"gaps":[{"title":...,"reason":...}]} and nothing else. Titles must be concise topic names, not sentences. Reasons one line each. Never repeat or trivially rephrase an existing topic.`;

/** Exported for tests. */
export function parseGapsResponse(text: string): GapProposal[] {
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
  const gaps = (parsed as { gaps?: unknown }).gaps;
  if (!Array.isArray(gaps)) throw new Error('Model response had no "gaps" array');
  const out: GapProposal[] = [];
  for (const g of gaps) {
    if (typeof g !== 'object' || g === null) continue;
    const { title, reason } = g as Record<string, unknown>;
    if (typeof title !== 'string' || !title.trim()) continue;
    out.push({ title: title.trim().slice(0, 120), reason: typeof reason === 'string' ? reason.trim().slice(0, 300) : '' });
  }
  if (out.length === 0) throw new Error('Model returned no usable gaps');
  return out;
}

export async function proposeGaps(
  galaxy: { title: string; description: string },
  existingTitles: string[],
  count = 5,
): Promise<GapProposal[]> {
  const key = getApiKey();
  if (!key) throw new Error('No OpenRouter API key — add one in settings');
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: getModel(),
      messages: [
        { role: 'system', content: GAPS_SYSTEM },
        {
          role: 'user',
          content: `Domain: ${galaxy.title}\n${galaxy.description ? `About: ${galaxy.description}\n` : ''}Topics I already track:\n${existingTitles.map((t) => `- ${t}`).join('\n')}\n\nPropose ${count} conspicuously missing topics.`,
        },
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
  return parseGapsResponse(content);
}
