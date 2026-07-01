import { useState } from 'react';
import type { AssessmentItem } from '../model/types';
import { useItems } from '../state/items';

/**
 * The trust gate: nothing an LLM drafted can assess you until you approve it.
 * Approve / edit / reject, one card at a time.
 */
export function ApprovalGate({ drafts }: { drafts: AssessmentItem[] }) {
  const setStatus = useItems((s) => s.setStatus);
  return (
    <div className="gate">
      <div className="gate-title">
        {drafts.length} draft {drafts.length === 1 ? 'question' : 'questions'} await approval
      </div>
      {drafts.map((d) => (
        <DraftCard key={d.id} item={d} onApprove={() => setStatus(d.id, 'approved')} onReject={() => setStatus(d.id, 'rejected')} />
      ))}
    </div>
  );
}

function DraftCard({
  item,
  onApprove,
  onReject,
}: {
  item: AssessmentItem;
  onApprove: () => void;
  onReject: () => void;
}) {
  const editItem = useItems((s) => s.editItem);
  const [editing, setEditing] = useState(false);
  const [prompt, setPrompt] = useState(item.prompt);
  const [answer, setAnswer] = useState(item.answer);
  const [options, setOptions] = useState((item.options ?? []).join('\n'));

  if (!editing) {
    return (
      <div className="gate-card">
        <span className="gate-type">{item.type}</span>
        <div className="gate-prompt">{item.prompt}</div>
        <div className="gate-answer">{item.answer}</div>
        {item.options && (
          <ul className="gate-options">
            {item.options.map((o) => (
              <li key={o} className={o === item.answer ? 'is-answer' : ''}>
                {o}
              </li>
            ))}
          </ul>
        )}
        <div className="gate-actions">
          <button onClick={onApprove}>approve</button>
          <button onClick={() => setEditing(true)}>edit</button>
          <button onClick={onReject}>reject</button>
        </div>
      </div>
    );
  }

  const opts = options
    .split('\n')
    .map((o) => o.trim())
    .filter(Boolean);
  const valid =
    prompt.trim().length > 0 &&
    answer.trim().length > 0 &&
    (item.type === 'flashcard' || (opts.length >= 2 && opts.includes(answer.trim())));

  return (
    <div className="gate-card">
      <span className="gate-type">{item.type}</span>
      <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={2} placeholder="prompt" />
      <input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="answer" />
      {item.type === 'quiz' && (
        <textarea
          value={options}
          onChange={(e) => setOptions(e.target.value)}
          rows={4}
          placeholder="one option per line (must include the answer)"
        />
      )}
      <div className="gate-actions">
        <button
          disabled={!valid}
          onClick={() => {
            editItem(item.id, {
              prompt: prompt.trim(),
              answer: answer.trim(),
              options: item.type === 'quiz' ? opts : undefined,
            });
            setEditing(false);
          }}
        >
          save
        </button>
        <button onClick={() => setEditing(false)}>cancel</button>
      </div>
    </div>
  );
}
