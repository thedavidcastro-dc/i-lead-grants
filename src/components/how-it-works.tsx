import Link from "next/link";

/* Overview guide: a flow diagram of how money moves through GrantBridge, then the steps in order. */

type Box = { x: number; y: number; w: number; h: number; title: string; sub: string[]; href?: string; tone: "source" | "step" | "grant" | "next" };

const BOXES: Record<string, Box> = {
  qbo: { x: 10, y: 20, w: 170, h: 84, title: "QuickBooks", sub: ["the books · read only", "nothing is written back"], tone: "source" },
  ledger: { x: 220, y: 20, w: 170, h: 84, title: "Ledger", sub: ["every synced", "expense line"], href: "/ledger", tone: "step" },
  queue: { x: 430, y: 20, w: 170, h: 84, title: "Queue", sub: ["Claude suggests,", "a person approves"], href: "/queue", tone: "step" },
  paycor: { x: 10, y: 196, w: 170, h: 84, title: "Paycor reports", sub: ["Labor Distribution", "PDF per pay run"], tone: "source" },
  payroll: { x: 220, y: 196, w: 380, h: 84, title: "Payroll", sub: ["upload → QuickBooks check →", "allocate by employee profile → certify"], href: "/payroll", tone: "step" },
  grants: { x: 640, y: 92, w: 150, h: 104, title: "Grants", sub: ["budget lines,", "charged and", "remaining"], href: "/grants", tone: "grant" },
  invoice: { x: 820, y: 108, w: 130, h: 72, title: "Invoices", sub: ["coming next"], tone: "next" },
};

const TONE = {
  source: { fill: "var(--color-paper)", stroke: "var(--color-line-strong)", title: "var(--color-ink)", dash: undefined },
  step: { fill: "var(--color-navy-soft)", stroke: "var(--color-navy)", title: "var(--color-navy)", dash: undefined },
  grant: { fill: "#e7f3ec", stroke: "var(--color-good)", title: "var(--color-good)", dash: undefined },
  next: { fill: "var(--color-panel)", stroke: "var(--color-line-strong)", title: "var(--color-muted)", dash: "5 4" },
} as const;

function BoxEl({ b }: { b: Box }) {
  const t = TONE[b.tone];
  const cx = b.x + b.w / 2;
  const top = b.y + b.h / 2 - (b.sub.length * 15) / 2 - 4;
  const inner = (
    <g>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={8} fill={t.fill} stroke={t.stroke} strokeWidth={1.5} strokeDasharray={t.dash} />
      <text x={cx} y={top} textAnchor="middle" fontSize={15} fontWeight={600} fill={t.title}>{b.title}</text>
      {b.sub.map((s, i) => (
        <text key={i} x={cx} y={top + 18 + i * 15} textAnchor="middle" fontSize={12} fill="var(--color-muted)">{s}</text>
      ))}
    </g>
  );
  return b.href ? <a href={b.href}>{inner}</a> : inner;
}

function Arrow({ d, label, lx, ly, dashed, anchor = "middle" }: { d: string; label?: string; lx?: number; ly?: number; dashed?: boolean; anchor?: "start" | "middle" }) {
  return (
    <g>
      <path d={d} fill="none" stroke="var(--color-muted)" strokeWidth={1.5} strokeDasharray={dashed ? "4 4" : undefined} markerEnd="url(#gb-arrow)" />
      {label && <text x={lx} y={ly} textAnchor={anchor} fontSize={11} fill="var(--color-muted)">{label}</text>}
    </g>
  );
}

