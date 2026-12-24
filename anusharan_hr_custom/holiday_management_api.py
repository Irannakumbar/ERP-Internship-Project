# Copyright (c) 2026, Anusharan Group and contributors
# For license information, please see license.txt

"""
Backend API for the integrated Holiday Management page.
Always delegates holiday-rule resolution to `holiday_rule_resolver.py`.
"""

import datetime
import re

import frappe
from frappe.utils import add_days, cint, getdate, strip_html_tags

from anusharan_hr_custom.holiday_rule_resolver import (
	get_affected_employees_for_holiday_date,
	get_employees_for_rule_period,
	get_holiday_list_ranges_for_employees,
	get_rule_priority,
)
from anusharan_hr_custom.services.audit_service import log_holiday_audit

AUTHORIZED_HR_ROLES = ("HR Manager", "System Manager")
VIEW_HR_ROLES = ("HR Manager", "HR User", "System Manager")


def _require_roles(allowed_roles, message=None):
	user_roles = set(frappe.get_roles(frappe.session.user))
	if not (user_roles & set(allowed_roles)):
		frappe.throw(
			message or "You are not authorised to perform this Holiday Management action.",
			frappe.PermissionError,
		)


def _readable_text(value):
	return re.sub(r"\s+", " ", strip_html_tags(str(value or ""))).strip()


def _find_holiday_row(hl_doc, target_date):
	d = getdate(target_date)
	for row in hl_doc.holidays:
		if getdate(row.holiday_date) == d:
			return row
	return None


def _get_attendance_leave_overlaps(employee_ids, dates):
	if not employee_ids or not dates:
		return {"attendance": 0, "leave_application": 0}
	date_list = sorted({str(getdate(d)) for d in dates if d})
	att_count = 0
	leave_count = 0
	if frappe.db.exists("DocType", "Attendance"):
		att_count = frappe.db.count(
			"Attendance",
			{"employee": ["in", employee_ids], "attendance_date": ["in", date_list], "docstatus": 1},
		)
	if frappe.db.exists("DocType", "Leave Application"):
		for d in date_list:
			leave_count += frappe.db.count(
				"Leave Application",
				{"employee": ["in", employee_ids], "docstatus": 1, "from_date": ["<=", d], "to_date": [">=", d]},
			)
	return {"attendance": att_count, "leave_application": leave_count}


def _notify_affected_employees(affected_employees, subject, message, reference_doctype="Holiday List", reference_name=None):
	"""
	Notify ONLY affected employees using in-app Notification Log and/or Email.
	Never silently excludes employees without ERPNext User accounts; records per-employee
	channel & honest delivery status.
	"""
	if not affected_employees:
		return "Not Required", []

	details = []
	in_app_sent = 0
	email_queued = 0
	failed = 0
	no_channel = 0

	for emp in affected_employees:
		entry = {
			"employee": emp["employee"],
			"employee_name": emp.get("employee_name", ""),
			"company": emp.get("company", ""),
			"branch": emp.get("branch", ""),
			"user_id": emp.get("user_id") or "",
			"email": emp.get("email") or "",
			"has_user_account": bool(emp.get("has_user_account")),
			"in_app_status": "Skipped (No User Account)" if not emp.get("user_id") else "Pending",
			"email_status": "Skipped (No Email)" if not emp.get("email") else "Pending",
		}

		if emp.get("user_id"):
			try:
				frappe.get_doc(
					{
						"doctype": "Notification Log",
						"subject": subject,
						"email_content": message,
						"for_user": emp["user_id"],
						"type": "Alert",
						"document_type": reference_doctype,
						"document_name": reference_name,
					}
				).insert(ignore_permissions=True)
				entry["in_app_status"] = "Sent"
				in_app_sent += 1
			except Exception as exc:
				entry["in_app_status"] = f"Failed: {exc}"
				failed += 1

		if emp.get("email"):
			try:
				frappe.sendmail(
					recipients=[emp["email"]],
					subject=subject,
					message=message,
					delayed=True,
				)
				entry["email_status"] = "Queued"
				email_queued += 1
			except Exception as exc:
				entry["email_status"] = f"Failed: {exc}"
				failed += 1

		if not emp.get("user_id") and not emp.get("email"):
			no_channel += 1

		details.append(entry)

	total = len(affected_employees)
	if failed and (in_app_sent or email_queued):
		status = "Partial"
	elif failed and not (in_app_sent or email_queued):
		status = "Failed"
	elif no_channel == total:
		status = "No Linked Users"
	elif in_app_sent and not email_queued and no_channel == 0:
		status = "Sent"
	elif email_queued and no_channel == 0:
		status = "Queued"
	else:
		status = "Partial"

	return status, details


