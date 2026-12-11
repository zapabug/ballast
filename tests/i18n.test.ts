/// <reference types="node" />
// feat-pt-pt: the language from the device (PT-01), every text in both languages (PT-02), and the
// Portuguese forms of amounts and dates (PT-04).
import { test } from "node:test";
import assert from "node:assert/strict";
import { getLang, pickLang, setLang, type Lang } from "../src/i18n/lang.ts";
import { en } from "../src/i18n/en.ts";
import { pt } from "../src/i18n/pt.ts";
import { t } from "../src/i18n/index.ts";
import { dateTime, day, eur, eurField, eurShort, num, sats, usd } from "../src/i18n/format.ts";
import { parseEurCents } from "../src/cashout/rules.ts";
import { stackLine } from "../src/ui/walletText.ts";

const NB = "\u00a0"; // the no-break space format.ts puts in Portuguese amounts

function inLang<T>(lang: Lang, fn: () => T): T {
  const before = getLang();
  setLang(lang);
  try {
    return fn();
  } finally {
    setLang(before);
  }
}

test("PT-01 any Portuguese first language gives Portuguese; anything else English", () => {
  for (const tag of ["pt", "pt-PT", "pt-BR", "pt-AO", "pt_MZ", "PT-pt"]) assert.equal(pickLang([tag]), "pt", tag);
  for (const tags of [["en-US"], ["es-ES"], ["en-GB", "pt-PT"], [], [null], ["ptx"]]) assert.equal(pickLang(tags), "en", String(tags));
});

test("PT-01 English until the language is set", () => {
  assert.equal(getLang(), "en");
  assert.equal(t().pos.collect, "Collect");
  assert.equal(inLang("pt", () => t().pos.collect), "Receber");
});

/** Every key of en is in pt with the same kind of value, and no Portuguese text is empty. */
function sameShape(a: Record<string, unknown>, b: Record<string, unknown>, path: string): void {
  assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort(), `keys of ${path}`);
  for (const k of Object.keys(a)) {
    const x = a[k];
    const y = b[k];
    assert.equal(typeof y, typeof x, `${path}.${k}`);
    if (typeof x === "object" && x) sameShape(x as Record<string, unknown>, y as Record<string, unknown>, `${path}.${k}`);
    if (typeof y === "string") assert.ok(y.trim(), `${path}.${k} is empty`);
    if (typeof x === "function") assert.equal((y as () => string).length, (x as () => string).length, `${path}.${k} arguments`);
  }
}

test("PT-02 Portuguese has every English text, none empty", () => {
  sameShape(en, pt, "messages");
});

test("PT-05 the agreed terms", () => {
  assert.equal(pt.pos.collect, "Receber"); // zapa: "instead of cobrar receber"
  assert.equal(pt.pos.newSale, "Nova venda");
  assert.equal(pt.home.title, "Saldos");
  assert.equal(pt.home.withdraw, "Levantar");
  assert.equal(pt.autoWithdraw.title, "Levantamento automático");
  assert.equal(pt.home.history, "Transações"); // zapa: "historico reword to transacoes"
  assert.equal(pt.ledger.title, "Transações");
  assert.equal(pt.home.settings, "Definições");
  assert.equal(pt.settings.backupWords, "Palavras de recuperação");
  assert.equal(pt.settings.businessName, "Nome do negócio");
  assert.equal(pt.common.scan, "Ler QR");
  assert.equal(pt.common.paste, "Colar");
  assert.equal(pt.logout.deleteTitle, "Sair e apagar");
  assert.equal(pt.settings.dangerZone, "Zona de perigo");
});

test("PT-04 English keeps the forms the app always had", () => {
  inLang("en", () => {
    assert.equal(eur(1250), "€12.50");
    assert.equal(eur(123456), "€1234.56");
    assert.equal(eur(-50), "€-0.50");
    assert.equal(eurShort(15000), "€150");
    assert.equal(eurShort(15050), "€150.50");
    assert.equal(eurField(15000), "150.00");
    assert.equal(usd(1250), "USD 12.50");
    assert.equal(num(62638.5), "62,638.5");
    assert.equal(sats(1234567), "1,234,567 sats");
    assert.equal(day("2026-12-11"), "2026-12-11");
    assert.equal(dateTime("2026-12-11T17:04:05+00:00"), "2026-12-11 17:04");
    assert.equal(stackLine(11489, undefined), "Stack: 11,489 sats");
    assert.equal(stackLine(11489, undefined, "bolt"), `Stack: 11,489${NB}⚡`); // Balances
  });
});

test("PT-04 Portuguese writes 12,50 €, 1 234 sats and 11/12/2026", () => {
  inLang("pt", () => {
    assert.equal(eur(1250), `12,50${NB}€`);
    assert.equal(eur(123456), `1${NB}234,56${NB}€`);
    assert.equal(eur(-50), `-0,50${NB}€`);
    assert.equal(eurShort(15000), `150${NB}€`);
    assert.equal(eurShort(15050), `150,50${NB}€`);
    assert.equal(eurField(123456), "1234,56");
    assert.equal(usd(1250), "12,50 USD");
    assert.equal(num(62638.5), `62${NB}638,5`);
    assert.equal(num(2.8), "2,8");
    assert.equal(sats(1234567), `1${NB}234${NB}567 sats`);
    assert.equal(day("2026-12-11"), "11/12/2026");
    assert.equal(dateTime("2026-12-11T17:04:05+00:00"), "11/12/2026 17:04");
    assert.equal(stackLine(11489, undefined), `Bitcoin acumulado: 11${NB}489 sats`); // zapa
    assert.equal(stackLine(11489, undefined, "bolt"), `Bitcoin acumulado: 11${NB}489${NB}⚡`); // Saldos
    assert.equal(t().pos.collectAmount(eur(1250)), `Receber 12,50${NB}€`);
    assert.equal(t().home.today(1, eur(500)), `Hoje: 1 venda paga, 5,00${NB}€`);
    assert.equal(t().home.today(3, eur(500)), `Hoje: 3 vendas pagas, 5,00${NB}€`);
  });
});

test("PT-04 a prefilled amount reads back in both languages", () => {
  for (const lang of ["en", "pt"] as const) {
    inLang(lang, () => {
      for (const cents of [0, 5, 1250, 15000, 123456]) assert.equal(parseEurCents(eurField(cents)), cents, `${lang} ${cents}`);
    });
  }
});