export function FlowDiagram() {
  return (
    <div className="overflow-x-auto">
      <svg viewBox="0 0 960 300" className="w-full min-w-[640px]" role="img" aria-labelledby="gb-flow-title gb-flow-desc">
        <title id="gb-flow-title">How GrantBridge works</title>
        <desc id="gb-flow-desc">
          Expenses flow from QuickBooks into the Ledger, are classified in the Queue and charged to grant budget lines.
          Payroll flows from Paycor reports into Payroll, is checked against QuickBooks, allocated and certified, and charged to grants.
          Grants then feed invoices, which are coming next.
        </desc>
        <defs>
          <marker id="gb-arrow" viewBox="0 0 10 10" refX={9} refY={5} markerWidth={7} markerHeight={7} orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="var(--color-muted)" />
          </marker>
        </defs>

        {/* lane labels */}
        <text x={10} y={12} fontSize={11} fontFamily="var(--font-mono)" letterSpacing="0.12em" fill="var(--color-accent)">EXPENSES</text>
        <text x={10} y={188} fontSize={11} fontFamily="var(--font-mono)" letterSpacing="0.12em" fill="var(--color-accent)">PAYROLL</text>

        <Arrow d="M180,62 L218,62" label="sync" lx={199} ly={55} />
        <Arrow d="M390,62 L428,62" />
        <Arrow d="M600,62 C620,62 625,100 638,118" label="approved" lx={648} ly={84} anchor="start" />
        <Arrow d="M180,238 L218,238" label="upload" lx={199} ly={231} />
        <Arrow d="M600,238 C620,238 625,200 638,172" label="certified" lx={648} ly={212} anchor="start" />
        <Arrow d="M790,144 L818,144" />
        {/* QuickBooks payroll entries go to the payroll check, not the queue */}
        <Arrow d="M95,104 C95,150 300,150 330,194" dashed label="payroll entries → check" lx={135} ly={122} anchor="start" />

        {Object.entries(BOXES).map(([k, b]) => <BoxEl key={k} b={b} />)}
      </svg>
    </div>
  );
}

const STEPS: Array<{ title: string; where: string; href: string; body: React.ReactNode; admin?: boolean }> = [
  {
    title: "Set up each grant",
    where: "Grants",
    href: "/grants",
    body: <>Add the grant and its funder, approve its budget, and on <em>Account mapping</em> link each budget line to the QuickBooks accounts it draws on. Linking the grant&rsquo;s QuickBooks class helps Claude&rsquo;s suggestions.</>,
  },
  {
    title: "Sync QuickBooks",
    where: "Sync",
    href: "/settings/sync",
    admin: true,
    body: <>Copies expense lines from QuickBooks into the <Link href="/ledger" className="underline">Ledger</Link>. QuickBooks is only read, never changed. Run it whenever you want newer transactions.</>,
  },
  {
    title: "Classify expenses",
    where: "Queue",
    href: "/queue",
    body: <>Click <em>Suggest</em>, then approve. Every line gets one decision: a grant and budget line, unrestricted, or excluded. Lines in payroll accounts skip the Queue and are handled under Payroll.</>,
  },
  {
    title: "Process each pay run",
    where: "Payroll",
    href: "/payroll",
    body: <>Upload the Paycor Labor Distribution PDF, run the QuickBooks check, draft allocations from each employee&rsquo;s profile (the share of their time charged to each grant), then certify. Certified payroll is frozen and becomes the effort record.</>,
  },
  {
    title: "Watch the budgets",
    where: "Grants",
    href: "/grants",
    body: <>Each grant page shows budget, charged (approved expenses plus certified payroll) and remaining, line by line. Drafted payroll that is not yet certified is listed underneath.</>,
  },
  {
    title: "Invoice the funder",
    where: "Coming next",
    href: "/grants",
    body: <>Approved, unbilled charges will be gathered into a funder invoice with its backup. Until then, use the grant pages for your reports.</>,
  },
];

export function HowItWorks({ isAdmin }: { isAdmin: boolean }) {
  return (
    <section className="rounded-md border border-line bg-panel p-5 space-y-5">
      <div>
        <h2 className="font-semibold text-navy">How GrantBridge works</h2>
        <p className="text-sm text-muted mt-1 max-w-3xl">
          GrantBridge keeps the grant subledger alongside QuickBooks. Expenses and payroll come in, a person decides which grant
          budget line each dollar belongs to, and every grant shows what has been charged and what is left. Click a box to open that page.
        </p>
      </div>
      <FlowDiagram />
      <ol className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="rounded border border-line bg-paper p-4 text-sm">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-accent">{i + 1}</span>
              <span className="font-medium">{s.title}</span>
              {s.where === "Coming next" ? (
                <span className="ml-auto text-xs text-muted font-mono">coming next</span>
              ) : s.admin && !isAdmin ? (
                <span className="ml-auto text-xs text-muted font-mono">admins</span>
              ) : (
                <Link href={s.href} className="ml-auto text-xs text-navy underline font-mono">{s.where}</Link>
              )}
            </div>
            <p className="text-muted mt-2 leading-relaxed">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
