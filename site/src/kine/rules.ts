/** What the code side of Kine says, and the piece of https://github.com/LagoJournal/Kine behind each point. */
interface Rule {
  name: string;
  rule: string;
  /** Where the code is in Kine's repo. */
  file: string;
  lines: { text: string; key?: boolean }[];
}

export const rules: Rule[] = [
  {
    name: 'The clinic has the last word',
    rule: 'The skill knows how to write a report. A document in the clinic’s Drive says what goes in it. When the two disagree the document wins, so changing a rule needs no code.',
    file: 'skills/kine/SKILL.md',
    lines: [
      { text: 'Treat that CLAUDE.MD as the AUTHORITY: where it' },
      { text: 'says something different from your defaults,' },
      { text: 'CLAUDE.MD wins.', key: true },
    ],
  },
  {
    name: 'It asks before it invents',
    rule: 'A made-up number in a medical report is worse than a missing one.',
    file: 'skills/kine/SKILL.md',
    lines: [
      { text: 'Nothing invented:', key: true },
      { text: "don't fill in measurements, diagnoses, or dates" },
      { text: "you weren't given; ask." },
    ],
  },
  {
    name: 'The newest version counts',
    rule: 'Claude can add files to Drive, but can’t count on changing them. So nothing is overwritten, and the portal looks for the highest number.',
    file: 'dashboard/src/drive/driveClient.js',
    lines: [
      { text: 'const v = versionOf(m[1])' },
      { text: "const t = String(f?.modifiedTime ?? '')" },
      { text: 'if (v > bestV || (v === bestV && t > bestT)) {', key: true },
      { text: '  best = f' },
      { text: '  bestV = v' },
      { text: '  bestT = t' },
      { text: '}' },
    ],
  },
  {
    name: 'The portal can only look',
    rule: 'It asks Google for permission to read, and nothing else. The files go from Drive straight to the browser.',
    file: 'dashboard/src/drive/googleAuth.js',
    lines: [{ text: 'const SCOPE =' }, { text: "  'https://www.googleapis.com/auth/drive.readonly'", key: true }],
  },
  {
    name: 'It fits other practices',
    rule: 'The data brings its own measures, so a speech therapist would see theirs and not a shoulder’s.',
    file: 'perfil.json, example',
    lines: [
      { text: '"metricas": [', key: true },
      { text: '  { "etiqueta": "Dolor al subir escaleras",' },
      { text: '    "escala": "0-10 (menos es mejor)" }' },
      { text: ']' },
    ],
  },
];
