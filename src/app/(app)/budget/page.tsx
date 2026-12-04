import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { money } from "@/lib/grants/data";
import { budgetRemaining, todayEastern, type RemainingGrant } from "@/lib/grants/remaining";
import { PageHeader, Card, btnSecondary, input, label } from "@/components/ui";

const pct = (used: number, budget: number) => (budget > 0 ? (used / budget) * 100 : 0);
const fmtPct = (n: number) => `${n.toFixed(n > 0 && n < 10 ? 1 : 0)}%`;
const shortDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function Used({ used, budget }: { used: number; budget: number }) {
  const p = pct(used, budget);
  return (
    <div className="flex items-center gap-2 whitespace-nowrap">
      <div className="h-1.5 w-16 rounded bg-line overflow-hidden">
        <div className={`h-full ${p > 100 ? "bg-accent" : "bg-navy"}`} style={{ width: `${Math.min(100, p)}%` }} />
      </div>
      <span className="text-xs text-muted font-mono font-normal w-10 text-right">{fmtPct(p)}</span>
    </div>
  );
}

function Remaining({ remaining, pending }: { remaining: number; pending: number }) {
  return (
    <>
      <span className={remaining < 0 ? "text-accent font-medium" : ""}>{money(remaining)}</span>
      {remaining < 0 ? <span className="block text-xs text-accent">over budget</span>
        : pending > 0 && remaining - pending < 0 ? <span className="block text-xs text-warn">over once pending posts</span> : null}
    </>
  );
}

function GrantCard({ gr, asOf }: { gr: RemainingGrant; asOf: string }) {
  const elapsed = gr.cost_period_start && gr.cost_period_end
    ? Math.max(0, Math.min(100, ((Date.parse(asOf) - Date.parse(gr.cost_period_start)) / (Date.parse(gr.cost_period_end) - Date.parse(gr.cost_period_start))) * 100))
    : null;
  return (
    <Card title={<span className="flex flex-wrap items-baseline justify-between gap-2">
      <span><Link href={`/grants/${gr.id}`} className="text-navy underline">{gr.name}</Link>{gr.funder && <span className="text-muted font-normal"> · {gr.funder}</span>}</span>
      <span className="text-xs text-muted font-normal font-mono">
        {gr.cost_period_start ?? "—"} → {gr.cost_period_end ?? "—"}{elapsed != null && <> · {fmtPct(elapsed)} of period elapsed</>}
      </span>
    </span>}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm [&_td+td]:pl-4 [&_th+th]:pl-4">
          <thead className="text-left text-xs uppercase tracking-wide text-muted font-mono">
            <tr><th className="py-1">Line</th><th className="text-right">Budget</th><th className="text-right">Expenses</th><th className="text-right">Payroll</th><th className="text-right">Charged</th><th className="text-right">Remaining</th><th className="text-right">Pending</th><th>Used</th></tr>
          </thead>
          <tbody>
            {gr.lines.map((l) => (
              <tr key={l.id ?? "none"} className="border-t border-line align-top">
                <td className="py-1.5 min-w-40">{l.id ? l.category : <span className="text-warn">{l.category}</span>}</td>
                <td className="text-right font-mono whitespace-nowrap">{l.id ? money(l.budget) : "—"}</td>
                <td className="text-right font-mono whitespace-nowrap">{l.expense ? (l.id ? <Link href={`/grants/${gr.id}/lines?line=${l.id}`} className="text-navy underline">{money(l.expense)}</Link> : money(l.expense)) : <span className="text-muted">—</span>}</td>
                <td className="text-right font-mono whitespace-nowrap">{l.payroll ? money(l.payroll) : <span className="text-muted">—</span>}</td>
                <td className="text-right font-mono whitespace-nowrap">{money(l.charged)}</td>
                <td className="text-right font-mono whitespace-nowrap"><Remaining remaining={l.remaining} pending={l.pending} /></td>
                <td className="text-right font-mono whitespace-nowrap text-muted">{l.pending ? money(l.pending) : "—"}</td>
                <td className="pt-1.5">{l.id && <Used used={l.charged} budget={l.budget} />}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-line-strong font-medium align-top">
              <td className="py-1.5">Total</td>
              <td className="text-right font-mono whitespace-nowrap">{money(gr.budget)}</td>
              <td className="text-right font-mono whitespace-nowrap">{money(gr.expense)}</td>
              <td className="text-right font-mono whitespace-nowrap">{money(gr.payroll)}</td>
              <td className="text-right font-mono whitespace-nowrap">{money(gr.charged)}</td>
              <td className="text-right font-mono whitespace-nowrap"><Remaining remaining={gr.remaining} pending={gr.pending} /></td>
              <td className="text-right font-mono whitespace-nowrap text-muted">{gr.pending ? money(gr.pending) : "—"}</td>
              <td className="pt-1.5"><Used used={gr.charged} budget={gr.budget} /></td>
            </tr>
          </tfoot>
        </table>
      </div>
      {gr.carried && (
        <p className="text-xs text-muted mt-2">
          This budget is the balance left on {shortDate(gr.carried.as_of)}. The original budget was {money(gr.carried.total_budget)}, and {money(gr.carried.spent_before)} was spent through that date.
        </p>
      )}
    </Card>
  );
}

export default async function BudgetRemainingPage({ searchParams }: { searchParams: Promise<{ asof?: string }> }) {
  await requireProfile();
  const { asof } = await searchParams;
  const today = todayEastern();
  const asOf = asof && /^\d{4}-\d{2}-\d{2}$/.test(asof) && !Number.isNaN(Date.parse(asof)) ? asof : today;
  const grants = await budgetRemaining(asOf);
  const t = grants.reduce((s, g) => ({ budget: s.budget + g.budget, charged: s.charged + g.charged, pending: s.pending + g.pending, remaining: s.remaining + g.remaining }), { budget: 0, charged: 0, pending: 0, remaining: 0 });

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Grants" title="Budget remaining"
        sub="What is left on each grant's current budget. Charged counts expenses approved in the Queue and certified payroll. Pending is expenses suggested for a grant but not yet approved, and payroll drafted but not yet certified."
        action={
          <form className="flex items-end gap-2">
            <label className={label}>As of<input type="date" name="asof" defaultValue={asOf} max="2100-12-31" className={input} /></label>
            <button className={btnSecondary}>Show</button>
            {asOf !== today && <Link href="/budget" className="text-sm text-navy underline pb-2">Today</Link>}
          </form>
        } />

      <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { k: "Budget", v: money(t.budget) },
          { k: `Charged through ${shortDate(asOf)}`, v: money(t.charged) },
          { k: "Remaining", v: money(t.remaining), bad: t.remaining < 0 },
          { k: "Pending", v: money(t.pending) },
        ].map((x) => (
          <div key={x.k} className="rounded-md border border-line bg-panel p-4">
            <p className="text-xs uppercase tracking-wide text-muted font-mono">{x.k}</p>
            <p className={`text-lg font-semibold mt-1 ${x.bad ? "text-accent" : ""}`}>{x.v}</p>
          </div>
        ))}
      </div>

      {grants.length === 0 && <Card><p className="text-sm text-muted">No active grant has an approved budget yet.</p></Card>}
      {grants.map((gr) => <GrantCard key={gr.id} gr={gr} asOf={asOf} />)}

      <p className="text-xs text-muted">
        Expenses are dated by their QuickBooks transaction date and payroll by its pay date. To move a pending amount into Charged, approve it in the <Link href="/queue" className="text-navy underline">Queue</Link> or certify the pay run in <Link href="/payroll" className="text-navy underline">Payroll</Link>.
      </p>
    </div>
  );
}
