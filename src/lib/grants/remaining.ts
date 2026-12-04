import { db } from "@/lib/grants/data";

export type Amounts = { expense: number; payroll: number; charged: number; pending: number };
export type RemainingLine = Amounts & { id: string | null; category: string; budget: number; remaining: number };
export type RemainingGrant = Amounts & {
  id: string; name: string; funder: string | null; cost_period_start: string | null; cost_period_end: string | null;
  budget: number; remaining: number; lines: RemainingLine[];
  /** Set when the budget was loaded as a balance carried forward (the 6/30/26 workbook): the original budget and what was spent before. */
  carried: { total_budget: number; spent_before: number; as_of: string } | null;
};

const zero = (): Amounts => ({ expense: 0, payroll: 0, charged: 0, pending: 0 });

type Charge = { grant_id: string; budget_line_id: string | null; source: "expense" | "payroll"; state: "charged" | "pending"; amount: number };

/** Today's date in Eastern time, as YYYY-MM-DD. */
export const todayEastern = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

/**
 * Budget, charged and remaining for every active or awarded grant's current budget, counting charges dated on or before asOf.
 * Charged = approved Queue decisions + certified payroll (the same rule as the grant page).
 * Pending = Queue suggestions not yet approved + payroll drafted but not certified.
 */
export async function budgetRemaining(asOf: string): Promise<RemainingGrant[]> {
  const g = await db();
  const { data: grants } = await g.from("grants")
    .select("id, name, cost_period_start, cost_period_end, funders(name), budget_versions!inner(id, total, is_current)")
    .in("status", ["active", "awarded"]).eq("budget_versions.is_current", true).order("name");
  const list = (grants ?? []) as unknown as Array<{ id: string; name: string; cost_period_start: string | null; cost_period_end: string | null; funders: { name: string } | null; budget_versions: Array<{ id: string; total: number | null }> }>;
  if (!list.length) return [];

  const versionIds = list.map((x) => x.budget_versions[0].id);
  const grantIds = list.map((x) => x.id);
  const [{ data: lines }, charges] = await Promise.all([
    g.from("budget_lines").select("id, budget_version_id, category, amount, sort_order, detail").in("budget_version_id", versionIds).order("sort_order"),
    allCharges(grantIds, asOf),
  ]);

  return list.map((gr) => {
    const v = gr.budget_versions[0];
    const glines = (lines ?? []).filter((l) => l.budget_version_id === v.id);
    const byLine = new Map<string | null, Amounts>();
    for (const c of charges) {
      if (c.grant_id !== gr.id) continue;
      // A charge to a line that is not in the current budget (an older version) is shown as "not on a current line".
      const key = c.budget_line_id && glines.some((l) => l.id === c.budget_line_id) ? c.budget_line_id : null;
      const a = byLine.get(key) ?? zero();
      const amt = Number(c.amount);
      if (c.state === "charged") { a.charged += amt; if (c.source === "expense") a.expense += amt; else a.payroll += amt; }
      else a.pending += amt;
      byLine.set(key, a);
    }
    const out: RemainingLine[] = glines.map((l) => {
      const a = byLine.get(l.id) ?? zero();
      return { id: l.id, category: l.category, budget: Number(l.amount), ...a, remaining: Number(l.amount) - a.charged };
    });
    const loose = byLine.get(null);
    if (loose) out.push({ id: null, category: "Charged to the grant, not to a budget line", budget: 0, ...loose, remaining: -loose.charged });

    const tot = out.reduce((s, l) => ({ expense: s.expense + l.expense, payroll: s.payroll + l.payroll, charged: s.charged + l.charged, pending: s.pending + l.pending }), zero());
    const budget = glines.reduce((s, l) => s + Number(l.amount), 0);

    let carried: RemainingGrant["carried"] = null;
    const withCarry = glines.filter((l) => l.detail && typeof (l.detail as Record<string, unknown>).total_budget === "number");
    if (withCarry.length && withCarry.length === glines.length) {
      carried = {
        total_budget: withCarry.reduce((s, l) => s + Number((l.detail as Record<string, unknown>).total_budget), 0),
        spent_before: withCarry.reduce((s, l) => s + Number((l.detail as Record<string, unknown>).spent_through_2026_06_30 ?? 0), 0),
        as_of: "2026-06-30",
      };
    }
    return {
      id: gr.id, name: gr.name, funder: gr.funders?.name ?? null, cost_period_start: gr.cost_period_start, cost_period_end: gr.cost_period_end,
      budget, ...tot, remaining: budget - tot.charged, lines: out, carried,
    };
  });
}

/** Every charge for these grants up to asOf, read in pages (the API returns at most 1,000 rows a call). */
async function allCharges(grantIds: string[], asOf: string): Promise<Charge[]> {
  const g = await db();
  const out: Charge[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await g.from("budget_line_charges").select("grant_id, budget_line_id, source, state, amount")
      .in("grant_id", grantIds).lte("charge_date", asOf).order("charge_date").order("id").range(from, from + 999);
    if (error) throw new Error(`Could not read charges: ${error.message}`);
    out.push(...((data ?? []) as Charge[]));
    if (!data || data.length < 1000) return out;
  }
}
