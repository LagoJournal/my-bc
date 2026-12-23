# Token approvals

*December 2026*

So, approvals. Every time an app asks you to "approve USDC", this is what's going on.

It works like a direct debit. You tell your bank the gym can charge you, and later the gym goes and takes the money. Here the token contract is the bank and the app is the gym. Nothing moves when you sign. You're just giving permission.

The problem is that the permission stays there. It doesn't expire, it can be unlimited, and the app never has to ask you again. I looked at [a wallet that approved Aave in January](https://etherscan.io/tx/0x6c48f5b0143c7ec85b5746f3b0708e853abaf71b011c31419ce85122e03f88e8), no limit, and in May it [deposited 128 million USDC](https://etherscan.io/tx/0x8c8b62171cff85971cd7484e58ebc2d90d4fbdf03445f17cf1c8d9efbfa8704b) with that same permission. If the app ever has a bug, everything you hold of that token is exposed. And you can trust the team all you want, good teams ship bugs too.

How would I solve it? Ask for the exact amount, or remove the permission once you're done. It's one more signature, but there's nothing left to steal.

My take: it comes down to trust. If I launch an app tomorrow, nobody knows me, so I ask for the exact amount and that's it. If you're a big exchange with real backing, I get why you go unlimited. Fewer clicks, better experience. Just know what you're asking people for.
