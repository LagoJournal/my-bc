/** Where the day's money falls on the waves around the dashboard. */
import { CLOSES, EVENTS, NOW, OPENS } from './sample';

/** The hour, from 0 on the left to 1 on the right. */
const hour = (at: number) => (at - OPENS) / (CLOSES - OPENS);
export const now = hour(NOW);

export const drops = EVENTS.filter(({ name }) => name !== 'DebtRegistered').map(({ name, at, amount }) => ({
  day: hour(at),
  amount: Number(amount) / 1e6,
  /** Paid money travels out. Refused money comes back. */
  way: name === 'DebtPaid' ? 1 : -1,
}));
