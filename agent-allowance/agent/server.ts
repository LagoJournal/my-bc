/** The wallet's MCP server. These two methods are all that Claude can ask for. */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createServer } from 'node:http';
import { getAddress, isAddress, parseUnits } from 'viem';
import { z } from 'zod';
import { open } from './invoices.ts';
import { canPay, canRegister, type Claim } from './judge.ts';
import { alertOwner } from './reporter.ts';
import { wallet } from './wallet.ts';

const inputSchema = {
  invoice: z.string().describe('The number of the invoice.'),
  supplier: z.string().refine((text) => isAddress(text)).describe('The address the invoice asks to be paid at.'),
  amount: z.string().regex(/^\d+(\.\d{1,6})?$/).describe('The total in USDC, such as "86.40".'),
};
type Asked = { invoice: string; supplier: string; amount: string };

const claimOf = ({ supplier, amount }: Asked, invoiceHash: Claim['invoiceHash']): Claim => ({
  supplier: getAddress(supplier),
  amount: parseUnits(amount, 6),
  invoiceHash,
});
const tell = (text: string) => ({ content: [{ type: 'text' as const, text }] });

/** One call at a time, so two of them can't pay the same invoice. */
let last: Promise<unknown> = Promise.resolve();
function inTurn<Answer>(work: () => Promise<Answer>): Promise<Answer> {
  const turn = last.then(work);
  last = turn.catch(() => {});
  return turn;
}

function walletServer() {
  const server = new McpServer({ name: 'wallet', version: '1.0.0' });

  server.registerTool('register_debt', { description: 'Register what an invoice says we owe.', inputSchema }, (asked) =>
    inTurn(async () => {
      const { invoiceHash, signature } = open(asked.invoice);
      const claim = claimOf(asked, invoiceHash);
      const verdict = await canRegister(claim, signature);
      if (verdict.say === 'refuse') return tell(`Refused. ${verdict.why}`);
      if (verdict.say === 'ask the owner') {
        await alertOwner(asked.invoice, claim, verdict.why);
        return tell(`Held for the owner. ${verdict.why}`);
      }
      await wallet.registerDebt(claim);
      return tell('Registered.');
    }),
  );

  server.registerTool('pay_debt', { description: 'Pay an invoice that is registered.', inputSchema }, (asked) =>
    inTurn(async () => {
      const claim = claimOf(asked, open(asked.invoice).invoiceHash);
      const verdict = await canPay(claim);
      if (verdict.say !== 'yes') return tell(`Refused. ${verdict.why}`);
      // The contract has the last word.
      const event = await wallet.payDebt(claim);
      return tell(event.eventName === 'PaymentRefused' ? `The contract refused: ${event.args.reason}.` : 'Paid.');
    }),
  );

  return server;
}

// Only this machine can reach it.
createServer(async (request, response) => {
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  response.on('close', () => transport.close());
  await walletServer().connect(transport);
  await transport.handleRequest(request, response);
}).listen(Number(process.env.PORT ?? 3000), '127.0.0.1');
