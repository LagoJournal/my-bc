# Transaction detective

## The problem

Take real Ethereum transactions and work out who called whom, where the money went and what permission made it possible. A block explorer shows the results, but not always who gave each order.

## How I approached it

I started with a [128 million USDC deposit into Aave](https://etherscan.io/tx/0x8c8b62171cff85971cd7484e58ebc2d90d4fbdf03445f17cf1c8d9efbfa8704b), using Etherscan and Claude as a coach that asked me questions.

I got two things wrong at first. I thought the USDC had come back to the wallet, when what came back was a different token, a receipt for the deposit. I also read the Logs tab as a list of calls, but logs only announce what happened, not who asked for it.

What worked was writing every step as "X tells Y: do this", and one rule: a normal wallet makes a single call per transaction, shown in the "To" field. Contracts make all the others.

## How I solved it

To finish, I traced [a deposit I hadn't seen before](https://etherscan.io/tx/0x690a70921bf72fc774a4592cf1584f9eb8cdd5660347cb1622c01a19f7bf2201), of about 207,860 PT-sUSDE:

1. The wallet tells PT-sUSDE: "the pool can take this amount from me". This has to happen in an earlier transaction.
2. The wallet tells the Aave pool: "deposit it".
3. The pool tells PT-sUSDE: "move it from the wallet to the aEthPT contract".
4. The pool tells the aEthPT contract: "create the same amount for the wallet", as a receipt.

I also traced [one of the 2022 Rari attack transactions](https://etherscan.io/tx/0xab486012f21be741c9e674ffda227e30518e8a1e37a5f1d58d0b0d41f6e76530). `borrow` sent the ETH before recording the debt, so the attacker called `exitMarket` in between and freed their collateral. The fix is to update your own records before you call anyone else.

## What an approval really allows

When an app asks you to approve USDC, you are giving another contract permission to move tokens out of your account, to a destination it chooses. That is why it matters who you give that permission to, and for how much. The amount can be unlimited.

Nothing moves when you sign. But from then on, the contract can move your tokens without asking you again.

### A real example

I traced a wallet that [approved Aave](https://etherscan.io/tx/0x6c48f5b0143c7ec85b5746f3b0708e853abaf71b011c31419ce85122e03f88e8) in January 2026, with no limit. Four months later, it [deposited 128 million USDC](https://etherscan.io/tx/0x8c8b62171cff85971cd7484e58ebc2d90d4fbdf03445f17cf1c8d9efbfa8704b) using that same permission.

The amount surprised me, but so did the time. The approval was still active, and nobody had to sign it again. An approval has no expiry date: it lasts until it is spent or the owner changes it.

### Unlimited or exact?

If I launched an app tomorrow, I would ask for the exact amount. My users would have no reason to trust me yet, so I shouldn't ask them for unlimited access to their tokens.

For an established exchange with solid backing, I see the case for unlimited approvals. Users sign less, click less and don't have to keep renewing the permission, so trading is faster and the experience is better.

Even a team you trust can ship a bug, and an unlimited approval exposes everything in your wallet to it.

It is a design decision: how much convenience you offer, and how much trust you ask for in return.
