import Link from "next/link";
import { requireProfile, isAdmin } from "@/lib/auth";
import { getConnection } from "@/lib/qbo/connection";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Card } from "@/components/ui";

const fmt = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" }) : "—";

export default async function AdminPage() {
  const profile = await requireProfile();
  const admin = isAdmin(profile.role);
  const supabase = (await createClient()).schema("grants");

  const [conn, runs, accounts, classes, expenseLines, range, openFlags] = await Promise.all([
    admin ? getConnection() : Promise.resolve(null),
    supabase.from("sync_runs").select("id, kind, status, started_at, finished_at, stats, error").order("started_at", { ascending: false }).limit(8),
    supabase.from("qbo_accounts").select("id", { count: "exact", head: true }),
    supabase.from("qbo_classes").select("id", { count: "exact", head: true }),
    supabase.from("qbo_lines").select("id", { count: "exact", head: true }).eq("deleted", false).eq("is_expense", true),
    supabase.from("qbo_lines").select("txn_date").eq("deleted", false).order("txn_date", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("sync_flags").select("id", { count: "exact", head: true }).is("resolved_at", null),
  ]);
  const latest = runs.data?.[0];

  const reference = [
    { href: "/ledger", label: "Ledger", value: expenseLines.count ?? 0, note: range.data ? `expense lines, latest ${range.data.txn_date}` : "expense lines" },
    { href: "/reference/accounts", label: "Accounts", value: accounts.count ?? 0, note: "chart of accounts from QuickBooks" },
    { href: "/reference/classes", label: "Classes", value: classes.count ?? 0, note: "QuickBooks classes" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="QuickBooks data and connection"
        sub="Everything copied from QuickBooks, and the connection that copies it. QuickBooks is read, never written."
      />

      <div className="grid gap-4 md:grid-cols-3">
        {reference.map((r) => (
          <Link key={r.href} href={r.href} className="rounded-md border border-line bg-panel p-4 hover:border-navy">
            <p className="text-xs uppercase tracking-wide text-muted font-mono">{r.label}</p>
            <p className="text-3xl font-semibold mt-1">{r.value.toLocaleString()}</p>
            <p className="text-xs text-muted mt-1">{r.note}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="QuickBooks connection">
          {admin ? (
            <>
              <dl className="grid grid-cols-[9rem_1fr] gap-y-1 text-sm">
                <dt className="text-muted">Status</dt>
                <dd>{conn?.status === "connected" ? <span className="text-good">connected</span> : <span className="text-warn">{conn?.status ?? "not connected"}</span>}</dd>
                <dt className="text-muted">Company</dt>
                <dd>{conn?.company_name ?? "—"}</dd>
                <dt className="text-muted">Environment</dt>
                <dd>{conn?.environment ?? "—"}</dd>
                <dt className="text-muted">Connected</dt>
                <dd>{fmt(conn?.connected_at)}</dd>
                <dt className="text-muted">Sign-in good until</dt>
                <dd>{fmt(conn?.refresh_expires_at)}</dd>
                <dt className="text-muted">Last error</dt>
                <dd className={conn?.last_error ? "text-accent" : ""}>{conn?.last_error ?? "—"}</dd>
              </dl>
              <Link href="/settings/quickbooks" className="text-sm text-navy underline mt-3 inline-block">Manage connection</Link>
            </>
          ) : (
            <p className="text-sm text-muted">Connection details are shown to administrators.</p>
          )}
        </Card>

        <Card title="Sync">
          <dl className="grid grid-cols-[9rem_1fr] gap-y-1 text-sm">
            <dt className="text-muted">Last run</dt>
            <dd>
              {latest ? (
                <>
                  {fmt(latest.started_at)} · <span className={latest.status === "error" ? "text-accent" : latest.status === "ok" ? "text-good" : ""}>{latest.status}</span>
                </>
              ) : "none yet"}
            </dd>
            <dt className="text-muted">Latest transaction</dt>
            <dd>{range.data?.txn_date ?? "—"}</dd>
            <dt className="text-muted">Open flags</dt>
            <dd className={(openFlags.count ?? 0) > 0 ? "text-accent" : ""}>{(openFlags.count ?? 0).toLocaleString()}</dd>
          </dl>
          <p className="text-xs text-muted mt-3">An hourly job pulls changes from QuickBooks automatically.</p>
          {admin && <Link href="/settings/sync" className="text-sm text-navy underline mt-2 inline-block">Run a sync</Link>}
        </Card>
      </div>

      <Card title="Recent syncs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-muted font-mono">
              <tr><th className="py-1">Started</th><th>Kind</th><th>Status</th><th>Finished</th><th>Result</th></tr>
            </thead>
            <tbody>
              {(runs.data ?? []).map((r) => (
                <tr key={r.id} className="border-t border-line align-top">
                  <td className="py-1 whitespace-nowrap">{fmt(r.started_at)}</td>
                  <td>{r.kind}</td>
                  <td className={r.status === "error" ? "text-accent" : r.status === "ok" ? "text-good" : ""}>{r.status}</td>
                  <td className="whitespace-nowrap">{fmt(r.finished_at)}</td>
                  <td className="font-mono text-xs break-all">{r.error ?? summarize(r.stats)}</td>
                </tr>
              ))}
              {!runs.data?.length && <tr><td colSpan={5} className="py-2 text-muted">No sync has run yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/** Stats are a small object of counts; show them as "key n · key n". */
function summarize(stats: unknown): string {
  if (!stats || typeof stats !== "object") return "";
  return Object.entries(stats as Record<string, unknown>)
    .filter(([, v]) => typeof v === "number" || typeof v === "string")
    .map(([k, v]) => `${k.replace(/_/g, " ")} ${v}`)
    .join(" · ");
}
