# Copyright (c) 2026, Anusharan Group and contributors
# For license information, please see license.txt

"""
Authoritative Holiday Calendar Rule Resolver for Anusharan Group.

Priority levels:
  4: Company + Branch + Department
  3: Company + Branch
  2: Company + Department
  1: Company only
"""

import datetime

import frappe
from frappe.utils import add_days, getdate


def get_rule_priority(rule):
	"""Return numeric priority (4, 3, 2, or 1) for a Holiday Calendar Rule."""
	if isinstance(rule, str):
		rule = frappe.db.get_value(
			"Holiday Calendar Rule",
			rule,
			["company", "branch", "department"],
			as_dict=True,
		)
	if not rule:
		return 0

	has_branch = bool(rule.get("branch"))
	has_dept = bool(rule.get("department"))

	if has_branch and has_dept:
		return 4
	if has_branch:
		return 3
	if has_dept:
		return 2
	return 1


def _load_active_rules(company=None, from_date=None, to_date=None):
	filters = {"enabled": 1}
	if company:
		filters["company"] = company
	if to_date:
		filters["effective_from"] = ["<=", getdate(to_date)]

	rules = frappe.get_all(
		"Holiday Calendar Rule",
		filters=filters,
		fields=[
			"name",
			"rule_name",
			"company",
			"branch",
			"department",
			"holiday_list",
			"priority",
			"effective_from",
			"effective_to",
			"enabled",
			"notes",
		],
		order_by="effective_from asc, name asc",
	)
	if from_date:
		fd = getdate(from_date)
		rules = [r for r in rules if not r.effective_to or getdate(r.effective_to) >= fd]
	return rules


def _get_employee_dict(employee):
	if isinstance(employee, dict):
		return frappe._dict(employee)
	if hasattr(employee, "get") and employee.get("company"):
		return frappe._dict(
			{
				"name": employee.get("name"),
				"employee_name": employee.get("employee_name"),
				"company": employee.get("company"),
				"branch": employee.get("branch"),
				"department": employee.get("department"),
				"status": employee.get("status"),
				"user_id": employee.get("user_id"),
			}
		)
	emp = frappe.db.get_value(
		"Employee",
		employee,
		["name", "employee_name", "company", "branch", "department", "status", "user_id"],
		as_dict=True,
	)
	return emp


def _rule_matches_employee_on_date(rule, emp, target_date):
	if not rule.get("enabled", 1):
		return False
	if rule.get("company") != emp.get("company"):
		return False
	if rule.get("branch") and rule.get("branch") != emp.get("branch"):
		return False
	if rule.get("department") and rule.get("department") != emp.get("department"):
		return False
	eff_from = getdate(rule.get("effective_from"))
	eff_to = getdate(rule.get("effective_to")) if rule.get("effective_to") else None
	if target_date < eff_from:
		return False
	if eff_to and target_date > eff_to:
		return False
	return True


def get_applicable_holiday_rule(employee, target_date=None, rules=None):
	"""
	Resolve the single highest-priority active Holiday Calendar Rule for an employee
	on `target_date`.

	Priority order: 4 (C+B+D) > 3 (C+B) > 2 (C+D) > 1 (C only).
	Tie-breaker: explicit `priority` field descending.
	Raises frappe.ValidationError if two rules tie at the exact same scope priority
	and explicit priority pointing to different Holiday Lists.
	"""
	emp = _get_employee_dict(employee)
	if not emp or not emp.get("company"):
		return None

	d = getdate(target_date or getdate())
	candidate_rules = rules if rules is not None else _load_active_rules(company=emp.company, from_date=d, to_date=d)

	matches = []
	for r in candidate_rules:
		if _rule_matches_employee_on_date(r, emp, d):
			matches.append((get_rule_priority(r), r.get("priority") or 0, r))

	if not matches:
		return None

	matches.sort(key=lambda item: (item[0], item[1]), reverse=True)
	top_scope_prio, top_explicit_prio, top_rule = matches[0]

	tied = [
		m[2]
		for m in matches
		if m[0] == top_scope_prio and m[1] == top_explicit_prio
	]
	unique_lists = {r.get("holiday_list") for r in tied}
	if len(unique_lists) > 1:
		names = ", ".join(sorted(r.get("name") for r in tied))
		frappe.throw(
			f"Conflicting active Holiday Calendar Rules ({names}) match "
			f"employee {emp.get('name')} on {d} with equal priority ({top_scope_prio})."
		)

	return frappe._dict(
		{
			"name": top_rule.get("name"),
			"rule_name": top_rule.get("rule_name"),
			"company": top_rule.get("company"),
			"branch": top_rule.get("branch"),
			"department": top_rule.get("department"),
			"holiday_list": top_rule.get("holiday_list"),
			"priority": top_scope_prio,
			"explicit_priority": top_explicit_prio,
			"effective_from": top_rule.get("effective_from"),
			"effective_to": top_rule.get("effective_to"),
		}
	)


