import type { ImageMetadata, MarkdownInstance } from 'astro';
import clock from './assets/photos/clock-reflection.jpg';
import warehouse from './assets/photos/warehouse.jpg';
import type { Subject } from './subjects';

/**
 * Every note on the site, newest first.
 * The text is not here: it is read from ../<folder>/README.md.
 */
export interface Note {
  /** Folder in the repo, and the address of the page. */
  folder: string;
  topic: string;
  /** Title in two weights: regular, then bold. */
  title: [regular: string, bold: string];
  ornament: 'holes' | 'panes' | 'settle';
  /** Decides the icon in the browser tab. */
  subject: Subject;
}

export interface PublishedNote extends Note {
  status: 'published';
  written: string;
  /** Topic colour, used for links and the large sentence. */
  accent: string;
  header: { photo: ImageMetadata; alt: string; position: string };
  /** A sentence from the note, set large where it stands, and the words in bold. */
  large?: { sentence: string; bold: string };
}

export interface NoteInProgress extends Note {
  status: 'in progress';
  summary: string;
}

export const notes: (PublishedNote | NoteInProgress)[] = [
  {
    status: 'published',
    folder: 'agent-allowance',
    topic: 'Agent allowance',
    title: ['What happened to', 'renting houses on the blockchain'],
    written: 'December 2026',
    accent: '#a34a1c',
    ornament: 'settle',
    subject: 'Blockchain',
    header: {
      photo: warehouse,
      alt: 'A warehouse with round and arched windows in evening light',
      position: '50% 38%',
    },
    large: {
      sentence: 'I think it was never a model to apply, it was a model to explain.',
      bold: 'a model to explain',
    },
  },
  {
    status: 'published',
    folder: 'token-approvals',
    topic: 'Token approvals',
    title: ["What's about", 'approving transactions'],
    written: 'December 2026',
    accent: '#b5402f',
    ornament: 'holes',
    subject: 'Security',
    header: {
      photo: clock,
      alt: 'An old clock tower reflected in the dark glass of a modern building',
      position: '50% 19%',
    },
    large: {
      sentence:
        'An approval can have no amount or time limit, so you may have signed something that keeps operating in the future without you noticing.',
      bold: 'no amount or time limit',
    },
  },
  {
    status: 'in progress',
    folder: 'piggy-bank',
    topic: 'Piggy bank',
    title: ['A contract that holds', "other people's ETH"],
    summary: "I'm finding and fixing its bugs. The note comes when it's solved.",
    ornament: 'panes',
    subject: 'Security',
  },
];

export const published = notes.filter((note) => note.status === 'published');

const files = import.meta.glob<MarkdownInstance<Record<string, unknown>>>('../../*/README.md', {
  eager: true,
});

export interface NoteText {
  /** Paragraphs as HTML, without the title and the date line. */
  paragraphs: string[];
  /** The first paragraph as plain text. */
  opening: string;
  minutes: number;
}

export async function readNote(note: PublishedNote): Promise<NoteText> {
  const file = files[`../../${note.folder}/README.md`];
  if (!file) throw new Error(`No README.md in ${note.folder}`);

  const html = await file.compiledContent();
  const body = html.replace(/<h1[^>]*>[\s\S]*?<\/h1>/, '').replace(/^\s*<p><em>[^<]*<\/em><\/p>/, '');
  const paragraphs = body.trim().split(/\n+(?=<)/);
  if (paragraphs.some((paragraph) => !/^<p>[\s\S]*<\/p>$/.test(paragraph))) {
    throw new Error(`${note.folder}: only paragraphs have a style so far. Design the new element first.`);
  }

  const words = paragraphs.join(' ').replace(/<[^>]+>/g, '').split(/\s+/).length;
  return {
    paragraphs: note.large ? setLarge(paragraphs, note.large, note.folder) : paragraphs,
    opening: toText(paragraphs[0] ?? ''),
    minutes: Math.max(1, Math.round(words / 230)),
  };
}

function setLarge(paragraphs: string[], large: NonNullable<PublishedNote['large']>, folder: string): string[] {
  if (!paragraphs.some((paragraph) => paragraph.includes(large.sentence))) {
    throw new Error(`${folder}: the large sentence is no longer in the note. Update it in notes.ts.`);
  }
  const strong = large.sentence.replace(large.bold, `<strong>${large.bold}</strong>`);
  return paragraphs.flatMap((paragraph) => {
    if (!paragraph.includes(large.sentence)) return [paragraph];
    const [before = '', after = ''] = paragraph.slice(3, -4).split(large.sentence);
    return [
      ...(before.trim() ? [`<p>${before.trim()}</p>`] : []),
      `<p class="large">${strong}</p>`,
      ...(after.trim() ? [`<p>${after.trim()}</p>`] : []),
    ];
  });
}

function toText(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}
