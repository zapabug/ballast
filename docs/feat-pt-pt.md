# feat-pt-pt — Ballast in Portuguese (Portugal), by the device's language

Branch `feat/pt-pt`, from `main`. Spec written 2026-12-11.

zapa: "we need to translate it at least to portugues portugal based on device lang". Ballast's
first merchants are in Madeira, so a Portuguese phone should get a Portuguese till.

zapa's answers (2026-12-11):
- **every** Portuguese phone (Portugal, Brazil, Angola…) gets the Portugal text;
- the merchant is addressed **formally**;
- the terms in PT-05 are right, with History as **Transações** and Collect as **Receber**;
- the release goes to his phone first, and to Zapstore once he has checked it.

## Behaviour

- **PT-01 Language from the device.** When Ballast starts, it reads the device's preferred
  languages (Android's language setting; on the web, the browser's). If the first one is any
  Portuguese (`pt`, `pt-PT`, `pt-BR`, `pt-AO`…), Ballast is in Portuguese (Portugal). Otherwise
  it is in English, as now. There is no language setting in the app: a change of the phone's
  language applies the next time Ballast opens.
- **PT-02 Everything Ballast writes is translated:** every screen, button, field, heading,
  message and error of Ballast's own, the opening, and what screen readers say.
- **PT-03 What stays as it is:**
  - the name Ballast, and the units sats, BTC and USDB;
  - **the 12 backup words, in English.** They are the standard English BIP-39 words, which every
    bitcoin wallet can restore. A Portuguese phone shows the same words;
  - the business name and addresses as the merchant typed them;
  - error text that comes from Breez or the network: Ballast's own sentence around it is
    Portuguese, the quoted detail is not;
  - the CSV export: its columns and number format are a machine format (LED-04, LED-05). Its
    Portuguese form is LED-05's own open question;
  - the invoice's description (`Coffee · €0.50`, POS-05): the customer's wallet shows it, and
    Ballast reads it back when restoring;
  - what a History record keeps as written: a withdrawal's target label (`On-chain bc1q…7xq7
    (auto)`) and its error text are saved once, in the language of that moment.
- **PT-04 Numbers and times as Portugal writes them.** Euros as `12,50 €` (comma decimal, the
  sign after the amount), thousands with a space (`1 234 567 sats`, `62 638 €/BTC`), times in 24
  hours (`17:04`), dates as day/month/year (`11/12/2026`). In English they stay as now (`€12.50`,
  `1,234,567 sats`). Typing accepts `12,50` and `12.50` in both languages, as now.
- **PT-05 The words.** European Portuguese (`ecrã`, `telemóvel`, `definições`), not Brazilian.
  The merchant is addressed formally, the way Portuguese banks' and shops' software does
  (`Introduza o preço`, `Toque em Receber`). The main terms:

  | English | Português |
  |---|---|
  | Collect | Receber *(zapa: "instead of cobrar receber")* |
  | New sale | Nova venda |
  | Balances | Saldos |
  | Withdraw | Levantar |
  | Auto-withdraw | Levantamento automático |
  | History | Transações *(zapa: "historico reword to transacoes")* |
  | Settings | Definições |
  | Backup words / the 12 words | Palavras de recuperação / as 12 palavras |
  | Monthly stack | Reserva mensal em bitcoin |
  | Stack (the bitcoin kept) | Bitcoin acumulado *(zapa: "instead of reserva bitcoin acumulado, reserva mensal stays")* |
  | Business name | Nome do negócio |
  | Scan | Ler QR |
  | Paste | Colar |
  | Network fee | Taxa de rede |
  | Log out and delete | Sair e apagar |
  | Danger zone | Zona de perigo |

  Other words, from the same rules *(guesses, for zapa to check)*: invoice → **fatura
  Lightning**; Stable → **Saldo estável**; Log out → **Sair**; exchange or
  offramp → **corretora ou serviço de câmbio**; on-chain stays **on-chain**.

## Not in this feat

- Other languages: the texts are kept so that one can be added the same way.
- A language choice inside the app.
- The CSV's Portuguese format (LED-05).
- The Zapstore listing's text in Portuguese.

## Verify (zapa, on the phone)

1. With the phone in Português (Portugal), open Ballast: the till says **Receber**, amounts read
   `12,50 €`, and Definições, Saldos, Levantar and Transações are all in Portuguese.
2. Read every screen once for wording that sounds wrong or Brazilian.
3. Switch the phone to English and open Ballast again: it is in English.
4. Back up and restore: the 12 words are the same English words in both languages.

## Changes to earlier specs

- The on-screen wording in docs/03..08 and the feats is the English text. The Portuguese text
  follows it (PT-02), with the terms in PT-05.
- **DES-29:** the Balances stack line has no honey pot any more and shows ⚡ for sats:
  "Bitcoin acumulado: 21 250 ⚡ ≈ 9,24 €" / "Stack: 21,250 ⚡ ≈ €9.24" *(zapa 2026-12-11: "remove
  the gif and instead of sats put a highvoltage", on that line only)*. Settings keeps "sats".
- **DES-22:** once the address is saved, Settings shows the business name, the address and
  **Copy**, without the note under them *(zapa 2026-12-11: "this is not needed")*.
- **DES-07:** screen readers call the till's gear **Balances** (Saldos), the name of the screen it
  opens since DES-28, instead of Wallet.
