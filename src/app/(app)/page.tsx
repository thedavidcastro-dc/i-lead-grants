import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getConnection } from "@/lib/qbo/connection";
import { counts as queueCounts } from "@/lib/classify/data";
import { HowItWorks } from "@/components/how-it-works";

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const profile = await requireProfile();
  const { denied } = await searchParams;
  const supabase = (await createClient()).schema("grants");

  const admin = createAdminClient().schema("grants");

  const [accounts, classes, lastRun, q, openRuns, activeGrants] = await Promise.all([
    supabase.from("qbo_accounts").select("id", { count: "exact", head: true }),
    supabase.from("qbo_classes").select("id", { count: "exact", head: true }),
    supabase.from("sync_runs").select("kind, status, started_at, finished_at, stats, error").order("started_at", { ascending: false }).limit(1).maybeSingle(),
    queueCounts(),
    admin.from("payroll_periods").select("id", { count: "exact", head: true }).neq("status", "certified"),
    admin.from("grants").select("id", { count: "exact", head: true }).in("status", ["awarded", "active"]),
  ]);
  const conn = profile.role === "admin" ? await getConnection() : null;

  const tiles = [
    { label: "Expenses to classify", value: q.pending + q.needs_review, note: q.needs_review ? `${q.needs_review} need review` : "pending decisions", href: "/queue" },
    { label: "Pay runs not certified", value: openRuns.count ?? 0, note: "upload · check · allocate · certify", href: "/payroll" },
    { label: "Active grants", value: activeGrants.count ?? 0, note: "budgets being charged", href: "/grants" },
    { label: "Expenses classified", value: q.approved, note: `plus ${q.payroll.toLocaleString()} payroll entries`, href: "/queue?status=approved" },
  ];

  return (
    <div className="space-y-8">
      {denied && (
        <p className="rounded border border-accent/40 bg-accent-soft px-4 py-2 text-sm">
          That page is for administrators.
        </p>
      )}
      <div>
        <p className="text-xs tracking-[0.14em] uppercase text-accent font-mono">GrantBridge</p>
        <h1 className="text-2xl font-semibold text-navy mt-1">Overview</h1>
        <p className="text-muted text-sm mt-1">
          What needs attention now, and a short guide to how the pieces fit together.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-md border border-line bg-panel p-4">
            <p className="text-xs uppercase tracking-wide text-muted font-mono">{t.label}</p>
            <p className="text-3xl font-semibold mt-1">{t.value.toLocaleString()}</p>
            <p className="text-xs text-muted mt-1">{t.note}</p>
            <Link href={t.href} className="text-sm text-navy underline mt-2 inline-block">
              Open
            </Link>
          </div>
        ))}
      </div>

      <HowItWorks isAdmin={profile.role === "admin"} />

      <div className="rounded-md border border-line bg-panel p-4 text-sm">
        <p className="font-medium">Last sync</p>
        {lastRun.data ? (
          <p className="text-muted mt-1">
            {lastRun.data.kind} · {lastRun.data.status} · started{" "}
            {new Date(lastRun.data.started_at).toLocaleString("en-US", { timeZone: "America/New_York" })}
            {lastRun.data.error && <span className="text-accent"> · {lastRun.data.error}</span>}
          </p>
        ) : (
          <p className="text-muted mt-1">No sync has run yet.</p>
        )}
        <p className="text-muted mt-1">
          Reference data: {(accounts.count ?? 0).toLocaleString()} <Link href="/reference/accounts" className="text-navy underline">accounts</Link>
          {" · "}{(classes.count ?? 0).toLocaleString()} <Link href="/reference/classes" className="text-navy underline">classes</Link>
        </p>
        {profile.role === "admin" && (
          <p className="mt-2">
            QuickBooks:{" "}
            {conn?.status === "connected" ? (
              <span className="text-good">connected to {conn.company_name ?? conn.realm_id} ({conn.environment})</span>
            ) : (
              <span className="text-warn">not connected</span>
            )}{" "}
            · <Link href="/settings/quickbooks" className="text-navy underline">manage</Link>
          </p>
        )}
      </div>
    </div>
  );
}