@frappe.whitelist()
def get_dashboard_data(as_of_date=None):
	"""Return Holiday Lists, Rules, org masters, and resolver-based Employee Assignment Summary."""
	_require_roles(VIEW_HR_ROLES)

	target = getdate(as_of_date or getdate())
	year_start = datetime.date(target.year, 1, 1)
	year_end = datetime.date(target.year, 12, 31)

	holiday_lists = []
	if frappe.has_permission("Holiday List", "read") or frappe.has_permission("Holiday List", "select"):
		holiday_lists = frappe.get_all(
			"Holiday List",
			fields=["name", "holiday_list_name", "from_date", "to_date", "weekly_off", "total_holidays"],
			order_by="from_date desc, name asc",
		)

	rules = frappe.get_all(
		"Holiday Calendar Rule",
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
		order_by="company asc, effective_from desc, name asc",
	)
	for r in rules:
		r["scope_priority"] = get_rule_priority(r)

	companies = frappe.get_all("Company", filters={"is_group": 0}, pluck="name", order_by="name asc")
	branches = frappe.get_all("Branch", pluck="name", order_by="name asc")
	departments = frappe.get_all(
		"Department",
		filters={"is_group": 0, "disabled": 0},
		fields=["name", "company"],
		order_by="name asc",
	)

	employees = frappe.get_all(
		"Employee",
		filters={"status": "Active"},
		fields=["name", "employee_name", "company", "branch", "department", "status"],
		order_by="company asc, name asc",
	)
	ranges_map = get_holiday_list_ranges_for_employees(employees, from_date=year_start, to_date=year_end)

	emp_summary = []
	assigned_count = 0
	for emp in employees:
		emp_ranges = ranges_map.get(emp.name, [])
		is_assigned = bool(emp_ranges)
		if is_assigned:
			assigned_count += 1
		current_hit = next(
			(r for r in emp_ranges if r["from_date"] <= target <= r["to_date"]),
			emp_ranges[0] if emp_ranges else None,
		)
		emp_summary.append(
			{
				"employee": emp.name,
				"employee_name": emp.employee_name,
				"company": emp.company,
				"branch": emp.branch or "",
				"department": emp.department or "",
				"holiday_assigned": "YES" if is_assigned else "NO",
				"holiday_list": current_hit["holiday_list"] if current_hit else "",
				"rule": current_hit["rule"] if current_hit else "",
				"applicable_dates": ", ".join(
					f"{r['from_date']} to {r['to_date']}" for r in emp_ranges
				),
			}
		)

	return {
		"holiday_lists": holiday_lists,
		"rules": rules,
		"companies": companies,
		"branches": branches,
		"departments": departments,
		"employees": emp_summary,
		"counts": {
			"assigned": assigned_count,
			"unassigned": len(emp_summary) - assigned_count,
			"total": len(emp_summary),
		},
		"can_write_holiday_list": bool(frappe.has_permission("Holiday List", "write")),
		"can_create_holiday_list": bool(frappe.has_permission("Holiday List", "create")),
		"can_write_rule": bool(frappe.has_permission("Holiday Calendar Rule", "create")),
	}


@frappe.whitelist()
def get_calendar_dates(holiday_list):
	"""Return all holiday rows for a Holiday List (raw description preserved in DB)."""
	_require_roles(VIEW_HR_ROLES)
	if not holiday_list or not frappe.db.exists("Holiday List", holiday_list):
		frappe.throw(f"Holiday List '{holiday_list}' does not exist.")

	hl = frappe.get_doc("Holiday List", holiday_list)
	rows = [
		{
			"name": r.name,
			"holiday_date": str(r.holiday_date),
			"description": r.description or "",
			"weekly_off": cint(r.weekly_off),
			"is_half_day": cint(r.is_half_day),
		}
		for r in sorted(hl.holidays, key=lambda x: getdate(x.holiday_date))
	]
	return {
		"holiday_list": hl.name,
		"from_date": str(hl.from_date),
		"to_date": str(hl.to_date),
		"weekly_off": hl.weekly_off or "",
		"total_holidays": len(rows),
		"dates": rows,
	}


