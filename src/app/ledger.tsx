// Ledger (docs/06): sales newest first, filter by day or by cash-out (LED-03), the day's paid total,
// each cash-out's totals check (LED-07), and the CSV export (LED-04..06).
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Redirect } from "expo-router";
import { useLedger } from "@/state/LedgerContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { AdminGate } from "@/ui/AdminGate";
import { dayTotal } from "@/ledger/rules";
import { dayOf, isoInZone } from "@/ledger/time";
import { cashoutCheck } from "@/ledger/totals";
import { cashoutsCsv, currentMonthRange, salesCsv } from "@/ledger/csv";
import { deliverFiles } from "@/ledger/download";
import { formatEur } from "@/pos/convert";
import type { SaleRow } from "@/ledger/types";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage, usePalette } from "@/ui/kit";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function shiftDay(day: string, by: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}

function SaleLine({ s }: { s: SaleRow }) {
  const tone = s.status === "paid" ? "fg" : "muted";
  const time = s.created_at.slice(11, 16);
  const extra = [s.status !== "paid" ? s.status : "", s.late ? "late" : "", s.rate_source === "restored" ? "restored" : "", s.cashout_id ? `cash-out ${s.cashout_id.slice(0, 8)}` : ""]
    .filter(Boolean)
    .join(" · ");
  return <Body tone={tone}>{`${time}  €${formatEur(s.amount_eur_cents)}  ${s.sats.toLocaleString("en")} sats${s.label ? `  ${s.label}` : ""}${extra ? `  (${extra})` : ""}`}</Body>;
}

function LedgerInner() {
  const guard = useReadyGuard();
  const { sales, cashouts } = useLedger();
  const c = usePalette();
  const [today] = useState(() => dayOf(isoInZone(Date.now())));
  const [day, setDay] = useState<string | null>(today);
  const [cashoutId, setCashoutId] = useState<string | null>(null);
  const month = currentMonthRange(today);
  const [from, setFrom] = useState(month.from);
  const [to, setTo] = useState(month.to);
  const [error, setError] = useState<string | null>(null);
  if (guard) return <Redirect href={guard} />;

  const shown = sales.filter((s) => (cashoutId ? s.cashout_id === cashoutId : day ? dayOf(s.created_at) === day : true));
  const total = day && !cashoutId ? dayTotal(sales, day) : null;
  const rangeOk = DAY.test(from) && DAY.test(to) && from <= to;

  return (
    <Screen>
      <Title>Sales</Title>
      {cashoutId ? (
        <>
          <Body>{`Sales in cash-out ${cashoutId.slice(0, 8)}`}</Body>
          <Button kind="plain" label="Back to days" onPress={() => setCashoutId(null)} />
        </>
      ) : (
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <Button kind="plain" label="‹" onPress={() => setDay(shiftDay(day ?? today, -1))} />
          <Body>{day ?? "All days"}</Body>
          <Button kind="plain" label="›" onPress={() => setDay(shiftDay(day ?? today, 1))} />
          <Button kind="plain" label={day ? "All days" : "Today"} onPress={() => setDay(day ? null : today)} />
        </View>
      )}
      {total ? <Body>{`${total.count} paid, €${formatEur(total.eurCents)}`}</Body> : null}
      {shown.length === 0 ? <Body tone="muted">No sales.</Body> : shown.map((s) => <SaleLine key={s.sale_id} s={s} />)}

      <Title>Cash-outs</Title>
      {cashouts.length === 0 ? <Body tone="muted">No cash-outs yet.</Body> : null}
      {cashouts.map((co) => {
        const check = cashoutCheck(co, sales);
        return (
          <Pressable
            key={co.cashout_id}
            accessibilityRole="button"
            onPress={() => setCashoutId(co.cashout_id)}
            style={{ borderWidth: 1, borderColor: c.line, borderRadius: 8, padding: 12, gap: 4 }}
          >
            <Body>{`${co.created_at.slice(0, 16).replace("T", " ")}  €${formatEur(co.amount_eur_cents)}  ${co.status}`}</Body>
            <Body tone="muted">{`${co.target_label} · ${co.amount_sats.toLocaleString("en")} sats · fee ${co.fee_sats} sats`}</Body>
            {co.status === "sent" ? (
              <Body tone={check.driftEurCents === 0 ? "muted" : "warn"}>
                {`${check.salesCount} sales €${formatEur(check.salesEurCents)} → sent €${formatEur(check.cashoutEurCents)} (difference €${formatEur(check.driftEurCents)})`}
              </Body>
            ) : null}
            {co.error ? <ErrorText error={co.error} /> : null}
          </Pressable>
        );
      })}

      <Title>Export</Title>
      <Field label="From (YYYY-MM-DD)" value={from} onChangeText={setFrom} autoCapitalize="none" />
      <Field label="To (YYYY-MM-DD)" value={to} onChangeText={setTo} autoCapitalize="none" />
      <ErrorText error={error} />
      <Button
        label="Export CSV"
        disabled={!rangeOk}
        onPress={async () => {
          setError(null);
          try {
            await deliverFiles([salesCsv(sales, from, to), cashoutsCsv(cashouts, from, to)]);
          } catch (e) {
            setError(errorMessage(e));
          }
        }}
      />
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
