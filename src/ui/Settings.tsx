import { useState, type ChangeEvent } from 'react';
import { DEFAULT_MODEL, getApiKey, getModel, setApiKey, setModel } from '../llm/openrouter';
import { parseVault } from '../import/markdown';
import { planImport } from '../import/plan';
import { useGraph } from '../state/store';
import { useItems } from '../state/items';
import { serializeUniverse, parseUniverseExport } from '../persist/export';
import { applyUniverseData } from '../persist/wire';

/** Settings + population pipelines: LLM config, vault import, JSON backup. */
export function Settings() {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(() => getApiKey() ?? '');
  const [model, setModelState] = useState(() => getModel());
  const [notion, setNotion] = useState(false);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<string | null>(null);

  const saveLlm = () => {
    setApiKey(key.trim());
    setModel(model.trim() || DEFAULT_MODEL);
    setReport('Saved.');
  };

  const onVaultPicked = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (fileList.length === 0) return;
    setBusy(true);
    setReport(null);
    try {
      const mdFiles = fileList.filter((f) => /\.md$/i.test(f.name) && f.size < 1_000_000).slice(0, 2000);
      const files = await Promise.all(
        mdFiles.map(async (f) => ({ path: f.webkitRelativePath || f.name, content: await f.text() })),
      );
      const notes = parseVault(files, { notion });
      const { galaxies, bodies } = useGraph.getState();
      const plan = planImport(notes, { galaxies, bodies }, new Date().toISOString());
      useGraph.getState().importRecords({ galaxies: plan.newGalaxies, bodies: plan.candidates, edges: plan.edges });
      setReport(
        `Staged ${plan.candidates.length} candidates (${plan.newGalaxies.length} new galaxies, ${plan.edges.length} edges, ${plan.skipped.length} skipped as duplicates). They drift at their galaxies' edges awaiting confirmation.`,
      );
    } catch (err) {
      setReport(String(err));
    } finally {
      setBusy(false);
    }
  };

  const exportNow = () => {
    const g = useGraph.getState();
    const it = useItems.getState();
    const json = serializeUniverse(
      {
        galaxies: Object.values(g.galaxies),
        bodies: Object.values(g.bodies),
        edges: Object.values(g.edges),
        items: Object.values(it.items),
      },
      new Date().toISOString(),
    );
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `mind-atlas-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onRestore = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = parseUniverseExport(await file.text());
      if (
        !confirm(
          `Replace your entire universe with "${file.name}" (${data.galaxies.length} galaxies, ${data.bodies.length} bodies)? This cannot be undone.`,
        )
      )
        return;
      await applyUniverseData(data);
      setReport('Universe restored.');
    } catch (err) {
      setReport(String(err));
    }
  };

  if (!open) {
    return (
      <button className="settings-toggle" onClick={() => setOpen(true)} title="settings">
        ⚙
      </button>
    );
  }
  return (
    <div className="settings-panel">
      <div className="panel-head">
        <span>settings</span>
        <button onClick={() => setOpen(false)}>×</button>
      </div>

      <div className="settings-section">question drafting (OpenRouter)</div>
      <label>
        API key
        <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-or-…" autoComplete="off" />
      </label>
      <label>
        model
        <input value={model} onChange={(e) => setModelState(e.target.value)} placeholder={DEFAULT_MODEL} />
      </label>
      <div className="settings-actions">
        <button onClick={saveLlm}>save</button>
      </div>
      <div className="settings-note">Used only for drafting questions and gap proposals. Key stays in this browser.</div>

      <div className="settings-section">import a vault</div>
      <label className="panel-check">
        <input type="checkbox" checked={notion} onChange={(e) => setNotion(e.target.checked)} />
        Notion export (strip id suffixes)
      </label>
      <label className="settings-file">
        {busy ? 'reading vault…' : 'choose a folder of markdown (Obsidian vault works as-is)'}
        <input
          type="file"
          multiple
          onChange={(e) => void onVaultPicked(e)}
          disabled={busy}
          // Non-standard but universally supported directory picker; absent from React's types.
          {...({ webkitdirectory: '' } as Record<string, string>)}
        />
      </label>
      <div className="settings-note">Notes become candidate bodies at their galaxy's edge — nothing joins the universe until you confirm it.</div>

      <div className="settings-section">backup</div>
      <div className="settings-actions">
        <button onClick={exportNow}>export universe (JSON)</button>
        <label className="settings-file settings-file-inline">
          restore from file
          <input type="file" accept="application/json,.json" onChange={(e) => void onRestore(e)} />
        </label>
      </div>

      {report && <div className="settings-report">{report}</div>}
    </div>
  );
}
