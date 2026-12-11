# Ballast — feat: design pass (the look, motion, back gestures, the brandmark)

Status: asked for by zapa 2026-12-10, after the audit fixes. Branch `feat/design-pass`.
What zapa settled is marked *(zapa)*. Everything else is Claude's proposal and needs zapa's
yes. zapa answered every question the same day, which is the go to build.

zapa's words: "we need to look at visitas app and jukester, ofc this is not a fun app like
jukester but the player feels nice and unique"; "opening animations, payment sending and
received animations"; "replace all icon with our brandmark.png"; "handle swipe actions as
back button"; "the wallet should read ballast as is on top left of pos with business
name/wallet in the center being able to easily copy and send". Earlier the same day: show
the Lightning address on the POS, "maybe show only the business name, and Copy copies the
full address"; Send is left over from M1; Settings should show the stack's euro value.

## Where the look comes from

- **Jukestr's player** (built from the Madstr.tv repo) is drawn as a machine:
  - an orange plastic body with a black outline and a hard black shadow;
  - dark windows set into the body;
  - domed buttons that sink when pressed;
  - a Play button that *is* the logo.

  That is why it feels physical and its own.
- **Visitas** (madfree/visits) is calm and practical: a dark background, one accent, nothing
  extra, and actions within thumb reach.
  - This describes the version on GitHub, last changed 2026-11-05.
  - zapa has a newer design that isn't pushed yet. This part is looked at again once it is.
- **Ballast takes the machine for the till only:** the POS keypad and Charge. Everything else
  takes Visitas's calm. Nothing is playful, because Ballast is a work tool *(zapa: "not a fun
  app")*: no stickers, no tilt, no glow, no second accent colour.

## Part A — The look

- **DES-01 Dark always** *(zapa)*, whatever the phone's setting, as in Visitas. The light palette goes.
  The invoice QR stays on a white card, for scanners (POS-08).
