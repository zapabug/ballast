// Ledger (docs/06): sales newest first, filter by day or by cash-out (LED-03), the day's paid total,
// each cash-out's totals check (LED-07), and the CSV export (LED-04..06). feat-design-pass DES-18:
// sale rows in columns, and This month / Last month exports with typed dates under Other dates.
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { useLedger } from "@/state/LedgerContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { AdminGate } from "@/ui/AdminGate";
import { dayTotal } from "@/ledger/rules";
import { dayOf, isoInZone } from "@/ledger/time";
import { cashoutCheck } from "@/ledger/totals";
import { cashoutsCsv, currentMonthRange, lastMonthRange, salesCsv } from "@/ledger/csv";
import { deliverFiles } from "@/ledger/download";
import { t } from "@/i18n";
import * as fmt from "@/i18n/format";
import type { SaleRow } from "@/ledger/types";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage, usePalette } from "@/ui/kit";
import { colors, fonts } from "@/ui/theme";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function shiftDay(day: string, by: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}

/** DES-18: one sale per row, in columns: time, item, €, and its status when it isn't plain paid. */
function SaleLine({ s }: { s: SaleRow }) {
  const m = t().ledger;
  const paid = s.status === "paid";
  const time = s.created_at.slice(11, 16);
  const notes = [paid ? "" : m.saleStatus[s.status], s.late ? m.late : "", s.rate_source === "restored" ? m.restored : "", s.cashout_id ? m.cashedOut : ""].filter(Boolean).join(" · ");
  return (
    <View style={styles.row}>
      <Text style={[styles.cell, styles.time]}>{time}</Text>
      <View style={styles.item}>
        <Text style={[styles.cell, !paid ? { color: colors.muted } : null]} numberOfLines={1}>
          {s.label || "—"}
        </Text>
        {notes ? <Text style={styles.note}>{notes}</Text> : null}
      </View>
      <View style={styles.money}>
        <Text style={[styles.cell, styles.eur, !paid ? { color: colors.muted } : null]}>{fmt.eur(s.amount_eur_cents)}</Text>
        <Text style={styles.note}>{fmt.sats(s.sats)}</Text>
      </View>
    </View>
  );
}

function LedgerInner() {
  const guard = useReadyGuard();
  const m = t();
  const { sales, cashouts } = useLedger();
  const c = usePalette();
  const [today] = useState(() => dayOf(isoInZone(Date.now())));
  const [day, setDay] = useState<string | null>(today);
  const [cashoutId, setCashoutId] = useState<string | null>(null);
  const month = currentMonthRange(today);
  const [from, setFrom] = useState(month.from);
  const [to, setTo] = useState(month.to);
  const [error, setError] = useState<string | null>(null);
  const [otherDates, setOtherDates] = useState(false);
  if (guard) return <Redirect href={guard} />;

  const shown = sales.filter((s) => (cashoutId ? s.cashout_id === cashoutId : day ? dayOf(s.created_at) === day : true));
  const total = day && !cashoutId ? dayTotal(sales, day) : null;
  const rangeOk = DAY.test(from) && DAY.test(to) && from <= to;
  const exportRange = async (r: { from: string; to: string }) => {
    setError(null);
    try {
      await deliverFiles([salesCsv(sales, r.from, r.to), cashoutsCsv(cashouts, r.from, r.to)]);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Screen>
      <Title>{m.ledger.title}</Title>
      {cashoutId ? (
        <>
          <Body>{m.ledger.salesInWithdrawal(cashoutId.slice(0, 8))}</Body>
          <Button kind="plain" label={m.ledger.backToDays} onPress={() => setCashoutId(null)} />
        </>
      ) : (
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <Button kind="plain" label="‹" onPress={() => setDay(shiftDay(day ?? today, -1))} />
          <Body>{day ? fmt.day(day) : m.ledger.allDays}</Body>
          <Button kind="plain" label="›" onPress={() => setDay(shiftDay(day ?? today, 1))} />
          <Button kind="plain" label={day ? m.ledger.allDays : m.ledger.today} onPress={() => setDay(day ? null : today)} />
        </View>
      )}
      {total ? <Body>{m.ledger.dayTotal(total.count, fmt.eur(total.eurCents))}</Body> : null}
      {shown.length === 0 ? <Body tone="muted">{m.ledger.noSales}</Body> : shown.map((s) => <SaleLine key={s.sale_id} s={s} />)}

      <Title>{m.ledger.withdrawals}</Title>
      {cashouts.length === 0 ? <Body tone="muted">{m.ledger.noWithdrawals}</Body> : null}
      {cashouts.map((co) => {
        const check = cashoutCheck(co, sales);
        return (
          <Pressable
            key={co.cashout_id}
            accessibilityRole="button"
            onPress={() => setCashoutId(co.cashout_id)}
            style={{ borderWidth: 1, borderColor: c.line, borderRadius: 8, padding: 12, gap: 4 }}
          >
            <Body>{`${fmt.dateTime(co.created_at)}  ${fmt.eur(co.amount_eur_cents)}  ${m.ledger.cashoutStatus[co.status]}`}</Body>
            <Body tone="muted">{m.ledger.cashoutDetail(co.target_label, fmt.sats(co.amount_sats), fmt.sats(co.fee_sats))}</Body>
            {co.status === "sent" ? (
              <Body tone={check.driftEurCents === 0 ? "muted" : "warn"}>
                {m.ledger.check(check.salesCount, fmt.eur(check.salesEurCents), fmt.eur(check.cashoutEurCents), fmt.eur(check.driftEurCents))}
              </Body>
            ) : null}
            {co.error ? <ErrorText error={co.error} /> : null}
          </Pressable>
        );
      })}

      <Title>{m.ledger.export}</Title>
      {/* DES-18: one tap for this or last month; typed dates under Other dates. */}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button label={m.ledger.thisMonth} onPress={() => void exportRange(month)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button kind="plain" label={m.ledger.lastMonth} onPress={() => void exportRange(lastMonthRange(today))} />
        </View>
      </View>
      {otherDates ? (
        <>
          <Field label={m.ledger.from} value={from} onChangeText={setFrom} autoCapitalize="none" />
          <Field label={m.ledger.to} value={to} onChangeText={setTo} autoCapitalize="none" />
          <Button kind="plain" label={m.common.exportCsv} disabled={!rangeOk} onPress={() => void exportRange({ from, to })} />
        </>
      ) : (
        <Button kind="plain" label={m.ledger.otherDates} onPress={() => setOtherDates(true)} />
      )}
      <ErrorText error={error} />
    </Screen>
  );
}

/** PIN-03: the ledger is an admin screen, so it sits behind the PIN. */
export default function Ledger() {
  return (
    <AdminGate>
      <LedgerInner />
    </AdminGate>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  cell: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.fg },
  time: { width: 46, color: colors.muted, fontVariant: ["tabular-nums"] },
  item: { flex: 1, minWidth: 0 },
  money: { alignItems: "flex-end" },
  eur: { fontFamily: fonts.bodySemi, fontVariant: ["tabular-nums"] },
  note: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.muted },
});
