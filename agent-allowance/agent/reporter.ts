/** The reporter. It tells the owner that an invoice is waiting, on the portal and by email. */
import { createTransport } from 'nodemailer';
import { formatUnits } from 'viem';
import type { Claim } from './judge.ts';
import { wallet } from './wallet.ts';

const mail = createTransport(process.env.MAIL_SERVER);

export async function alertOwner(invoice: string, claim: Claim, why: string) {
  // The portal reads this event from the chain, like all the others.
  await wallet.holdInvoice(claim, why);
  // The email can't approve anything. It only brings the owner to the portal, where their own wallet signs.
  await mail.sendMail({
    from: process.env.AGENT_EMAIL,
    to: process.env.OWNER_EMAIL,
    subject: `Invoice ${invoice} needs you: ${formatUnits(claim.amount, 6)} USDC`,
    text: `${why}\n\nApprove it or leave it on the portal: ${process.env.PORTAL}`,
  });
}