@frappe.whitelist()
def get_rule_dates(rule_name):
	"""
	Rule-wise View Dates:
	  1. Shows ONLY holiday dates inside (rule effective period ∩ linked Holiday List period).
	  2. Uses the authoritative resolver for period-level employee YES/NO results.
	"""
	_require_roles(VIEW_HR_ROLES)
	if not rule_name or not frappe.db.exists("Holiday Calendar Rule", rule_name):
		frappe.throw(f"Holiday Calendar Rule '{rule_name}' does not exist.")

	rule = frappe.get_doc("Holiday Calendar Rule", rule_name)
	hl = frappe.get_doc("Holiday List", rule.holiday_list)

	eff_from = max(getdate(rule.effective_from), getdate(hl.from_date))
	eff_to_candidates = [getdate(hl.to_date)]
	if rule.effective_to:
		eff_to_candidates.append(getdate(rule.effective_to))
	eff_to = min(eff_to_candidates)

	dates = []
	if eff_from <= eff_to:
		for row in sorted(hl.holidays, key=lambda x: getdate(x.holiday_date)):
			d = getdate(row.holiday_date)
			if eff_from <= d <= eff_to:
				dates.append(
					{
						"holiday_date": str(d),
						"description": row.description or "",
						"weekly_off": cint(row.weekly_off),
						"is_half_day": cint(row.is_half_day),
					}
				)

	employees = get_employees_for_rule_period(rule)
	assigned_count = sum(1 for e in employees if e["holiday_assigned"] == "YES")

	return {
		"rule": {
			"name": rule.name,
			"rule_name": rule.rule_name,
			"company": rule.company,
			"branch": rule.branch or "All Branches",
			"department": rule.department or "All Departments",
			"holiday_list": rule.holiday_list,
			"effective_from": str(rule.effective_from),
			"effective_to": str(rule.effective_to) if rule.effective_to else "",
			"enabled": cint(rule.enabled),
			"scope_priority": get_rule_priority(rule),
		},
		"dates": dates,
		"employees": employees,
		"counts": {
			"assigned": assigned_count,
			"unassigned": len(employees) - assigned_count,
			"total": len(employees),
		},
	}


@frappe.whitelist(methods=["POST"])
def add_holiday(holiday_list, from_date, description, to_date=None, weekly_off=0, is_half_day=0):
	"""Add single holiday or date range (one row per day) to an existing Holiday List."""
	_require_roles(AUTHORIZED_HR_ROLES)
	if not frappe.has_permission("Holiday List", "write"):
		frappe.throw("You do not have write permission on Holiday List.", frappe.PermissionError)

	if not holiday_list or not frappe.db.exists("Holiday List", holiday_list):
		frappe.throw(f"Holiday List '{holiday_list}' does not exist.")
	if not from_date:
		frappe.throw("From Date is required.")
	if not description or not _readable_text(description):
		frappe.throw("Description is required.")

	d_start = getdate(from_date)
	d_end = getdate(to_date) if to_date else d_start
	if d_end < d_start:
		frappe.throw("To Date cannot be earlier than From Date.")

	hl = frappe.get_doc("Holiday List", holiday_list)
	if d_start < getdate(hl.from_date) or d_end > getdate(hl.to_date):
		frappe.throw(
			f"Dates must be within Holiday List '{hl.name}' period ({hl.from_date} to {hl.to_date})."
		)

	existing = {getdate(r.holiday_date) for r in hl.holidays}
	cur = d_start
	added_dates = []
	while cur <= d_end:
		if cur in existing:
			frappe.throw(f"Duplicate date: {cur} already exists in '{hl.name}'.")
		hl.append(
			"holidays",
			{
				"holiday_date": cur,
				"description": description.strip(),
				"weekly_off": cint(weekly_off),
				"is_half_day": cint(is_half_day),
			},
		)
		added_dates.append(str(cur))
		cur = add_days(cur, 1)

	hl.save(ignore_permissions=False)

	log_holiday_audit(
		action="Holiday Added",
		result="Success",
		holiday_list=hl.name,
		reference_doctype="Holiday List",
		reference_name=hl.name,
		new_date=d_start,
		new_description=_readable_text(description),
		new_properties={
			"dates_added": added_dates,
			"weekly_off": cint(weekly_off),
			"is_half_day": cint(is_half_day),
		},
		reason=f"Added {len(added_dates)} holiday row(s) via Holiday Management page.",
	)
	return {"holiday_list": hl.name, "added_dates": added_dates, "count": len(added_dates)}