def get_holiday_list_for_employee(employee, target_date=None):
	"""Return the winning Holiday List name for an employee on `target_date` (or None)."""
	rule = get_applicable_holiday_rule(employee, target_date=target_date)
	if rule:
		return rule.holiday_list
	return None


def _clip_range(r_from, r_to, from_date, to_date):
	start = max(r_from, from_date)
	end = min(r_to, to_date)
	if start > end:
		return None
	return start, end


def get_holiday_list_ranges_for_employee(employee, from_date=None, to_date=None, rules=None):
	"""
	Compute non-overlapping date ranges within [from_date, to_date] showing which
	Holiday Calendar Rule (and Holiday List) wins on every sub-interval for `employee`.

	Uses boundary sweeping so higher-priority rules (e.g. branch rule on 01-01-2027)
	override broader company rules only on their effective dates.
	"""
	emp = _get_employee_dict(employee)
	if not emp or not emp.get("company"):
		return []

	today = getdate()
	window_start = getdate(from_date or datetime.date(today.year, 1, 1))
	window_end = getdate(to_date or datetime.date(today.year, 12, 31))
	if window_start > window_end:
		return []

	all_rules = rules if rules is not None else _load_active_rules(company=emp.company, from_date=window_start, to_date=window_end)
	relevant = []
	for r in all_rules:
		if r.get("company") != emp.company or not r.get("enabled", 1):
			continue
		if r.get("branch") and r.get("branch") != emp.branch:
			continue
		if r.get("department") and r.get("department") != emp.department:
			continue
		r_from = getdate(r.get("effective_from"))
		r_to = getdate(r.get("effective_to")) if r.get("effective_to") else window_end
		clipped = _clip_range(r_from, r_to, window_start, window_end)
		if clipped:
			relevant.append((clipped[0], clipped[1], r))

	if not relevant:
		return []

	# Collect sorted split boundary points
	points = {window_start, add_days(window_end, 1)}
	for s, e, _ in relevant:
		points.add(s)
		points.add(add_days(e, 1))
	sorted_pts = sorted(points)

	ranges = []
	for i in range(len(sorted_pts) - 1):
		seg_start = sorted_pts[i]
		seg_end = add_days(sorted_pts[i + 1], -1)
		if seg_start > seg_end or seg_start < window_start or seg_end > window_end:
			continue

		seg_candidates = [r for s, e, r in relevant if s <= seg_start and e >= seg_start]
		if not seg_candidates:
			continue

		try:
			winner = get_applicable_holiday_rule(emp, target_date=seg_start, rules=seg_candidates)
		except frappe.ValidationError:
			winner = None

		if not winner:
			continue

		if (
			ranges
			and ranges[-1]["rule"] == winner.name
			and ranges[-1]["holiday_list"] == winner.holiday_list
			and add_days(ranges[-1]["to_date"], 1) == seg_start
		):
			ranges[-1]["to_date"] = seg_end
		else:
			ranges.append(
				{
					"employee": emp.name,
					"rule": winner.name,
					"rule_name": winner.rule_name,
					"priority": winner.priority,
					"holiday_list": winner.holiday_list,
					"from_date": seg_start,
					"to_date": seg_end,
				}
			)

	return ranges


