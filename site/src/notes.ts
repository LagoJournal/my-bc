import type { ImageMetadata, MarkdownInstance } from 'astro';
import towerBlue from './assets/aqus/tower-blue.webp';
import columnViolet from './assets/kine/column-violet.jpg';
import clock from './assets/photos/clock-reflection.jpg';
import column from './assets/photos/column.jpg';
import tower from './assets/photos/tower-shadow.jpg';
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
  ornament: 'holes' | 'panes' | 'houses' | 'fewer' | 'hand';
  /** Decides the icon in the browser tab. */
  subject: Subject;
}

export interface PublishedNote extends Note {
  status: 'published';
  written: string;
  /** Topic colour, used for links and the large sentence. */
  accent: string;
  /** Its colours on the home. Without them, the band is lamp yellow with black text. */
  band?: { background: string; text: string; hole: string };
  header: {
    photo: ImageMetadata;
    alt: string;
    position: string;
    /** On phones, when the crop has to move. */
    positionPhone?: string;
    /** The photo is too bright for white text. */
    bright?: boolean;
    /** The photo for the other side, made by hand. Without one, it's the photo's negative. */
    otherSide?: ImageMetadata;
    /** That one is too bright for white text. */
    otherSideBright?: boolean;
  };
  /** A sentence from the note, set large where it stands, and the words in bold. */
  large?: { sentence: string; bold: string };
  /** Its other side: the page that shows how it's built, and the code. */
  build?: {
    /** In two weights. A name of one word is only bold. */
    name: [regular: string, bold: string];
    page: string;
    code: string;
    /** The picture on the strip that leads there. */
    scene: 'warehouse' | 'column' | 'bubble';
  };
}

export interface NoteInProgress extends Note {
  status: 'in progress';
  summary: string;
}

export const notes: (PublishedNote | NoteInProgress)[] = [
  // A draft: the title and the text in ../aqus/README.md are placeholders until Agustín writes them.
  {
    status: 'published',
    folder: 'aqus',
    topic: 'Your style and AI',
    title: ['Doing repetitive work', 'without losing your essence'],
    written: 'January 2027',
    accent: '#a3443c',
    band: { background: '#c05f57', text: '#0d0706', hole: '#1f302f' },
    ornament: 'hand',
    subject: 'AI',
    header: {
      photo: tower,
      alt: 'A tall red building cut diagonally by a deep shadow',
      position: '50% 52%',
      positionPhone: '14% 50%',
      otherSide: towerBlue,
      otherSideBright: true,
    },
    large: {
      sentence: 'One sentence of the note goes here, set large in the red of the tower.',
      bold: 'set large in the red of the tower',
    },
    build: {
      name: ['', 'Aqus'],
      page: '/aqus/how-its-built/',
      code: 'https://github.com/LagoJournal/Aqus',
      scene: 'bubble',
    },
  },
  // A draft: the title and the text in ../kine/README.md are placeholders until Agustín writes them.
  {
    status: 'published',
    folder: 'kine',
    topic: 'Everyday problems and AI',
    title: ['Rethinking everyday problems', 'with AI'],
    written: 'January 2027',
    accent: '#2f6297',
    band: { background: '#7ba4cf', text: '#1d120e', hole: '#3a251d' },
    ornament: 'fewer',
    subject: 'AI',
    header: {
      photo: column,
      alt: 'A concrete column seen from below against a blue sky',
      position: '50% 60%',
      positionPhone: '66% 60%',
      bright: true,
      otherSide: columnViolet,
    },
    large: {
      sentence: 'One sentence of the note goes here, set large in the blue of the sky.',
      bold: 'set large in the blue of the sky',
    },
    build: {
      name: ['', 'Kine'],
      page: '/kine/how-its-built/',
      code: 'https://github.com/LagoJournal/Kine',
      scene: 'column',
    },
  },
  {
    status: 'published',
    folder: 'agent-allowance',
    topic: 'Trust in the future',
    title: ['What happened to', 'renting houses on the blockchain'],
    written: 'December 2026',
    accent: '#a34a1c',
    band: { background: '#df7440', text: '#1d0b06', hole: '#2b120c' },
    ornament: 'houses',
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
    build: {
      name: ['Agent', 'allowance'],
      page: '/agent-allowance/how-its-built/',
      code: 'https://github.com/LagoJournal/my-bc/tree/main/agent-allowance',
      scene: 'warehouse',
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
