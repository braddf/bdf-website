/**
 * Parses the CV exported from the Claude Doc. The same file builds the PDF, so
 * the parser adapts to its format. Anything it does not understand is an error:
 * a failed build is better than a CV with a line missing.
 */

export type Html = string;

export interface DatePart {
  text: string;
  datetime?: string;
}

export type Block = { type: 'p'; html: Html } | { type: 'list'; items: Html[] };

export interface Job {
  company: Html;
  role: Html;
  dates: DatePart[];
  note?: Html;
  body: Block[];
}

export interface Project {
  name: Html;
  tech?: Html;
  note?: Html;
  body: Html;
}

export type Section = { title: string } & (
  | { kind: 'jobs'; jobs: Job[] }
  | { kind: 'projects'; projects: Project[] }
  | { kind: 'labels'; rows: { label: Html; html: Html }[] }
  | { kind: 'text'; blocks: Block[] }
);

export interface Cv {
  name: string;
  role: Html;
  contact: Html[];
  summary: Html;
  sections: Section[];
}

type Chunk =
  | { type: 'heading'; level: number; text: string }
  | { type: 'p'; text: string }
  | { type: 'list'; items: string[] };

function chunk(source: string): Chunk[] {
  const chunks: Chunk[] = [];
  let open = false;

  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    const last = chunks.at(-1);
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    const item = /^-\s+(.*)$/.exec(line);

    if (!line || line === '---') {
      open = false;
    } else if (heading) {
      chunks.push({ type: 'heading', level: heading[1]!.length, text: heading[2]! });
      open = false;
    } else if (item) {
      if (/^\s/.test(raw)) throw new Error(`cv.md: nested lists are not supported: "${line}"`);
      // A blank line between bullets does not start a new list.
      if (last?.type === 'list') last.items.push(item[1]!);
      else chunks.push({ type: 'list', items: [item[1]!] });
      open = true;
    } else if (open && last?.type === 'p') {
      last.text += ` ${line}`;
    } else if (open && last?.type === 'list') {
      last.items[last.items.length - 1] += ` ${line}`;
    } else {
      chunks.push({ type: 'p', text: line });
      open = true;
    }
  }
  return chunks;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Inline Markdown (links, bold, italic, bare emails, backslash escapes) to HTML. */