@frappe.whitelist(methods=["POST"])
def create_holiday_calendar(calendar_name, from_date, to_date, weekly_off=None, generate_weekly_offs=0):
	"""Create a new standard Holiday List with optional weekly-off date generation."""
	_require_roles(AUTHORIZED_HR_ROLES)
	if not frappe.has_permission("Holiday List", "create"):
		frappe.throw("You do not have create permission on Holiday List.", frappe.PermissionError)

	if not calendar_name or not str(calendar_name).strip():
		frappe.throw("Calendar Name is required.")
	if not from_date or not to_date:
		frappe.throw("From Date and To Date are required.")
	if getdate(to_date) < getdate(from_date):
		frappe.throw("To Date cannot be earlier than From Date.")
	if frappe.db.exists("Holiday List", calendar_name.strip()):
		frappe.throw(f"Holiday List '{calendar_name}' already exists.")

	hl = frappe.get_doc(
		{
			"doctype": "Holiday List",
			"holiday_list_name": calendar_name.strip(),
			"from_date": getdate(from_date),
			"to_date": getdate(to_date),
			"weekly_off": weekly_off or "",
		}
	)
	if cint(generate_weekly_offs) and weekly_off:
		hl.get_weekly_off_dates()
	hl.insert(ignore_permissions=False)

	log_holiday_audit(
		action="Calendar Created",
		result="Success",
		holiday_list=hl.name,
		reference_doctype="Holiday List",
		reference_name=hl.name,
		new_properties={
			"from_date": str(hl.from_date),
			"to_date": str(hl.to_date),
			"weekly_off": hl.weekly_off,
			"total_holidays": len(hl.holidays),
		},
		reason="Created Holiday List via Holiday Management page.",
	)
	return {"name": hl.name, "total_holidays": len(hl.holidays)}


@frappe.whitelist(methods=["POST"])
def create_holiday_rule(
	company,
	holiday_list,
	effective_from,
	effective_to=None,
	rule_name=None,
	branch_applicability="All Branches",
	branch=None,
	department=None,
	priority=0,
	enabled=1,
	notes=None,
):
	"""Create a Holiday Calendar Rule assigning an existing Holiday List."""
	_require_roles(AUTHORIZED_HR_ROLES)
	if not frappe.has_permission("Holiday Calendar Rule", "create"):
		frappe.throw("You do not have create permission on Holiday Calendar Rule.", frappe.PermissionError)

	actual_branch = branch if branch_applicability == "Specific Branch" and branch else None
	doc = frappe.get_doc(
		{
			"doctype": "Holiday Calendar Rule",
			"rule_name": rule_name or None,
			"company": company,
			"branch": actual_branch,
			"department": department or None,
			"holiday_list": holiday_list,
			"effective_from": getdate(effective_from),
			"effective_to": getdate(effective_to) if effective_to else None,
			"priority": cint(priority),
			"enabled": cint(enabled),
			"notes": notes or None,
		}
	)
	doc.insert(ignore_permissions=False)
	return {"name": doc.name, "rule_name": doc.rule_name, "scope_priority": get_rule_priority(doc)}


