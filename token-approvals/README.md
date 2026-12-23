# Let's talk about approving transactions

*December 2026*

These days I've been learning about transactions: what to approve and what not to, for what amounts, how contracts call each other's functions, and how that can be exploited to pull out all the funds a contract holds.

The strongest point of contracts is that they're immutable and have to be respected. That's also what makes security so hard. They're very solid, but if they have a bug, the amount of money at stake is huge. So you have to pay a lot of attention there.

And not only when you write a contract, also when you read one. Maybe not in depth, but you should understand what you're signing and where. An approval can have no amount limit and no time limit, so you may have signed something that keeps operating in the future without you noticing.

This is also being used to exploit people in other settings. It happened to me. I was contacted for a job interview, for a startup building an exchange. I already had some basic blockchain knowledge from a few years ago that I never got to explore, so I thought it was a good opportunity to see how these things work from the inside.

During the interview I noticed some strange attitudes. They gave me the project to install and run, and guided me through it. They showed you the portal and had you run an extension that generated a transaction. You thought you were connecting to the app, but you were really approving them to transfer from your account to a contract of theirs, with no limit. I only had test wallets connected, with no funds.

I don't want to be negative about it. It's just a real problem: sometimes you don't realize what you're signing, who you're signing it for, or when. And it doesn't only affect companies. Any of us can fall for a scam, or sign something without knowing what it is.

To see how this really works, I took my time following a [128 million USDC transaction](https://etherscan.io/tx/0x8c8b62171cff85971cd7484e58ebc2d90d4fbdf03445f17cf1c8d9efbfa8704b). It was a huge volume, and the [approval behind it](https://etherscan.io/tx/0x6c48f5b0143c7ec85b5746f3b0708e853abaf71b011c31419ce85122e03f88e8) had been signed about four months earlier. The wallet called Aave's pool, the pool used that approval to move the USDC into another Aave contract, and the wallet got a token back as a receipt.

I also followed the route of [one of the Rari attack transactions](https://etherscan.io/tx/0xab486012f21be741c9e674ffda227e30518e8a1e37a5f1d58d0b0d41f6e76530), from 2022. The attacker put in collateral and borrowed ETH. The contract sent the ETH before writing down the debt, and right in between, the attacker took the collateral back. That one gave me a better idea of how you can protect yourself, and how to protect contracts.

So, even if it's laborious, it's worth keeping track of what we sign if we're going to be using our personal wallet.