def get_holiday_list_ranges_for_employees(employees, from_date=None, to_date=None):
	"""
	Batch resolver returning {employee_id: [range_dicts...]} for a list of Employee IDs
	or employee dicts using a single database query for active rules.
	"""
	if not employees:
		return {}

	emp_dicts = []
	for e in employees:
		ed = _get_employee_dict(e)
		if ed and ed.get("name"):
			emp_dicts.append(ed)

	companies = {e.company for e in emp_dicts if e.get("company")}
	rules_by_company = {}
	for comp in companies:
		rules_by_company[comp] = _load_active_rules(company=comp, from_date=from_date, to_date=to_date)

	result = {}
	for ed in emp_dicts:
		result[ed.name] = get_holiday_list_ranges_for_employee(
			ed,
			from_date=from_date,
			to_date=to_date,
			rules=rules_by_company.get(ed.company, []),
		)
	return result


def get_employees_for_rule_period(rule_doc):
	"""
	For a given Holiday Calendar Rule, return every employee in the rule's Company
	annotated with period-level `holiday_assigned` ('YES'/'NO'):
	  YES means this exact rule wins for at least part of its effective period.
	Uses the authoritative resolver (never company-only substitution).
	"""
	eff_from = getdate(rule_doc.effective_from)
	eff_to = getdate(rule_doc.effective_to) if rule_doc.effective_to else eff_from

	employees = frappe.get_all(
		"Employee",
		filters={"company": rule_doc.company, "status": "Active"},
		fields=["name", "employee_name", "company", "branch", "department", "status", "user_id"],
		order_by="name asc",
	)
	ranges_map = get_holiday_list_ranges_for_employees(employees, from_date=eff_from, to_date=eff_to)

	rows = []
	for emp in employees:
		emp_ranges = [r for r in ranges_map.get(emp.name, []) if r["rule"] == rule_doc.name]
		assigned = "YES" if emp_ranges else "NO"
		rows.append(
			{
				"employee": emp.name,
				"employee_name": emp.employee_name,
				"company": emp.company,
				"branch": emp.branch or "",
				"department": emp.department or "",
				"holiday_assigned": assigned,
				"winning_dates": ", ".join(f"{r['from_date']} to {r['to_date']}" for r in emp_ranges),
				"has_user_account": bool(emp.user_id),
			}
		)
	return rows


def get_affected_employees_for_holiday_date(holiday_list, target_date):
	"""
	Identify EVERY active employee actually affected by a change to `holiday_list`
	on `target_date` using the authoritative resolver (NOT company-only).

	Includes employees WITHOUT linked ERPNext User accounts so they are never
	silently excluded from impact previews or notification tracking.
	"""
	d = getdate(target_date)
	rules = _load_active_rules(from_date=d, to_date=d)
	relevant_companies = sorted({r.company for r in rules if r.holiday_list == holiday_list})
	if not relevant_companies:
		return []

	employees = frappe.get_all(
		"Employee",
		filters={"company": ["in", relevant_companies], "status": "Active"},
		fields=[
			"name",
			"employee_name",
			"company",
			"branch",
			"department",
			"user_id",
			"prefered_email",
			"company_email",
			"personal_email",
		],
		order_by="company asc, name asc",
	)

	rules_by_company = {}
	for comp in relevant_companies:
		rules_by_company[comp] = [r for r in rules if r.company == comp]

	affected = []
	for emp in employees:
		try:
			winner = get_applicable_holiday_rule(emp, target_date=d, rules=rules_by_company.get(emp.company, []))
		except frappe.ValidationError:
			continue
		if not winner or winner.holiday_list != holiday_list:
			continue

		email = emp.prefered_email or emp.company_email or emp.personal_email or ""
		if not email and emp.user_id:
			email = frappe.db.get_value("User", emp.user_id, "email") or ""

		if emp.user_id and email:
			channel = "In-App + Email"
		elif emp.user_id:
			channel = "In-App Only"
		elif email:
			channel = "Email Only (No User Account)"
		else:
			channel = "No User Account / No Email"

		affected.append(
			{
				"employee": emp.name,
				"employee_name": emp.employee_name,
				"company": emp.company,
				"branch": emp.branch or "",
				"department": emp.department or "",
				"rule": winner.name,
				"rule_name": winner.rule_name,
				"priority": winner.priority,
				"holiday_list": winner.holiday_list,
				"user_id": emp.user_id or "",
				"email": email,
				"has_user_account": bool(emp.user_id),
				"notification_channel": channel,
			}
		)
	return affected