@frappe.whitelist()
def preview_holiday_change_impact(
	holiday_list,
	action,
	holiday_date,
	new_date=None,
	new_description=None,
	new_weekly_off=None,
	new_is_half_day=None,
):
	"""
	Resolver-based Employee Impact Preview before editing, rescheduling, or cancelling a holiday.
	NEVER substitutes all company employees; NEVER hides employees without ERPNext User accounts.
	"""
	_require_roles(VIEW_HR_ROLES)
	if not holiday_list or not frappe.db.exists("Holiday List", holiday_list):
		frappe.throw(f"Holiday List '{holiday_list}' does not exist.")

	hl = frappe.get_doc("Holiday List", holiday_list)
	row = _find_holiday_row(hl, holiday_date)
	if not row:
		frappe.throw(f"Holiday date {holiday_date} was not found in '{holiday_list}'.")

	old_d = getdate(row.holiday_date)
	target_dates = [old_d]
	if action == "Reschedule" and new_date:
		nd = getdate(new_date)
		if nd < getdate(hl.from_date) or nd > getdate(hl.to_date):
			frappe.throw(f"New date {nd} must be within '{holiday_list}' period ({hl.from_date} to {hl.to_date}).")
		if nd != old_d and _find_holiday_row(hl, nd):
			frappe.throw(f"Duplicate date conflict: {nd} already exists in '{holiday_list}'.")
		target_dates.append(nd)

	affected_map = {}
	for d in target_dates:
		for emp in get_affected_employees_for_holiday_date(holiday_list, d):
			affected_map[emp["employee"]] = emp
	affected = sorted(affected_map.values(), key=lambda x: (x["company"], x["employee"]))

	companies = sorted({e["company"] for e in affected})
	branches = sorted({e["branch"] or "No Branch" for e in affected})
	no_user_count = sum(1 for e in affected if not e["has_user_account"])
	overlaps = _get_attendance_leave_overlaps([e["employee"] for e in affected], target_dates)

	return {
		"holiday_list": holiday_list,
		"action": action,
		"previous": {
			"holiday_date": str(old_d),
			"description": _readable_text(row.description),
			"weekly_off": cint(row.weekly_off),
			"is_half_day": cint(row.is_half_day),
		},
		"proposed": {
			"holiday_date": str(getdate(new_date)) if action == "Reschedule" and new_date else (None if action == "Cancel" else str(old_d)),
			"description": _readable_text(new_description) if new_description is not None else _readable_text(row.description),
			"weekly_off": cint(new_weekly_off) if new_weekly_off is not None else cint(row.weekly_off),
			"is_half_day": cint(new_is_half_day) if new_is_half_day is not None else cint(row.is_half_day),
		},
		"affected_employees_count": len(affected),
		"without_user_account_count": no_user_count,
		"companies": companies,
		"branches": branches,
		"affected_employees": affected,
		"overlaps": overlaps,
	}


@frappe.whitelist(methods=["POST"])
def edit_holiday(holiday_list, holiday_date, new_description, new_weekly_off=0, new_is_half_day=0, reason="", notify_employees=0):
	"""Edit an existing holiday's description and permitted properties with audit & optional notification."""
	_require_roles(AUTHORIZED_HR_ROLES)
	if not frappe.has_permission("Holiday List", "write"):
		frappe.throw("You do not have write permission on Holiday List.", frappe.PermissionError)
	if not new_description or not _readable_text(new_description):
		frappe.throw("Updated description is required.")
	if not reason or not str(reason).strip():
		frappe.throw("Reason for change is required.")

	impact = preview_holiday_change_impact(
		holiday_list=holiday_list,
		action="Edit",
		holiday_date=holiday_date,
		new_description=new_description,
		new_weekly_off=new_weekly_off,
		new_is_half_day=new_is_half_day,
	)

	hl = frappe.get_doc("Holiday List", holiday_list)
	row = _find_holiday_row(hl, holiday_date)
	prev_props = impact["previous"]

	row.description = new_description.strip()
	row.weekly_off = cint(new_weekly_off)
	row.is_half_day = cint(new_is_half_day)
	hl.save(ignore_permissions=False)

	notif_status = "Not Required"
	notif_details = []
	if cint(notify_employees) and impact["affected_employees"]:
		subject = f"Holiday Updated: {_readable_text(new_description)} ({holiday_date})"
		msg = (
			f"Holiday on <b>{holiday_date}</b> in <b>{holiday_list}</b> has been updated.<br>"
			f"Previous: {prev_props['description']}<br>"
			f"Updated: {_readable_text(new_description)}<br>"
			f"Reason: {frappe.utils.escape_html(str(reason).strip())}"
		)
		notif_status, notif_details = _notify_affected_employees(
			impact["affected_employees"], subject, msg, "Holiday List", holiday_list
		)

	audit_name = log_holiday_audit(
		action="Holiday Edited",
		result="Success",
		holiday_list=holiday_list,
		reference_doctype="Holiday List",
		reference_name=holiday_list,
		previous_date=prev_props["holiday_date"],
		new_date=prev_props["holiday_date"],
		previous_description=prev_props["description"],
		new_description=_readable_text(new_description),
		previous_properties=prev_props,
		new_properties=impact["proposed"],
		company_impact=", ".join(impact["companies"]),
		branch_impact=", ".join(impact["branches"]),
		affected_employees=impact["affected_employees"],
		notification_status=notif_status,
		notification_details=notif_details,
		reason=str(reason).strip(),
	)
	return {"audit_log": audit_name, "affected_employees_count": len(impact["affected_employees"]), "notification_status": notif_status}


