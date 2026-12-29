import assert from 'node:assert/strict';
import { test } from 'node:test';
import { zeroAddress } from 'viem';
import { readAddress, readUsdc, showUsdc } from './amounts.ts';
import { leftToday, missing, spentToday } from './rules.ts';

const DAY = 86400_000;

test('amounts become millionths of a USDC, exactly', () => {
  assert.equal(readUsdc('1'), 1_000_000n);
  assert.equal(readUsdc(' 0.1 '), 100_000n);
  assert.equal(readUsdc('0,5'), 500_000n);
  assert.equal(readUsdc('1,250.5'), 1_250_500_000n);
  assert.equal(readUsdc('12345678901234.123456'), 12345678901234_123456n);
});

test('what USDC cannot hold is refused', () => {
  for (const typed of ['', '.', '-1', '1e3', '0.0000001', 'ten', '1.2.3', '1,500']) assert.equal(readUsdc(typed), undefined, typed);
});

test('amounts are shown with at least two decimals', () => {
  assert.equal(showUsdc(1_250_500_000n), '1,250.50');
  assert.equal(showUsdc(1n), '0.000001');
  assert.equal(showUsdc(0n), '0.00');
});

test('addresses are read in any case', () => {
  assert.equal(readAddress(' 0x1c7d4b196cb0c7b01d743fbc6116a902379c7238 '), '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238');
  assert.equal(readAddress('0x1234'), undefined);
});

test("yesterday's spending doesn't count today", () => {
  const day10 = { spent: 80n, lastDay: 10n, budget: 100n };
  assert.equal(spentToday(day10, 10 * DAY + 5), 80n);
  assert.equal(leftToday(day10, 10 * DAY + 5), 20n);
  assert.equal(leftToday(day10, 11 * DAY), 100n);
});

test('a budget lowered under what was spent leaves nothing, not less than nothing', () => {
  assert.equal(leftToday({ spent: 80n, lastDay: 10n, budget: 50n }, 10 * DAY), 0n);
});

test('a new contract lets the agent do nothing', () => {
  const rules = { owner: zeroAddress, agent: zeroAddress, budget: 0n, spent: 0n, lastDay: 0n, payLimit: 0n, registerLimit: 0n, balance: 0n };
  assert.equal(missing(rules).length, 4);
});
