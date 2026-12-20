# Problem, Research & Decisions

This note covers how Wayline came together, what existing tools already do, the problems I ran into while thinking it through, and why we built it the way we did.

---

## 1. Where the idea came from

When you travel long distance by public transport — say a flight followed by a train, or a train followed by a bus — almost every travel app treats the trip as a solo task. Apps tell you *how* to get from A to B, and when the next train leaves, but not *who else* is taking the same middle leg or waiting at the same junction for an hour.

At the same time, when I looked up smaller bus routes or transfer stops online, useful practical details were scattered across random vlogs, Reddit threads, or WhatsApp groups. The small things you actually want to know — like whether a 45-minute transfer is enough to grab food outside Platform 1, or whether there's a quiet waiting hall with charging points — are rarely easy to find.

So the idea behind Wayline became simple:
1. Break a trip into **legs** (flight, train, bus) instead of just origin → destination.
2. Match people who share **part of the route** around the same time, even if they started or end in different places.
3. Keep everyone anonymous behind a **`@tag`** until **both** people accept.
4. Keep **transfer stop tips** in the same place, along with nearby places to eat or visit when you have a layover.

---

## 2. Looking at existing tools

I didn't want to claim nothing like this exists, so I looked at what people already use today:

- **BlaBlaCar / QuickRide / Uber Intercity:** Great if someone owns a car and is driving directly from A to B. They already have verification and payments figured out. But they don't help when you're taking a flight + train + bus and just want company on one leg or a transfer.
- **Couchsurfing Hangouts / Meetup:** Good for meeting people in the same city, but not tied to specific transit legs or schedules. Also, showing full profiles publicly upfront creates privacy and harassment issues, especially for solo travellers.
- **MakeMyTrip / IRCTC / Ixigo / Rome2rio:** Reliable for schedules, booking, and PNR tracking, but completely solitary — no way to coordinate with other travellers on the same leg or share a cab from a transfer stop.
- **Reddit / WhatsApp / Telegram groups:** People do use these today to find co-travellers, and trust is decent inside a closed group. The downsides are unstructured spam, no schedule/route filtering, and everyone seeing your phone number upfront.

The gap Wayline focuses on is the **segment-level match across public transport + privacy by default + transfer stop info**, not replacing booking apps or carpooling.

---

## 3. Problems spotted early (and what we decided)

1. **Privacy & exposing personal details:**
   Showing real names, emails, or phone numbers before people talk felt unsafe.
   *Decision:* Everyone uses a public anonymous `@tag` (like `@blue_elephant`, with a **Suggest tag** option). Real name and contact details stay hidden on the server until **both** people accept a connection request. Disconnecting immediately revokes access.

2. **Skipping a Reddit-style karma / profile rating system:**
   We discussed adding likes/dislikes or karma on profiles, like Reddit. We decided **against** it because:
   - People can easily misuse ratings on a small platform.
   - There's no reliable way to verify whether a rating is honest.
   - It turns a travel coordination app into a popularity contest where new or quiet users get ignored.
   *Decision:* No profile ratings or karma scores. Only **travel tips** have helpful/dislike feedback, and dislike counts aren't shown publicly — a tip auto-hides if dislikes exceed 60% of helpful votes.

3. **Age & account safety:**
   *Decision:* Enforce an 18+ date-of-birth gate once at signup (email or first-time Google sign-in), not repeatedly on every trip form. Returning Google users sign straight in without being asked for DOB or `@tag` again.

4. **Chat privacy:**
   After two people accept, they need a way to coordinate a meeting point or split a cab without immediately moving to WhatsApp.
   *Decision:* Built-in chat unlocks only after mutual acceptance, and uses client-side **ECDH P-256 + AES-GCM** encryption so the server only stores ciphertext when both browsers have registered keys.

5. **Cold-start (what if nobody matches your trip yet?):**
   A matching app with only a few users feels empty.
   *Decision:* Make `/hubs` useful even with zero matches — station/stop tips, a **1–25 km radius slider**, and nearby places pulled from OpenStreetMap (with a curated fallback so it doesn't break offline). For launch liquidity, the plan is to focus on busy commuter and campus corridors first instead of trying to cover every route at once.

6. **Fake/gibberish travel tips:**
   People can type random characters and hit post.
   *Decision:* Validate tips on both frontend and backend (minimum length, real word count, vowel ratio, repeated-character checks) and clearly separate **Wayline traveller tips** from **External links / OpenStreetMap places**.

7. **Scope:**
   We didn't try to build ticket booking, payments, or live GPS tracking inside the first version. Those depend on external partnerships or heavy compliance, and aren't needed to prove the core route-matching and privacy flow.
