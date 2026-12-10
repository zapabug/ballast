# Ballast — 07 Keys, setup and backup

## Setup flow

0. Only when the app has no Breez API key: the **Breez API key** screen (feat-first-run
   FR-04). **Save key** or **Add it later**.
1. First screen: **Create wallet** or **Restore from 12 words**.
2. Create: the app generates 12 words (NUM-15) and shows them, then asks the merchant to
   pick 3 random words to confirm (KEY-03). The wallet is then `ready`.
3. Monthly stack (feat-stack STK-03, NUM-17; it replaced the Stable Balance threshold, STB-02).
4. Done → POS.

## Requirements

- **KEY-01** The seed is generated on the device by the SDK or a BIP-39 library, never by
  a server (HR-01).
- **KEY-02** Where the seed lives:
  - **Android:** Android Keystore-backed secure storage.
  - **Web:** browser storage, encrypted with a key derived from a PIN the merchant sets
    (PROPOSED: PBKDF2-SHA256, 600,000 iterations, AES-GCM). OPEN (decide during build):
    PIN length; proposed = 6 digits.
- **KEY-03** The backup check asks for 3 randomly chosen word positions. A wrong answer
  shows the words again. Until it passes, the wallet stays in `backup-pending` (HR-06).
- **KEY-04** **Show backup words** in settings needs the PIN (web) or device unlock
  (Android).
- **KEY-05** On web, the app must ask the browser for persistent storage and show a
  permanent warning if it's refused: "This browser may delete your wallet. Keep your
  12 words safe."
- **KEY-06** The app must tell the merchant, once at setup, that the words are the only
  way back to the money, and that nobody, including us, can recover them.
- **KEY-07** Unilateral exit (the on-chain route that doesn't need Spark operators):
  OPEN (decide during build). Proposed = not in the MVP; one line in settings says that
  funds can be recovered on-chain with the 12 words through the Breez SDK's exit, and
  links to the docs.
- **KEY-08** No accounts, emails or phone numbers. The wallet is the 12 words.
