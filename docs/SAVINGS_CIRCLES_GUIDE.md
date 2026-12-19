# How Savings Circles Work

An end-user guide to Ahjoor's Savings Circles — a trustless, community savings (ajo/esusu-style) model where a group of people contribute together on a schedule and take turns receiving the pooled payout.

## What is a Circle?

A **Circle** is a group of members who each contribute the same amount on a recurring schedule, called a **Round**. Every round, the pooled contributions from all members are paid out to one member as their **Payout**. This repeats until every member has received a payout exactly once.

Ahjoor never holds your keys or moves funds without your approval — contributions and payouts move through your connected wallet, and the rules of the circle (amount, schedule, payout order) are enforced by a smart contract rather than a person.

Circles are organized under categories to help you find or group them: **Family, Friends, Work, Community, Students, Business, Emergency, Other**.

## Roles in a Circle

| Role | What they can do |
|---|---|
| **Organizer** | The circle's creator. Manages roles, approves/rejects join requests, runs the Payout Order Draw, generates invite links, edits circle rules/FAQ, sends announcements, pauses/resumes the circle, extends a round, removes members, moderates discussion, resolves disputes, and closes or archives the circle. |
| **Co-Organizer** | Promoted by the Organizer. Has nearly all the same management powers, except they can't be demoted or removed from the circle the way the Organizer can promote/demote others. |
| **Participant** | A regular member. Can contribute, view and claim payouts, leave the circle, report issues, and take part in discussion and polls. |

## Creating a Circle

From the Circles page, choose **Create a Circle**. You'll go through a short wizard:

1. **Choose a Template** — pick a quick preset (Weekly Starter, Monthly Builder, Biweekly Boost) or **Custom** to configure everything yourself.
2. **Create a Circle** — set a **Circle Name**, optional **Description**, and a **Category**.
3. **Circle Settings**:
   - **Contribution Amount** — how much each member pays per round.
   - **Max Members** — the size of the group (also the number of rounds/payouts).
   - **Round Duration (days)** — how often contributions are due.
   - **Private circle** (optional) — if on, people must send a join request rather than joining instantly.
   - **Late contribution penalty** (optional) — a fixed amount or percentage fee charged if a contribution is late.
   - **Circle Reserve / Emergency Fund** (optional) — see below.
4. **Review & Confirm** — check a summary of your settings, see the estimated network fee, and preview the schedule before creating the circle.

Once created, invite members to start saving together — the payout order isn't set yet at this point (see **Payout Order Draw** below).

### Circle Reserve / Emergency Fund

If enabled, a small percentage of every contribution is set aside into a shared reserve. If a member misses a payment, the reserve automatically covers the shortfall so the payout still goes out on schedule. Any reserve left over when the circle finishes is split back to members proportionally.

## Joining a Circle

There are a few ways to join:

- **Public circles** — browse the **Discover** tab, review the contribution amount, round duration, and open slots, then select **Confirm Join**.
- **Private circles** — select **Request to Join**, optionally with a note to the organizer. You'll see your request's status (pending/approved/rejected) while you wait.
- **Invite link** — an organizer can share a link (set to expire after 24 hours, 7 days, 30 days, or never, with a max number of uses). Opening the link joins you to the circle, or tells you if the link has expired, was revoked, or was already used up.
- **Direct invite** — an organizer can invite you directly by email, SMS, or wallet address.

Before joining, you may be shown the circle's rules and asked to confirm you've read and agree to follow them.

## Making Contributions

Each round, you pay your contribution from your connected wallet. On the circle page, select **Make Contribution** — once paid, the button changes to **Contribution Made** for that round.

- **Auto-Pay**: you can authorize your wallet to automatically send your contribution each round without confirming every time. You set the authorized amount per round, and can pause or cancel Auto-Pay at any time. If an automatic payment fails, you'll be notified to pay manually so you don't miss the round.
- **Overpaying** a round creates a contribution credit, which is automatically applied to your next round's amount due. Any unused credit is refunded when the circle completes.
- Your wallet needs a USDC trustline to receive payouts — if it doesn't have one yet, you'll see a banner prompting you to add it (this is a one-time Stellar network requirement, not an Ahjoor fee).

## Payout Order and Claiming Payouts

Before the circle's first contribution is made, the organizer runs the **Payout Order Draw** — this randomly assigns each member a round in which they'll receive the payout. The draw is seeded and timestamped so the result can be independently verified as fair. The order locks once contributions begin, though the organizer can re-run the draw before that point.

When it's your turn, select **Claim Reward** to receive the full pooled payout (your contribution amount × number of members). You can choose where you receive it:

- **Wallet** — paid directly to your connected wallet, or
- **Bank transfer (off-ramp)** — converted and sent to your bank account via a partner service (may carry a conversion fee).

A countdown shows time remaining to the next payout deadline, and you can add it to your calendar.

## Missed Payments, Penalties, and Trust

- **Late penalty**: if the circle has one configured, a late contribution is charged either a fixed amount or a percentage fee.
- **Reserve coverage**: if the circle has a reserve enabled, it covers a missed payment automatically so the payout stays on schedule.
- **Reporting an issue**: any member can report an issue on a round (missed payment, wrong amount, or other) with a note. The organizer reviews and resolves disputes.
- **Trust score**: your reliability — based on on-time payment rate, circles completed, and disputes — is visible to organizers reviewing your join requests. Scores are labeled New participant, Building trust, Reliable, or Highly trusted. Two or more late payments, or a low score, shows organizers a reliability warning.
- **Circle health**: each circle shows a health indicator (Healthy / Needs attention / At risk) based on on-time contributions, payout reliability, and disputes — a quick signal of how smoothly the circle is running.

## Leaving a Circle

- **Before the circle starts**: you can leave freely — you just give up your slot.
- **After the circle starts**: leaving forfeits any contribution already made for the current round, may incur an exit penalty if the circle has a late-penalty rule, and lowers your trust score, which can limit which circles you're able to join afterward.
- You can't leave once the payout order is locked and other members are still waiting on payouts scheduled after yours, since that would break the rotation for them.

## Pausing a Circle

In an emergency, the organizer can pause a circle. This suspends contribution deadlines and reminders for everyone until it's resumed — deadlines are pushed back by however long the pause lasts. A reason is required and shown to all members, and resuming requires the organizer to confirm restarting the schedule.

## Discussion, Polls, and Announcements

Each circle has a **Discussion** tab for members to talk, reply to each other, and search past messages. Organizers can pin up to 3 important messages, remove inappropriate messages, and mute disruptive participants. Organizers can also run **polls** for group decisions and post **announcements** that go out separately from regular discussion.

## Ending a Circle

Once every member has received their payout, the circle completes. The organizer can then:

- **Archive** it, hiding it from active lists.
- Offer **Auto-Renew**, letting members opt in to automatically start a new identical cycle with the same settings (and a fresh Payout Order Draw).

An organizer can also **Close** a circle early if needed — this ends it permanently and cannot be undone.

## Notifications

You'll get notified for key events: round complete, payout ready, your turn, missed contribution, join requests, member left, announcements, circle paused/resumed, and invites. Notifications can be snoozed, and you can set quiet hours so you're not disturbed outside the times you choose.
