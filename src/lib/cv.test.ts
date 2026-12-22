import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dateRange, inline, parseCv, type Section } from './cv';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

// A frozen copy, so these assertions survive edits to the real CV.
const fixture = parseCv(read('./fixtures/cv.md'));

function section<K extends Section['kind']>(title: string, kind: K) {
  const found = fixture.sections.find((s) => s.title === title);
  expect(found?.kind).toBe(kind);
  return found as Extract<Section, { kind: K }>;
}

describe('header', () => {
  it('takes the name from the title and the role from the first ##', () => {
    expect(fixture.name).toBe('Brad Fulford');
    expect(fixture.role).toBe('Senior Full-Stack Engineer');
  });

  it('splits the contact line and links emails and URLs', () => {
    expect(fixture.contact).toEqual([
      'Bristol, UK',
      '<a href="mailto:hello@bradfulford.co.uk">hello@bradfulford.co.uk</a>',
      '<a href="https://bradfulford.co.uk">bradfulford.co.uk</a>',
      '<a href="https://github.com/braddf">github.com/braddf</a>',
    ]);
  });
});

describe('sections', () => {
  it('keeps every section after the summary, in order', () => {
    expect(fixture.sections.map((s) => [s.title, s.kind])).toEqual([
      ['Experience', 'jobs'],
      ['AI engineering and adoption', 'text'],
      ['Selected projects', 'projects'],
      ['Skills', 'labels'],
      ['Education', 'labels'],
    ]);
  });

  it('reads jobs, with and without a note', () => {
    const { jobs } = section('Experience', 'jobs');
    expect(jobs.map((j) => j.company)).toEqual([
      'Open Climate Fix',
      'Future Joinery Systems',
      'Modest Digital Ltd',
      'Cookpad (Moment project)',
      'Wriggle',
      'Cordero CRM (Cripps Barn Group)',
    ]);
    expect(jobs[0]!.note).toContain('Head of User Product from late 2023 · ML solar');
    expect(jobs[4]!.note).toBeUndefined();
    expect(jobs[0]!.body).toMatchObject([{ type: 'list' }]);
    expect(jobs[1]!.body).toMatchObject([{ type: 'p' }]);
  });

  it('reads project entries', () => {
    const { projects } = section('Selected projects', 'projects');
    expect(projects[0]).toMatchObject({
      name: 'Groentetas Utrecht',
      tech: 'Next.js, TypeScript, Postgres, Stripe',
      note: 'voluntary, live since 2022',
    });
    expect(projects[1]!.tech).toBe('TypeScript');
    expect(projects[1]!.note).toBeUndefined();
  });

  it('reads label rows', () => {
    expect(section('Education', 'labels').rows[0]!.label).toBe('2012–2015');
    expect(section('Skills', 'labels').rows).toHaveLength(5);
  });
});

describe('inline', () => {
  it('unescapes the export and escapes HTML', () => {
    expect(inline('\\~14× \\[date\\] <b> & co')).toBe('~14× [date] &lt;b&gt; &amp; co');
    expect(inline('\\*not italic\\*')).toBe('*not italic*');
  });

  it('refuses links that are not web or email', () => {
    expect(() => inline('[x](javascript:alert)')).toThrow();
  });
});

describe('dates', () => {
  it('carries the year back across a range', () => {
    expect(dateRange('Feb – Aug 2020').map((d) => d.datetime)).toEqual(['2020-02', '2020-08']);
  });

  it('leaves words as they are', () => {
    expect(dateRange('Jan 2027 – present')[1]).toEqual({ text: 'present' });
  });
});

describe('format errors', () => {
  const head = '# A — CV\n\nDate\n\n## Role\n\nBristol\n\nSummary\n\n';

  it.each([
    ['a job without a bullet separator', '## Experience\n\n### Acme\n\n2020'],
    ['a malformed project', '## Projects\n\n- Just text'],
    ['a nested list', '## Skills\n\n- one\n  - two'],
  ])('fails on %s', (_, body) => {
    expect(() => parseCv(head + body)).toThrow(/cv\.md/);
  });
});

describe('the live cv.md', () => {
  it('parses without dropping any words', () => {
    const source = read('../content/cv.md');
    const words = (s: string) => s.match(/[\p{L}\p{N}]+/gu) ?? [];

    const strings: string[] = [];
    JSON.stringify(parseCv(source), (key, value) => {
      if (typeof value === 'string' && key !== 'kind' && key !== 'type' && key !== 'datetime') {
        strings.push(value.replace(/<[^>]+>/g, ' '));
      }
      return value;
    });
    const parsed = new Set(words(strings.join(' ')));

    const [, , ...kept] = source.split('\n').filter((line) => line.trim());
    const expected = words(kept.join('\n').replace(/\]\([^)]*\)/g, ']'));
    expect(expected.filter((w) => !parsed.has(w))).toEqual([]);
  });
});
