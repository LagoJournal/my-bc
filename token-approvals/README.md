# Let's talk about approving transactions

*December 2026*

These days I've been learning about transactions: what to approve and what not to, for what amounts, how contracts call each other's functions, and how that can be exploited to pull out all the funds a contract holds.

The strongest point of contracts is that they're immutable and have to be respected. That's also what makes security so hard. They're very solid, but if they have a bug, the amount of money at stake is huge. So you have to pay a lot of attention there.

And not only when you write a contract, also when you read one. Maybe not in depth, but you should understand what you're signing and where. An approval can have no amount limit and no time limit, so you may have signed something that keeps operating in the future without you noticing.

This is also being used to exploit people in other settings. It happened to me. I was contacted for a job interview, for a startup building an exchange. I already had some basic blockchain knowledge from a few years ago that I never got to explore, so I thought it was a good opportunity to see how these things work from the inside.

During the interview I noticed some strange attitudes. They gave me the project to install and run, and guided me through it. They showed you the portal and had you run an extension that generated a transaction. You thought you were connecting to the app, but you were really approving them to transfer from your account to a contract of theirs, with no limit. Luckily, I only had test wallets connected, with no funds.

I don't want to be negative about it. It's just a real problem: sometimes you don't realize what you're signing, who you're signing it for, or when. And it doesn't only affect companies. Any of us can fall for a scam, or sign something without knowing what it is.
