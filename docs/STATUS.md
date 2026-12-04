# GrantBridge — status and working notes

Read this first when picking up GrantBridge work in a new project or session. It carries the
decisions and state that otherwise live only in chat history. Keep it current: update it in
the same pull request as any change that alters what it says.

Last updated: 2026-12-04.

> This repository is public. Nothing here names staff, contractors or other individuals, and
> no credentials belong in it. Personal or payroll detail stays in the database or in project files.

## Where things are

| What | Where |
| --- | --- |
| App | https://grants.i-leadusa.org (Vercel project `i-lead-grants`, team `thedavidcastro-dcs-projects`) |
| Code | this repo; pushes to `main` deploy to production. Work on a branch and open a pull request. |
| Database | Supabase project `ilead-ledger` (`livclspgvnwuqbjeduxl`), schema `grants`; users in `public.profiles` / `public.invitations`, shared with the revenue ledger app |
| Design doc | Claude artifact "GrantBridge" (draft 6, 2026-12-03): https://claude.ai/code/artifact/f2a03653-5ad7-4139-9f55-62c6148ff43c |
| Spec | `docs/phase1-spec.md` |
| Source files | The I-LEAD Claude project's files: payroll zip "Payroll 2026-2027", budget workbook "Active Grants - Budget Remaining 6.30.26.xlsx", older git bundles under `knowledge/I-LEAD/i-lead-grants/` |

## Standing decisions (from David)

- QuickBooks is **read, never written**. The app is a subledger reconciled to the GL.
- Fiscal year runs July–June. QuickBooks classes are programs: a strong hint for classifying, never a stand-in for a grant.
- Roles: admin (everything), bookkeeper (classify and upload payroll), viewer.
- Payroll comes from Paycor **Labor Distribution** PDF uploads, one per pay run, until I-LEAD moves to QuickBooks Payroll. There is no backfill after the switch.
- Staff allocations are fixed percentages per employee (allocation profiles), certified periodically.
- Indirect costs are set per grant; most grants have none and there is no NICRA.
- Funders take their own Excel or PDF/Word forms; no funder portals.

## Build status

| Bundle | What | State |
| --- | --- | --- |
| 1–3 | Plumbing, QuickBooks sync, grants, budgets, account mapping | live |
| 4–4.2 | Classification queue (Claude suggests, a person approves) | live |
| 5 | Payroll: upload, footing, QuickBooks check, allocation profiles, allocation, certification | live; first real data loaded 2026-12-03 |
| 6 | Invoices and billed ledger | not started |
| 7 | User management in the app (invites are inserted into `public.invitations` by hand until then) | not started |

Changes made by pull request since bundle 5:

- #1 Ledger subtitle points to the Queue.
- #2 Overview guide with a flow diagram and to-do counts.
- #3 Admin tab, plus a fix for the hourly sync, which failed from 2026-11-19 to 2026-12-04 on a `first_seen_at` null error.
- Budget remaining screen (`/budget`, main menu): every active or awarded grant's current budget with expenses, payroll, charged, remaining and pending per line, as of any date. Reads the view `grants.budget_line_charges` (migration 0006), which must be applied to the database before the page works. Charged follows the same rule as the grant page (approved Queue decisions plus certified payroll); pending is unapproved Queue suggestions plus drafted, uncertified payroll. Expenses are dated by QuickBooks transaction date, payroll by pay date.

## Data loaded for testing (FY27)

**Grants**: all four are active, with approved budgets for the cost period 2026-07-01 to 2027-06-30.
- Job Training and Education Program (PA Department of Education): the pilot grant. Expenses can be allocated back to July 2026, and only a final expenditure report is required.
- Thriving Communities, PA Smart Pathway (Behavioral Health) and Good Jobs (Philadelphia Works): loaded 2026-12-03 from the budget workbook. Each budget line is the balance remaining at 6/30/26; the original amount and amount spent are kept in `budget_lines.detail`. There are no contracts yet.
- Thriving Communities has a 15% indirect line, left unmapped. The real funder names for Thriving Communities and Smart Pathway are still to be confirmed. Good Jobs has no QuickBooks class.
- Account mappings were filled in by name matching and need confirming on each grant's Account mapping screen.

**Payroll**: 14 Paycor runs, pay dates 7/2 to 12/4/2026 (9/11 has a second run labelled `advance`).
- Parsed from the PDF text; every run ties to the report's company totals.
- Every run is in status `extracted`, so none is checked, allocated or certified.
- Gaps: the 11/20 report is missing, the source PDFs are not attached to the runs, and the payroll journal, bonus schedule and reimbursement backup were not loaded.
- 1099 contractor payments run through Paycor are counted as reimbursements, not wages. Each run that has them carries a warning.
- The 7/2 and 7/3 runs pay for June (FY26) work.
- The 7/17 report shows one employee's taxable QSEHRA amount on another employee's line, and the 7/20 off-cycle run repeats it. The numbers were kept as reported, with a warning on the 7/20 run.

## Next steps

1. Confirm the hourly sync is succeeding again: Admin shows the recent runs, and the ledger should reach past 11/17.
2. Confirm each grant's account mappings, and give Good Jobs a class or another hint.
3. Queue: run Suggest, then approve the FY27 expense lines.
4. Payroll: set allocation profiles for staff charged to grants. Then, for each run, do the QuickBooks check, draft allocations and certify. Upload the 11/20 run.
5. Bundle 6: invoices and the billed ledger.