@frappe.whitelist(methods=["POST"])
def reschedule_holiday(holiday_list, holiday_date, new_date, reason="", new_description=None, notify_employees=0):
	"""Move an existing holiday to a new date with duplicate/range checks, impact preview, audit, and notifications."""
	_require_roles(AUTHORIZED_HR_ROLES)
	if not frappe.has_permission("Holiday List", "write"):
		frappe.throw("You do not have write permission on Holiday List.", frappe.PermissionError)
	if not new_date:
		frappe.throw("New holiday date is required.")
	if not reason or not str(reason).strip():
		frappe.throw("Reason for rescheduling is required.")

	impact = preview_holiday_change_impact(
		holiday_list=holiday_list,
		action="Reschedule",
		holiday_date=holiday_date,
		new_date=new_date,
		new_description=new_description,
	)

	hl = frappe.get_doc("Holiday List", holiday_list)
	row = _find_holiday_row(hl, holiday_date)
	prev_props = impact["previous"]

	row.holiday_date = getdate(new_date)
	if new_description is not None and _readable_text(new_description):
		row.description = new_description.strip()
	hl.save(ignore_permissions=False)

	notif_status = "Not Required"
	notif_details = []
	if cint(notify_employees) and impact["affected_employees"]:
		subject = f"Holiday Rescheduled: {prev_props['description']} ({prev_props['holiday_date']} → {new_date})"
		msg = (
			f"The holiday <b>{prev_props['description']}</b> in <b>{holiday_list}</b> has been moved "
			f"from <b>{prev_props['holiday_date']}</b> to <b>{new_date}</b>.<br>"
			f"Reason: {frappe.utils.escape_html(str(reason).strip())}"
		)
		notif_status, notif_details = _notify_affected_employees(
			impact["affected_employees"], subject, msg, "Holiday List", holiday_list
		)

	audit_name = log_holiday_audit(
		action="Holiday Rescheduled",
		result="Success",
		holiday_list=holiday_list,
		reference_doctype="Holiday List",
		reference_name=holiday_list,
		previous_date=prev_props["holiday_date"],
		new_date=str(getdate(new_date)),
		previous_description=prev_props["description"],
		new_description=impact["proposed"]["description"],
		previous_properties=prev_props,
		new_properties=impact["proposed"],
		company_impact=", ".join(impact["companies"]),
		branch_impact=", ".join(impact["branches"]),
		affected_employees=impact["affected_employees"],
		notification_status=notif_status,
		notification_details=notif_details,
		reason=str(reason).strip(),
	)
	return {"audit_log": audit_name, "affected_employees_count": len(impact["affected_employees"]), "notification_status": notif_status}