export function inline(markdown: string): Html {
  const held: string[] = [];
  const hold = (html: string) => `\u0000${held.push(html) - 1}\u0000`;
  const emphasis = (s: string) =>
    s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');

  let text = markdown.replace(/\\([!-/:-@[-`{-~])/g, (_, c: string) => hold(escapeHtml(c)));
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) => {
    if (!/^(https?:|mailto:)/.test(href)) throw new Error(`cv.md: unsupported link "${href}"`);
    return hold(`<a href="${escapeHtml(href)}">${emphasis(escapeHtml(label))}</a>`);
  });
  text = text.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, (email) =>
    hold(`<a href="mailto:${email}">${email}</a>`),
  );
  text = emphasis(escapeHtml(text));

  // Held fragments can contain other held fragments, such as an escape in a link label.
  while (text.includes('\u0000')) {
    text = text.replace(/\u0000(\d+)\u0000/g, (_, i: string) => held[Number(i)]!);
  }
  return text;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** "Feb – Aug 2020" becomes two parts, with the year carried back to the first. */
export function dateRange(text: string): DatePart[] {
  const parts = text.split(/\s*–\s*/);
  const year = /\d{4}$/.exec(parts.at(-1)!)?.[0];

  return parts.map((part) => {
    const match = /^(?:([A-Za-z]{3,9})\s*)?(\d{4})?$/.exec(part);
    const month = match?.[1] ? MONTHS.indexOf(match[1].slice(0, 3).toLowerCase()) + 1 : 0;
    const y = match?.[2] ?? (month ? year : undefined);
    if (!y) return { text: part };
    return { text: part, datetime: month ? `${y}-${String(month).padStart(2, '0')}` : y };
  });
}

const toBlock = (c: Chunk): Block => {
  if (c.type === 'p') return { type: 'p', html: inline(c.text) };
  if (c.type === 'list') return { type: 'list', items: c.items.map(inline) };
  throw new Error(`cv.md: unexpected heading "${c.text}"`);
};

function parseJobs(chunks: Chunk[]): Job[] {
  const jobs: Job[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i]!;
    if (c.type === 'heading') {
      const [company, role, ...rest] = c.text.split('•').map((s) => s.trim());
      const meta = chunks[++i];
      if (c.level !== 3 || !company || !role || rest.length) {
        throw new Error(`cv.md: expected "### Company • Role", got "${c.text}"`);
      }
      if (meta?.type !== 'p') throw new Error(`cv.md: "${c.text}" needs a date line under it`);
      const [dates, ...note] = meta.text.split(' · ');
      jobs.push({
        company: inline(company),
        role: inline(role),
        dates: dateRange(dates!),
        note: note.length ? inline(note.join(' · ')) : undefined,
        body: [],
      });
    } else {
      const job = jobs.at(-1);
      if (!job) throw new Error('cv.md: text before the first job in a section');
      job.body.push(toBlock(c));
    }
  }
  return jobs;
}

function parseProject(item: string): Project {
  const match = /^\*\*(.+?)\*\*(?:\s*\((.*?)\))?:\s*(.+)$/.exec(item);
  if (!match) throw new Error(`cv.md: expected "**Name** (tech; note): text", got "${item}"`);
  const [, name, brackets, body] = match;
  const [tech, ...note] = (brackets ?? '').split(';').map((s) => s.trim());
  return {
    name: inline(name!),
    tech: tech ? inline(tech) : undefined,
    note: note.length ? inline(note.join('; ')) : undefined,
    body: inline(body!),
  };
}

const LABEL = /^\*\*(.+?):\*\*\s*(.+)$/;

function parseSection(title: string, chunks: Chunk[]): Section {
  if (chunks.some((c) => c.type === 'heading')) {
    return { title, kind: 'jobs', jobs: parseJobs(chunks) };
  }
  const list = chunks.length === 1 && chunks[0]!.type === 'list' ? chunks[0]! : undefined;
  if (list && /project/i.test(title)) {
    return { title, kind: 'projects', projects: list.items.map(parseProject) };
  }
  if (list?.items.every((item) => LABEL.test(item))) {
    const rows = list.items.map((item) => {
      const [, label, text] = LABEL.exec(item)!;
      return { label: inline(label!), html: inline(text!) };
    });
    return { title, kind: 'labels', rows };
  }
  return { title, kind: 'text', blocks: chunks.map(toBlock) };
}

export function parseCv(source: string): Cv {
  const chunks = chunk(source);
  const [title, dateline, role, contact, summary, ...rest] = chunks;

  if (title?.type !== 'heading' || title.level !== 1 || dateline?.type !== 'p') {
    throw new Error('cv.md: expected a "# Title" followed by one line');
  }
  if (role?.type !== 'heading' || role.level !== 2 || contact?.type !== 'p' || summary?.type !== 'p') {
    throw new Error('cv.md: expected "## Role", then the contact line, then the summary');
  }

  const sections: { title: string; chunks: Chunk[] }[] = [];
  for (const c of rest) {
    if (c.type === 'heading' && c.level === 2) sections.push({ title: c.text, chunks: [] });
    else if (sections.length) sections.at(-1)!.chunks.push(c);
    else throw new Error('cv.md: expected a "## Section" after the summary');
  }

  return {
    name: title.text.split('—')[0]!.trim(),
    role: inline(role.text),
    contact: contact.text.split('·').map((s) => inline(s.trim())),
    summary: inline(summary.text),
    sections: sections.map((s) => parseSection(s.title, s.chunks)),
  };
}
