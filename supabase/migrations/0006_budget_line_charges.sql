-- Budget remaining screen: one row per charge against a grant, dated, so the screen can show
-- balances as of any date and separate what is final from what is still pending.
--
--   source  'expense' | 'payroll'
--   state   'charged' : an approved Queue decision, or a certified pay run (same rules as budget_line_actuals)
--           'pending' : a Queue suggestion not yet approved, or a pay run drafted but not certified
--   charge_date  expense: the QuickBooks transaction date; payroll: the pay date (else period end),
--                which is when payroll posts to the GL.
--
-- id is a stable row key (for paging). budget_line_id can be null when a charge is to the grant but not to a line.
-- security_invoker keeps the underlying tables' row-level security (members can read them all).

create or replace view grants.budget_line_charges with (security_invoker = true) as
select 'e:' || a.id as id, a.grant_id, a.budget_line_id, l.txn_date as charge_date,
       'expense'::text as source, 'charged'::text as state, a.amount
from grants.allocations a
join grants.dispositions d on d.id = a.disposition_id and d.status = 'approved'
join grants.qbo_lines l on l.id = d.line_id
union all
select 's:' || d.id || ':' || x.n, (x.v->>'grant_id')::uuid,
       case when x.v->>'budget_line_id' ~* '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then (x.v->>'budget_line_id')::uuid end,
       l.txn_date, 'expense', 'pending', (x.v->>'amount')::numeric
from grants.dispositions d
join grants.qbo_lines l on l.id = d.line_id and not l.deleted
cross join lateral jsonb_array_elements(coalesce(d.suggestion->'allocations', '[]'::jsonb)) with ordinality as x(v, n)
where d.status <> 'approved'
  and d.suggestion->>'kind' = 'grant'
  and x.v->>'grant_id' ~* '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
  and jsonb_typeof(x.v->'amount') = 'number'
union all
select 'p:' || pa.id, pa.grant_id, pa.budget_line_id, coalesce(pp.pay_date, pp.period_end),
       'payroll', case when pp.status = 'certified' then 'charged' else 'pending' end, pa.amount
from grants.payroll_allocations pa
join grants.payroll_period_employees pe on pe.id = pa.payroll_period_employee_id
join grants.payroll_periods pp on pp.id = pe.payroll_period_id
where pa.grant_id is not null;

grant select on grants.budget_line_charges to authenticated, service_role;
