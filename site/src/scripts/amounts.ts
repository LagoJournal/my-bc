/** The amounts the thumbwheel clicks through, in ETH: the same 13 stops for every power of ten. */
const STOPS = [1, 1.2, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9];
const LOWEST = -4; // 0.0001 ETH
const POWERS = 5; // up to 10 ETH

export const LAST = STOPS.length * POWERS;

/** The amount at a stop, as text that is safe to turn into wei. */
export function amountAt(stop: number): string {
  const power = LOWEST + Math.floor(stop / STOPS.length);
  return String(Number((STOPS[stop % STOPS.length]! * 10 ** power).toPrecision(2)));
}

/** Where an amount sits on the wheel. An amount typed between two stops sits between them. */
export function placeOf(amount: number): number {
  if (!(amount > Number(amountAt(0)))) return 0;
  let stop = 0;
  while (stop < LAST && Number(amountAt(stop + 1)) <= amount) stop++;
  if (stop === LAST) return LAST;
  const from = Number(amountAt(stop));
  return stop + (amount - from) / (Number(amountAt(stop + 1)) - from);
}

export const START = placeOf(0.01);