def validate_holiday_calendar_rule(
	effective_from,
	effective_to=None,
	company=None,
	branch=None,
	department=None,
	priority=0,
	holiday_list=None,
	rule_name=None,
	enabled=1,
):
	"""Validate Holiday Calendar Rule dates, linked records, and duplicate/overlap protection."""
	if not effective_from:
		frappe.throw("Effective From date is mandatory.")
	if not company:
		frappe.throw("Company is mandatory.")
	if not holiday_list:
		frappe.throw("Holiday List is mandatory.")

	comp_row = frappe.db.get_value("Company", company, ["name", "is_group"], as_dict=True)
	if not comp_row:
		frappe.throw(f"Company '{company}' does not exist.")
	if comp_row.is_group:
		frappe.throw("A group Company cannot be used for Holiday Calendar Rules.")

	if branch and not frappe.db.exists("Branch", branch):
		frappe.throw(f"Branch '{branch}' does not exist.")

	if department:
		dept_row = frappe.db.get_value(
			"Department",
			department,
			["name", "company", "disabled", "is_group"],
			as_dict=True,
		)
		if not dept_row:
			frappe.throw(f"Department '{department}' does not exist.")
		if dept_row.company and dept_row.company != company:
			frappe.throw(f"Department '{department}' does not belong to Company '{company}'.")
		if dept_row.disabled:
			frappe.throw(f"Department '{department}' is disabled.")
		if dept_row.is_group:
			frappe.throw(f"Department '{department}' is a group Department.")

	eff_from = getdate(effective_from)
	eff_to = getdate(effective_to) if effective_to else None
	if eff_to and eff_to < eff_from:
		frappe.throw("Effective To date cannot be earlier than Effective From date.")

	hl_dates = frappe.db.get_value("Holiday List", holiday_list, ["from_date", "to_date"], as_dict=True)
	if not hl_dates or not hl_dates.from_date or not hl_dates.to_date:
		frappe.throw(f"Holiday List '{holiday_list}' must exist with valid From/To dates.")

	if eff_from < getdate(hl_dates.from_date) or eff_from > getdate(hl_dates.to_date):
		frappe.throw(
			f"Effective From ({eff_from}) must be within Holiday List '{holiday_list}' "
			f"period ({hl_dates.from_date} to {hl_dates.to_date})."
		)
	if eff_to and (eff_to < getdate(hl_dates.from_date) or eff_to > getdate(hl_dates.to_date)):
		frappe.throw(
			f"Effective To ({eff_to}) must be within Holiday List '{holiday_list}' "
			f"period ({hl_dates.from_date} to {hl_dates.to_date})."
		)

	if not enabled:
		return

	scope_prio = get_rule_priority({"company": company, "branch": branch, "department": department})
	siblings = frappe.get_all(
		"Holiday Calendar Rule",
		filters={"company": company, "enabled": 1},
		fields=["name", "branch", "department", "priority", "holiday_list", "effective_from", "effective_to"],
	)
	for s in siblings:
		if rule_name and s.name == rule_name:
			continue
		if (s.branch or None) != (branch or None) or (s.department or None) != (department or None):
			continue
		if get_rule_priority(s) != scope_prio or (s.priority or 0) != (priority or 0):
			continue

		s_from = getdate(s.effective_from)
		s_to = getdate(s.effective_to) if s.effective_to else datetime.date(9999, 12, 31)
		n_to = eff_to or datetime.date(9999, 12, 31)
		if eff_from <= s_to and s_from <= n_to:
			kind = "Duplicate" if s.holiday_list == holiday_list else "Conflicting"
			frappe.throw(
				f"{kind} overlapping active Holiday Calendar Rule {s.name} already exists "
				f"for the same scope and period ({s.effective_from} to {s.effective_to or 'Open'})."
			)
