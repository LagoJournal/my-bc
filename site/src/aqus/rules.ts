/** What the code side of Aqus says, and the piece of https://github.com/LagoJournal/Aqus behind each point. */
interface Rule {
  name: string;
  rule: string;
  /** Where it is in Aqus's repo. */
  file: string;
  lines: { text: string; key?: boolean }[];
}

export const rules: Rule[] = [
  {
    name: 'Questions before pixels',
    rule: 'The agent can’t write any interface until this is filled in. The last line makes it say what the one important thing is.',
    file: 'SKILL.md, shortened',
    lines: [
      { text: 'PRE-FLIGHT' },
      { text: '- Docs read in full (not summaries)' },
      { text: '- Viewport target: [mobile | desktop | responsive]' },
      { text: '- Layout intent: [one-line wireframe]' },
      { text: '- Accent plan: [name the ONE emphasized', key: true },
      { text: '  element per region]', key: true },
    ],
  },
  {
    name: 'The drop is one line',
    rule: 'Every round piece takes its shape from here. Changing it once changes it everywhere.',
    file: 'src/components/core/LiquidBubble.jsx',
    lines: [{ text: 'export const LIQUID_BLOB =' }, { text: "  '42% 58% 63% 37% / 41% 44% 56% 59%';", key: true }],
  },
  {
    name: 'A project can always win',
    rule: 'My colours sit in a lower layer, so each project sets its own accent without fighting mine.',
    file: 'src/tokens/colors.css, shortened',
    lines: [{ text: '@layer aqus.tokens {', key: true }, { text: '  :root { --accent: …; }' }, { text: '}' }],
  },
  {
    name: 'A mistake becomes a rule',
    rule: 'A real dashboard broke on small phones. I fixed the pieces, and then the instructions that had caused it.',
    file: 'CHANGELOG.md, shortened',
    lines: [
      { text: 'New loud rule: a grid’s min track must never' },
      { text: 'exceed the container, always' },
      { text: 'minmax(min(100%, N), 1fr)', key: true },
      { text: 'Mandatory "test at 320px" step added' },
    ],
  },
  {
    name: 'A checklist before I see it',
    rule: 'Anything marked wrong gets fixed before the work reaches me.',
    file: 'SKILL.md, shortened',
    lines: [
      { text: 'AQUS BAR' },
      { text: '- Brand:       one accent, round = LiquidBubble' },
      { text: '- Interaction: one primary Button, targets ≥ 44px' },
      { text: '- Voice:       sentence case, fluff cut' },
      { text: '- A11y:        color never sole signal' },
      { text: 'Any ✗ means fix it before ending the response', key: true },
    ],
  },
];
