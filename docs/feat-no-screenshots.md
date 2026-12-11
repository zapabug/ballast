# feat-no-screenshots — no screenshots of the backup words

Branch `feat/no-screenshots`, from `feat/auto-withdraw`. Spec written 2026-12-11.

zapa (2026-12-11, testing on his phone): "a big issue of being able to screenshot backup words".
A screenshot of the 12 words is a copy of the money. Phones back up their photos to the cloud and
share them in a tap, so it can leave the device without the merchant meaning it to (HR-01).

## Behaviour

- **NS-01 Where.** On Android, screenshots and screen recording are blocked while the 12 words,
  or some of them, are on screen or being typed:
  - setup: the screen that shows the 12 words (KEY-06) and the backup check (KEY-03);
  - Restore, while the words are typed (its PIN steps are not blocked);
  - Settings, while **Backup words** are shown (KEY-04), until **Hide** or the screen closes;
  - Log out's check of 3 words (STK-15).
- **NS-02 How.** Android's secure-window flag, through Expo's `expo-screen-capture`. A screenshot
  gives Android's own message that the app doesn't allow it, a recording shows black, and the
  recent-apps view shows the screen blank. Ballast adds no words of its own about it.
- **NS-03 Everywhere else** screenshots work as before: the POS, Balances, History and the rest
  of Settings.
- **NS-04 Web.** A browser can't block screenshots; the web build is unchanged. KEY-06's notice
  is the only guard there.

## Not in this feat

- Keyboards that learn typed words (Restore and the checks already turn autocorrect off).

## Verify (zapa, on the phone)

1. Settings → **Show backup words**: a screenshot is refused. **Hide**, then a screenshot works.
2. Log out → **I have my 12 words**: a screenshot is refused on the word check. Back out without
   logging out.
3. The POS and Balances: screenshots work.
4. Setup and Restore are blocked the same way; they need a fresh install to reach, so they're
   checked on the next one.

## Changes to earlier specs

- **KEY-04, KEY-06, KEY-03, STK-15:** their screens block screenshots on Android (NS-01).