@frappe.whitelist(methods=["POST"])
def cancel_holiday(holiday_list, holiday_date, reason="", notify_employees=0):
	"""
	Cancel a holiday so it becomes a normal working day (normal shift applies).
	Preserves the complete cancelled holiday snapshot in Holiday Audit Log BEFORE removal.
	Does NOT modify past Attendance/Leave or confuse overtime / work-on-holiday handling.
	"""
	_require_roles(AUTHORIZED_HR_ROLES)
	if not frappe.has_permission("Holiday List", "write"):
		frappe.throw("You do not have write permission on Holiday List.", frappe.PermissionError)
	if not reason or not str(reason).strip():
		frappe.throw("Reason for cancelling the holiday is required.")

	impact = preview_holiday_change_impact(
		holiday_list=holiday_list,
		action="Cancel",
		holiday_date=holiday_date,
	)

	hl = frappe.get_doc("Holiday List", holiday_list)
	row = _find_holiday_row(hl, holiday_date)
	prev_props = impact["previous"]

	# Remove from active calendar so standard HRMS treats it as a normal working day
	hl.remove(row)
	hl.save(ignore_permissions=False)

	notif_status = "Not Required"
	notif_details = []
	if cint(notify_employees) and impact["affected_employees"]:
		subject = f"Holiday Cancelled (Working Day): {prev_props['description']} ({prev_props['holiday_date']})"
		msg = (
			f"The holiday <b>{prev_props['description']}</b> on <b>{prev_props['holiday_date']}</b> "
			f"in <b>{holiday_list}</b> has been cancelled. This date is now a normal working day.<br>"
			f"Reason: {frappe.utils.escape_html(str(reason).strip())}"
		)
		notif_status, notif_details = _notify_affected_employees(
			impact["affected_employees"], subject, msg, "Holiday List", holiday_list
		)

	audit_name = log_holiday_audit(
		action="Holiday Cancelled",
		result="Success",
		holiday_list=holiday_list,
		reference_doctype="Holiday List",
		reference_name=holiday_list,
		previous_date=prev_props["holiday_date"],
		new_date=None,
		previous_description=prev_props["description"],
		new_description="Cancelled — Normal Working Day",
		previous_properties=prev_props,
		new_properties={"status": "Cancelled", "overlaps_preserved": impact["overlaps"]},
		company_impact=", ".join(impact["companies"]),
		branch_impact=", ".join(impact["branches"]),
		affected_employees=impact["affected_employees"],
		notification_status=notif_status,
		notification_details=notif_details,
		reason=str(reason).strip(),
	)
	return {"audit_log": audit_name, "affected_employees_count": len(impact["affected_employees"]), "notification_status": notif_status}


@frappe.whitelist()
def get_holiday_audit_history(holiday_list=None, limit=100):
	_require_roles(VIEW_HR_ROLES)
	filters = {}
	if holiday_list:
		filters["holiday_list"] = holiday_list
	return frappe.get_all(
		"Holiday Audit Log",
		filters=filters,
		fields=[
			"name",
			"timestamp",
			"user",
			"action",
			"result",
			"holiday_list",
			"previous_date",
			"new_date",
			"previous_description",
			"new_description",
			"company_impact",
			"branch_impact",
			"affected_employees_count",
			"notification_status",
			"reason",
			"affected_employees",
			"notification_details",
		],
		order_by="timestamp desc, creation desc",
		limit_page_length=min(cint(limit) or 100, 500),
	)


@frappe.whitelist()
def get_matching_employees_for_scope(company, branch=None, department=None, limit=50):
	_require_roles(VIEW_HR_ROLES)
	if not company:
		return {"total": 0, "employees": [], "truncated": False}
	filters = {"company": company, "status": "Active"}
	if branch:
		filters["branch"] = branch
	if department:
		filters["department"] = department
	limit = min(max(cint(limit) or 50, 1), 200)
	total = frappe.db.count("Employee", filters=filters)
	employees = frappe.get_all(
		"Employee",
		filters=filters,
		fields=["name", "employee_name", "company", "branch", "department", "status"],
		order_by="employee_name asc, name asc",
		limit_page_length=limit,
	)
	return {"total": total, "employees": employees, "truncated": total > len(employees)}


@frappe.whitelist()
def is_department_in_company(department, company):
	_require_roles(VIEW_HR_ROLES)
	if not department or not company:
		return True
	dept_company = frappe.db.get_value("Department", department, "company")
	return bool(not dept_company or dept_company == company)
