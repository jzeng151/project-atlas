/**
 * Markdown vault parsing — Obsidian first ([[wikilinks]], folders, tags),
 * generic markdown second, Notion export third (id-suffixed filenames,
 * URL-encoded relative .md links — flatten and interpret, expect mess).
 * Pure functions: files in, structured notes out. No store access.
 */

export interface ImportedFile {
  /** Path relative to the vault root, e.g. "ML/Backprop.md". */
  path: string;
  content: string;
}

export interface ParsedNote {
  title: string;
  path: string;
  /** Top-level folder, else first tag — a hint, confirmed by the user later. */
  galaxyHint: string | null;
  /** Markdown body with frontmatter stripped; becomes the body's notes. */
  notes: string;
  /** Outgoing link targets as note titles. */
  links: string[];
  tags: string[];
}

export interface ParseOptions {
  /** Notion export mode: strip 32-hex id suffixes, decode URL-encoded links. */
  notion?: boolean;
}

const NOTION_ID_SUFFIX = /\s+[0-9a-f]{32}$/i;
const INLINE_TAG = /(?:^|\s)#([\w/-]+)/g;
/** Imported files are untrusted; only this much of each note is scanned for links. */
const LINK_SCAN_LIMIT = 200_000;

function baseName(path: string): string {
  return path.split('/').pop() ?? path;
}

function noteTitle(path: string, notion: boolean): string {
  let name = baseName(path).replace(/\.md$/i, '');
  if (notion) name = name.replace(NOTION_ID_SUFFIX, '');
  return name.trim();
}

/** Extract frontmatter tags and return [tags, contentWithoutFrontmatter]. */
function stripFrontmatter(content: string): [string[], string] {
  const m = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return [[], content];
  const tags: string[] = [];
  const fm = m[1];
  const inline = fm.match(/^tags:\s*\[([^\]]*)\]/m);
  if (inline) {
    tags.push(...inline[1].split(',').map((t) => t.trim().replace(/^["']|["']$/g, '')));
  } else {
    const block = fm.match(/^tags:\s*\r?\n((?:\s*-\s*.+\r?\n?)+)/m);
    if (block) {
      for (const line of block[1].split('\n')) {
        const t = line.replace(/^\s*-\s*/, '').trim().replace(/^["']|["']$/g, '');
        if (t) tags.push(t);
      }
    }
  }
  return [tags.filter(Boolean), content.slice(m[0].length)];
}

/**
 * Linear [[wikilink]] scan. A backtracking regex here is a ReDoS vector — one
 * malicious note full of unclosed brackets froze the tab for minutes.
 */
function scanWikilinks(content: string, notion: boolean, links: Set<string>): void {
  let i = 0;
  for (;;) {
    const open = content.indexOf('[[', i);
    if (open === -1) return;
    const close = content.indexOf(']]', open + 2);
    if (close === -1) return;
    let inner = content.slice(open + 2, close);
    i = close + 2;
    // Nested opener: the innermost "[[" starts the real link.
    const nested = inner.lastIndexOf('[[');
    if (nested !== -1) inner = inner.slice(nested + 2);
    if (inner.includes('\n')) continue;
    const pipe = inner.indexOf('|');
    if (pipe !== -1) inner = inner.slice(0, pipe);
    const hash = inner.indexOf('#');
    if (hash !== -1) inner = inner.slice(0, hash);
    const target = inner.trim();
    if (target) links.add(notion ? target.replace(NOTION_ID_SUFFIX, '').trim() : target);
  }
}

/**
 * Linear markdown-link scan: find "](", take up to the next ")". The text part
 * is irrelevant — only the target matters. (A regex here goes quadratic on
 * bracket floods, same ReDoS class as wikilinks.)
 */
function scanMdLinks(content: string, notion: boolean, links: Set<string>): void {
  let i = 0;
  for (;;) {
    const mid = content.indexOf('](', i);
    if (mid === -1) return;
    const close = content.indexOf(')', mid + 2);
    if (close === -1) return;
    i = close + 1;
    let target = content.slice(mid + 2, close).trim();
    if (/^[a-z]+:/i.test(target)) continue; // external URL
    try {
      target = decodeURIComponent(target);
    } catch {
      // keep raw — a malformed escape shouldn't kill the import
    }
    if (!/\.md$/i.test(target)) continue;
    links.add(noteTitle(target, notion));
  }
}

function extractLinks(fullContent: string, notion: boolean): string[] {
  const content = fullContent.slice(0, LINK_SCAN_LIMIT);
  const links = new Set<string>();
  scanWikilinks(content, notion, links);
  scanMdLinks(content, notion, links);
  return [...links];
}

export function parseVault(files: ImportedFile[], opts: ParseOptions = {}): ParsedNote[] {
  const notion = opts.notion ?? false;
  const mdFiles = files.filter((f) => /\.md$/i.test(f.path));
  // Directory pickers prefix every path with the chosen folder's own name —
  // strip that shared root so vault subfolders, not the vault, become hints.
  const split = mdFiles.map((f) => f.path.split('/').filter(Boolean));
  const sharedRoot =
    split.length > 0 && split.every((s) => s.length >= 2 && s[0] === split[0][0]) ? split[0][0] : null;
  return mdFiles
    .map((f) => (sharedRoot ? { ...f, path: f.path.split('/').filter(Boolean).slice(1).join('/') } : f))
    .map((f) => {
      const [fmTags, body] = stripFrontmatter(f.content);
      const tags = new Set(fmTags);
      for (const m of body.matchAll(INLINE_TAG)) tags.add(m[1]);
      const segments = f.path.split('/').filter(Boolean);
      let folder = segments.length > 1 ? segments[0] : null;
      if (folder && notion) folder = folder.replace(NOTION_ID_SUFFIX, '').trim();
      const tagList = [...tags];
      return {
        title: noteTitle(f.path, notion),
        path: f.path,
        galaxyHint: folder ?? tagList[0]?.split('/')[0] ?? null,
        notes: body.trim(),
        links: extractLinks(body, notion),
        tags: tagList,
      };
    })
    .filter((n) => n.title.length > 0);
}
