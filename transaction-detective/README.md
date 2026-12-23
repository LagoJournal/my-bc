# Following 128 million USDC

*December 23, 2026*

Today I followed someone else's money. A wallet put [128 million USDC into Aave](https://etherscan.io/tx/0x8c8b62171cff85971cd7484e58ebc2d90d4fbdf03445f17cf1c8d9efbfa8704b) and paid about one cent in fees. I wanted to know how that money really moved: who gave each order, and who was allowed to.

I got it wrong at first. I saw something come back to the wallet and thought it was the USDC. It wasn't. It was another token, aEthUSDC, a kind of receipt for the deposit. The USDC itself was sitting in a different contract, and it wasn't even the one the wallet had called.

Then I got lost in the Logs tab on Etherscan, reading it as if it were a list of calls. Logs only announce what happened. They don't tell you who asked for it. I had Claude coaching me with questions, and what finally made it click was thinking of a direct debit. I tell my bank that the gym can charge me, and later the gym asks the bank for the money. Here the wallet is me, the USDC contract is the bank and Aave is the gym.

After that I started writing every transaction as "X tells Y: do this". This is [a deposit I hadn't seen before](https://etherscan.io/tx/0x690a70921bf72fc774a4592cf1584f9eb8cdd5660347cb1622c01a19f7bf2201):

> The wallet tells PT-sUSDE: the pool can take 207,860 from me.
>
> The wallet tells the pool: deposit them.
>
> The pool tells PT-sUSDE: move them to the aEthPT contract.
>
> The pool tells aEthPT: create the receipt for the wallet.

That first line is the one that stayed with me. When an app asks you to approve USDC, nothing moves when you sign. But from then on, that contract can move your tokens without asking you again, and the amount can be unlimited. The wallet with the 128 million had [approved Aave in January](https://etherscan.io/tx/0x6c48f5b0143c7ec85b5746f3b0708e853abaf71b011c31419ce85122e03f88e8), with no limit, and made this deposit in May. Four months later the permission was still active. It has no expiry date.

So what would I do in my own app? If I launched it tomorrow, I'd ask for the exact amount. Nobody has a reason to trust me yet. For an established exchange with solid backing I see the case for unlimited: fewer signatures, fewer clicks, a better experience. But even a team you trust can ship a bug, and an unlimited approval exposes everything in your wallet to it.

I also looked at what one of those bugs looks like. In 2022, Rari's lending pools lost about 80 million dollars, and I went through [one of the attack transactions](https://etherscan.io/tx/0xab486012f21be741c9e674ffda227e30518e8a1e37a5f1d58d0b0d41f6e76530). The contract sent the borrowed ETH first and wrote down the debt after. In between those two steps, the attacker called another function, `exitMarket`, and took their collateral back as if they owed nothing. The fix is mostly a matter of order: write down the debt, then send the money.

Next I want to write one of these permissions myself: a contract that gives an AI agent an allowance, with a limit it can't get around.