- **DES-02 Colours** live in one file, `src/ui/theme.ts`, and nowhere else:
  - background `#121212`, surface `#1c1c1c`, raised surface `#262626` and line `#333333`
    (Visitas's);
  - text `#ececec`, muted text `#9a9a9a`;
  - accent: the brandmark's own orange, `#FEA70B` (light) to `#FE7D04` (deep). It replaces
    `#e8743b`, and text on it is black, because white on orange is hard to read (2.6:1);
  - ink `#000000` for outlines and hard shadows (Jukestr's);
  - good, warn and bad keep their dark-mode values.
- **DES-03 Type** *(zapa: Jukestr's fonts)*.
  - Amounts and screen titles use **Unbounded**, Jukestr's display font. Everything else uses
    **Figtree**.
  - Both fonts are SIL OFL and bundled in the app (`assets/fonts`). Nothing is loaded from
    outside.
  - The wordmark keeps its look *(zapa: "as is")*.
- **DES-04 The till.** On the POS keypad screen, the amount and the keypad sit in one body,
  like Jukestr's player. zapa liked the mockup of it *(zapa 2026-12-10: "i really like what
  you did with the pos mock up")*.
  - **The body:** the brandmark orange, a 2.5 px black outline and a hard black shadow 5 px
    down and to the right. The corners are rounder at the top than at the bottom.
  - **The amount** sits in a dark window set into the body: the € amount large, with the sats
    line under it. The sats line always keeps its space, as now.
  - **The keys** are domed, matte and lit from the top left. A pressed key sinks 2 px and its
    shadow shrinks. C and ⌫ are a darker shade.
  - **Charge** is the widest key, at the bottom of the body, with the brandmark on it, the way
    Jukestr's Play is its logo. When it can't be pressed it is flat grey, not faded orange.
    That fixes the brown block from the design pass.
  - The item field and the status lines stay below the body.
- **DES-05 Buttons everywhere else:**
  - **Primary:** orange with black text, a black outline and a small hard shadow. It sinks
    when pressed.
  - **Plain:** an outline only.
  - **Danger:** as now.
  - **Disabled:** neutral grey.

  Every button stays at least 48 px tall. With Reduce motion on, a press only changes the
  colour.

## Part B — The header and the business name

- **DES-06 The header is the same on every screen** *(zapa)*:
  - The Ballast wordmark sits top left, as it is now *(zapa)*.
  - Every screen except the POS has a back arrow before it.
  - The header has the app's background colour, not white.
  - The blue "allast" reads poorly on dark (2.2:1). It takes a lighter shade of the same blue,
    `hsl(219, 95%, 70%)` (7:1).
- **DES-07 The business name sits in the centre of the header** *(zapa)*. It is the part of
  the merchant's Lightning address before the @ *(zapa)*: `name` from `name@domain`, in bold,
  in the brandmark's light orange `#FEA70B` *(zapa: "business name orange tone")*.
  - **Where it shows:** on every screen, including the POS invoice and Paid screens, so the
    customer sees who they are paying. This changes JW-02a, which keeps the address off those
    two screens.
  - **The old line goes:** the muted "Lightning address: …" line at the bottom of the POS is
    removed.
  - **Where it sits:** in the centre of the header, just above the till, as in the mockup
    *(zapa 2026-12-10)*.
  - **Tapping the name copies the full address** (`name@domain`) *(zapa: "simply tapping the
    business name … copies the address")*.
    - Nothing opens: no sheet, no menu.
    - For NUM-23 the name reads "Copied ✓", then goes back to the name.
    - Its touch area is at least 48 px tall, even though the name looks smaller.
  - **Where it comes from:** the copy saved on the device, as JW-02a uses now. Showing it never
    calls Breez.
  - **With no address saved,** the centre is empty. Settings still offers **Get a Lightning
    address**.
  - **A long name** is cut with "…" so it fits between the wordmark and the right edge.

## Part C — Motion

All motion uses React Native's own Animated, so no new native package is needed. It runs on
the native thread and stays short.

With Android's "Remove animations" (Reduce motion on the web) on, each animation becomes a
quick fade and nothing moves.

Motion never carries a state by itself: the words "Paid" and "Sent" are always on screen.

- **DES-08 Opening** *(zapa)*:
  1. Android's launch screen shows the brandmark centred on the dark background (DES-13).
  2. Ballast picks up from the same spot. The B drops a little and settles, bobbing twice, like
     a weight finding its level (ballast is what keeps a boat steady).
  3. "allast" slides out from behind the B.
  4. The wordmark moves up into its place in the header while the first screen fades in under
     it.

  - It takes at most NUM-20.
  - It plays only when the app starts, not when it comes back from the background.
  - A tap skips it.
  - It never waits for the wallet. The wallet connects meanwhile, and the POS shows
    "Connecting…" afterwards if it is still connecting.
- **DES-09 Paid** *(zapa: "received animations")*. When a sale is paid (POS-06):
  1. The QR card folds away.
  2. The brandmark drops into its place like a coin into a till, with one small bounce, and a
     ring pulses out from it once.
  3. "Paid" and the € amount come up under it, large.

  - The phone vibrates for LIM-08, now on Android too, not only the web.
  - It takes at most NUM-21.
- **DES-10 Sent** *(zapa: "payment sending")*. When a cash-out has gone through, the amount lifts
  off and flies out of the top of the screen. "Sent" settles in its place, with
  the amount and a check mark. It takes at most NUM-21.
- **DES-11 Presses.** Keys and buttons sink when pressed (DES-04, DES-05). On Android, each POS
  key also gives a short tick vibration of NUM-22.

## Part D — Back and swipes *(zapa: "handle swipe actions as back button")*

- **DES-12** Android's back gesture (swiping in from the edge), Android's back button and the
  header's back arrow all do the same thing. They go back **one step**, not a whole screen.
  - **Cash out:**
    - from the confirm screen, back goes to the amount;
    - from the "Your USD isn't enough" step, back also goes to the amount;
    - from the amount, back goes to the invoice or address step, and from there it leaves
      Cash out.
  - **Log out:** each step goes back to the one before it.
  - **Setup:** from Check, back goes to the words.
  - **POS, after a sale:** on Paid, Expired or Cancelled, back starts a new sale.
  - **POS, open invoice:** back cancels the charge straight away, the same as **Cancel**
    (POS-07). Nothing asks first *(zapa: "no need to warn")*.
  - **POS keypad:** back leaves Ballast, as Android's back does on an app's first screen.
  - **While a payment is being sent,** back does nothing until it has gone through or failed,
    so the result is always seen.
- **Screens don't pile up:**
  - **Wallet** opens the wallet over the POS.
  - Back from the Wallet, or from any screen opened from it, ends at that same POS. A new POS
    never opens on top.
  - After setup, the setup screens are gone, so the POS has no back arrow. That fixes the stray
    back arrow from the design pass.
- **Android 14's predictive back** shows the screen behind as you swipe. It is turned on if
  react-native-screens 4.30.1 handles it together with the steps above. Otherwise it stays off
  (`predictiveBackGestureEnabled`). This is checked on zapa's phone.
- **On the web,** the browser's back button does the same as the header's back arrow.

## Part E — Icons from the brandmark *(zapa)*

- **DES-13 Every icon is made from the brandmark:**
  - the app icon;
  - Android's adaptive icon: the B centred in the safe zone on `#121212`;
  - Android's themed (monochrome) icon, made from the B's outline;
  - the launch screen, the web favicon and the PWA icons.

  Expo's default icons go.
- **The source is zapa's 1254 px original** (2026-12-10), on white.
  - Its white is cut out, the holes in the B included, to a 1024 px transparent master,
    `assets/brandmark-1024.png`. It replaces the 320 px `assets/brandmark.png`.
  - The in-app copies (the wordmark, Charge, the Paid coin) are made from it at the sizes
    they need.
  - One script in `scripts/` makes every icon from the master, so a better master later is a
    single rerun. It uses ImageMagick on the box. Its outputs are committed, so a build
    doesn't need it.
- **The launch screen uses the app's background (`#121212`),** so the launch screen and the
  opening animation join without a jump.

## Part F — The rest of the 2026-12-10 design pass

That design pass looked at the web build in dark mode at zapa's phone size. These are its
findings that weren't fixed with the audit fixes.

- **DES-14 Home is the POS** *(zapa: "home is the pos view")*. The app opens into it
  (PIN-01), and every way back ends there.
  - The screen behind **Wallet** (today's `home.tsx`) is the Wallet screen. It loses its
    **Charge** button, because back, a swipe or the header arrow returns to the POS.
  - Its buttons are Cash out, Ledger and Settings.
  - **Send and Receive sats go** *(zapa: "would look better")*. Cash out already pays any
    invoice, and the POS already receives. Their screens (`send.tsx`, `receive.tsx`) are
    removed.
- **DES-15 One name per thing:**
  - the POS's **Wallet** button opens a screen titled "Wallet", not "Balance";
  - **Ledger** opens "Ledger", not "Sales";
  - "Charge" is only the POS's button. The Wallet screen has no "Charge (POS)" (DES-14).
- **DES-16 The stack shows its euro value** on the Wallet screen and in Settings, for example "Stack: 11,489
  sats ≈ €5.06" *(zapa)*. The month line ("This month €2.00 of €5.00 kept as bitcoin") shows
  only when the monthly stack is above €0.
- **DES-17** Cash out gets a **Paste** button beside the invoice or address field.
- **DES-18 Ledger:**
  - Export has **This month** and **Last month** buttons. Typed dates stay under **Other
    dates**.
  - Sale rows line up in columns: time, item, €, status.
- **DES-19 Settings** is split into sections:
  1. Money: Stable and the monthly stack;
  2. Lightning address;
  3. Backup;
  4. Advanced: the Breez API key and recovery;
  5. Danger zone, last, as now.
- **DES-20** Times use the 24-hour clock (17:04), in Madeira time (NUM-13).
- **DES-21** The PIN is typed on the POS's own keypad, digits only, not on the phone's
  keyboard, both at setup and at the admin gate.

- **DES-22 Ballast is a standalone app** *(zapa 2026-12-10: "why is just works mentioned …
  this is a stand alone app")*. Nothing on screen mentions Just Works. In Settings, the
  Lightning address becomes **Business name**:
  - **Before the merchant has one:** "Your business name becomes your wallet's Lightning
    address, so customers can pay you from any Lightning wallet, even away from the counter.
    It shows at the top of the POS." The button is **Enter business name** *(zapa)*. As with
    JW-03, Breez's server is asked nothing until it is tapped.
  - **Typing it:** a **Business name** field. Under it, as they type: "Your wallet address
    will be padaria-sol@breez.tips". Only `a-z`, `0-9`, `-`, `_` and `.` are allowed in an
    address (LUD-16), so the name is lower-cased, accents are dropped ("Café" → "cafe"),
    spaces become `-`, and anything else is left out. **Save** registers it. A taken name
    says "That name is taken. Pick another."
  - **Once saved:** the business name, the full address and **Copy**, with "Customers can pay
    this address from any Lightning wallet. Breez hosts it; payments go into this wallet."

## Part G — The 2026-12-11 pass, with zapa at the screen

zapa read `~/Projects/zapa-design.md` (how he judges a design) against the web build while it ran,
and picked design **B, "one till"**, from a side-by-side mock-up. These replace the parts of
DES-04, DES-06, DES-07, DES-08 and DES-14 to DES-16 they touch.

- **DES-23 Boxes run edge to edge on a phone.** The phone's own screen is rounded, so a rounded
  box inside it reads as a box in a box *(zapa)*. At or below 512 px wide (a 480 px column plus
  its padding), a box runs off both sides with square corners. Wider screens keep the rounded
  box.
- **DES-24 The POS is one till** *(zapa: design B)*:
  - No header. On a phone the orange body is the whole screen, from the top edge down, and the
    status bar's icons are dark on it.
  - Its dark display holds, from the top: the business name, centred, and a hollow gear on the
    right that opens the Balances screen (it replaces the **Wallet** button); the amount; one
    line with the sats, or with what stops Collect ("Connecting…", "No current rate. Tap to
    retry.", "Smallest amount is €0.10.", an error); and the description.
  - The description has no box. Empty, it reads "Description" with a "/" before it that blinks
    (NUM-24) as a hint to type. The **Item (optional)** field below the till goes.
  - The keys share the height that is left, so the keypad fills the screen down to **Collect**.
  - The gear has no socket round it; the gear itself has a subtle shadow *(zapa)*.
  - **Charge** is renamed **Collect** *(zapa: "more friendly")*; it keeps the brandmark.
- **DES-25 The wordmark** is shown on every screen but the POS *(zapa: remove it from the
  home screen)*. Like letters in a written word, "allast" sits on the B's line (1.5 px below the
  B's baseline at the header's size, by zapa's eye), leans with the B (10.6°, the slant of the
  B's bars) and sits 0.5 px into the B.
  - "allast" never grows on its own with the phone's font size, so it stays one word with the
    B (a picture). Found 2026-12-11 on zapa's phone (font size 150%): the opening's "allast"
    grew, dropped below the B's line and lost its bottom.
  - In the header the whole wordmark, B and "allast" together, grows with the phone's font size,
    as the text round it does *(zapa: at 150% it read small next to the business name)*. The
    opening's wordmark stays the launch screen's size.
- **DES-26 The business name** is orange capitals in Unbounded with no pill round it. A 3D edge
  was tried and taken off *(zapa: it read blurry)*. In the till it sits in the display; on every
  other screen it is a small heading centred under the header's bar, close under the wordmark
  *(zapa 2026-12-11: "closer together")*. A tap still copies the address (DES-07).
- **DES-27 The opening** plays in the centre and fades where it is, as the POS has no wordmark to
  fly to. It takes twice as long as before (NUM-20) *(zapa)*.
- **DES-28 Names on screen** *(zapa)*:
  - the screen behind the gear is **Balances** (was Wallet);
  - **Cash out** is **Withdraw** (its screen, "Confirm withdrawal", "Withdrawal pending",
    "Withdrawal failed");
  - **Ledger** is **History**, and its "Cash-outs" are **Withdrawals**;
  - the exported CSV files and their columns keep their names (LED-04..06).
- **DES-29 Balances** shows the sats line only when it differs from the stack, so the same
  number isn't shown twice, and the stack line has a honey pot: "🍯 Stack: 16,700 sats ≈ €7.28"
  *(zapa asked for a piggy bank or a honey pot; Unicode has no piggy bank)*. Settings keeps its
  stack line as it is *(zapa)*.
- **DES-30 Scan on Withdraw** *(zapa: "withdraw needs a scan button")*. A **Scan** button sits
  beside **Paste**. It reads a QR code with what Paste takes: a Lightning invoice, a Lightning
  address, or either as a `lightning:` link. A scan goes straight on as **Continue** does; the
  amount and confirm steps still come before anything is sent. A code that is neither says
  "That code isn't a Lightning invoice or address."
  - Android: Google's code scanner (expo-camera's `launchScanner`), which closes itself after
    one scan. The web build scans in a camera view over the screen, with **Cancel**.
  - The camera is used only while scanning. Ballast never records sound, so the microphone
    permission is left out.

## Numbers

- **NUM-20** Opening animation: at most 2.4 s (DES-08; zapa 2026-12-11: twice as slow as the first 1.2 s). PROPOSED.
- **NUM-21** Paid and Sent animations: at most 0.9 s each (DES-09, DES-10). PROPOSED.
- **NUM-22** Tick vibration on a POS key, on Android: 10 ms (DES-11). PROPOSED.
- **NUM-23** How long the business name reads "Copied ✓" after a tap: 1.5 s (DES-07). PROPOSED.
- **NUM-24** Blink of the "/" after the description's placeholder: 530 ms on, 530 ms off, like a text caret (DES-04). PROPOSED.
- LIM-08 (200 ms when a sale is paid) now applies on Android too.

## Not in this feat

- Printing receipts: kept as a note for later (zapa 2026-12-10).
- A sound when paid. POS-06 allows sound or vibration; this feat adds vibration only.
- Light mode.
- Other swipes, for example swiping between the POS and the wallet.
- A sheet, a Share button or a QR for the Lightning address. Tapping the name only copies it
  *(zapa 2026-12-10)*.

## Building it

- **One new native package: `expo-splash-screen`** (Expo's own, pinned 58.0.15), for the
  launch screen (DES-13). Motion uses React Native's Animated. Vibration uses React Native's
  Vibration (Android's VIBRATE permission is already there). Copying uses expo-clipboard, as
  Settings already does. Back uses expo-router's `usePreventRemove`.
- **The fonts need `expo-font`.** It was already installed as part of Expo, and is now pinned
  (58.0.12). The fonts are static TTF instances of Jukestr's variable fonts, made with
  fonttools; Android can't read woff2.
- **The icons and the launch screen need a new dev build** (prebuild, then Gradle). The rest
  comes from Metro.

## Verify

- `npm test`:
  - where back goes from each step, as a pure rule per screen;
  - the business name from an address (the name part, cut when long);
  - every text colour on its background is at least 4.5:1.
- `npx tsc --noEmit`, `npx expo lint`, `npm run check:seed`, the web export, and e2e m1, m2 and
  m5. Those three are updated for the header and for the PIN on the keypad.
- Screenshots of every screen at 448×997, dark, before and after.
- zapa, on the phone:
  1. Start the app: the opening plays. Background it, then reopen it: the opening doesn't play
     again.
  2. Take a sale: the Paid animation plays and the phone buzzes.
  3. Do a cash-out: the Sent animation plays.
  4. Swipe back on every step of Cash out, Log out and setup, and on an open invoice (it
     cancels).
  5. Tap the business name: it reads "Copied ✓", and the full address pastes into another
     app.
  6. Check the new launcher icon, the themed icon and the launch screen.
  7. Turn on "Remove animations": only fades are left.

## Changes to earlier specs

- **JW-02, JW-03:** no Just Works wording in the app. The address is set up as the business name
  (DES-22).
- **JW-02a:** the address shows as the business name in the till's display on the POS and under
  the header bar elsewhere (DES-24, DES-26). Tapping it copies the address. The muted line above
  **Wallet** goes (DES-07).
- **KEY-05:** the web build still asks the browser to keep its storage, but the warning "This
  browser may delete your wallet…" is no longer shown *(zapa 2026-12-11: the merchant has
  already backed up the 12 words at setup)*.
- **POS-02:** the item label is the till's **Description** (DES-24), still at most
  LABEL_MAX_CHARS.
- **docs/03 and docs/08:** **Charge** reads **Collect** on screen (DES-24); "Cash out" reads
  Withdraw and "Ledger" reads History (DES-28). The spec's own words stay as they are.
- **STK-11:** Send is gone, so nothing pays "from sats first" any more. Every payment out is a
  cash-out, which pays from USD first (STK-09, STK-10). In STK-05, STK-16 and STK-17, "Send"
  no longer applies.
- **PIN-02, PIN-03:** Receive sats and Send are gone from the list of screens.
- **POS-06:** the vibration on paid works on Android too (DES-09).
- **POS-07:** back on an open invoice cancels it, like **Cancel** (DES-12).
- **M1-EC5** (docs/08) stays as history: it was checked with the Send screen, which this feat
  removes.

## Questions for zapa

All answered 2026-12-10:
- the business name is the part before the @;
- dark always;
- Jukestr's fonts;
- home is the POS;
- Send and Receive sats leave the Wallet screen;
- back on an open invoice cancels without asking;
- the brandmark is zapa's 1254 px original, cut to transparent.
