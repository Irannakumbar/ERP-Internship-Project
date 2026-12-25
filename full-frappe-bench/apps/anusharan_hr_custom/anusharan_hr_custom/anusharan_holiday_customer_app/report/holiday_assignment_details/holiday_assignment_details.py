# Copyright (c) 2026, Anusharan Group and contributors
# For license information, please see license.txt

import datetime

import frappe
from frappe.utils import cint, getdate

from anusharan_hr_custom.holiday_rule_resolver import get_holiday_list_ranges_for_employees


def execute(filters=None):
	filters = filters or {}
	return get_columns(), get_data(filters)


def get_columns():
	return [
		{"label": "Employee ID", "fieldname": "employee", "fieldtype": "Link", "options": "Employee", "width": 130},
		{"label": "Employee Name", "fieldname": "employee_name", "fieldtype": "Data", "width": 160},
		{"label": "Company", "fieldname": "company", "fieldtype": "Link", "options": "Company", "width": 160},
		{"label": "Branch", "fieldname": "branch", "fieldtype": "Link", "options": "Branch", "width": 120},
		{"label": "Department", "fieldname": "department", "fieldtype": "Link", "options": "Department", "width": 140},
		{"label": "Holiday Assigned?", "fieldname": "holiday_assigned", "fieldtype": "Data", "width": 120},
		{"label": "Holiday List", "fieldname": "holiday_list", "fieldtype": "Link", "options": "Holiday List", "width": 180},
		{"label": "Applicable Dates", "fieldname": "applicable_dates", "fieldtype": "Data", "width": 190},
		{"label": "Holiday Date", "fieldname": "holiday_date", "fieldtype": "Date", "width": 110},
		{"label": "Weekly Off", "fieldname": "weekly_off", "fieldtype": "Check", "width": 90},
		{"label": "Half Day", "fieldname": "is_half_day", "fieldtype": "Check", "width": 85},
	]


def get_data(filters):
	today = getdate()
	hl_filter = filters.get("holiday_list")

	raw_from = filters.get("from_date")
	raw_to = filters.get("to_date")
	if not raw_from or not raw_to:
		default_from = datetime.date(today.year, 1, 1)
		default_to = datetime.date(today.year, 12, 31)
		if hl_filter and frappe.db.exists("Holiday List", hl_filter):
			hl_span = frappe.db.get_value("Holiday List", hl_filter, ["from_date", "to_date"], as_dict=True)
			if hl_span and hl_span.from_date and hl_span.to_date:
				default_from = getdate(hl_span.from_date)
				default_to = getdate(hl_span.to_date)
		else:
			rule_filters = {"enabled": 1}
			if filters.get("company"):
				rule_filters["company"] = filters["company"]
			rule_rows = frappe.get_all(
				"Holiday Calendar Rule",
				filters=rule_filters,
				fields=["effective_from", "effective_to"],
			)
			if rule_rows:
				starts = [getdate(r.effective_from) for r in rule_rows if r.effective_from]
				ends = [getdate(r.effective_to) for r in rule_rows if r.effective_to]
				if starts:
					default_from = min(starts + [default_from])
				if ends:
					default_to = max(ends + [default_to])
		from_date = getdate(raw_from or default_from)
		to_date = getdate(raw_to or default_to)
	else:
		from_date = getdate(raw_from)
		to_date = getdate(raw_to)

	emp_filters = {"status": "Active"}
	for key in ("company", "branch", "department"):
		if filters.get(key):
			emp_filters[key] = filters[key]
	if filters.get("employee"):
		emp_filters["name"] = filters["employee"]

	employees = frappe.get_all(
		"Employee",
		filters=emp_filters,
		fields=["name", "employee_name", "company", "branch", "department"],
		order_by="company asc, name asc",
	)
	if not employees:
		return []

	ranges_map = get_holiday_list_ranges_for_employees(employees, from_date=from_date, to_date=to_date)

	status_filter = filters.get("status")

	# Preload Holiday List child rows once for referenced Holiday Lists
	hl_names = {r["holiday_list"] for rngs in ranges_map.values() for r in rngs}
	holidays_by_hl = {}
	for hl_name in hl_names:
		rows = frappe.get_all(
			"Holiday",
			filters={"parent": hl_name, "holiday_date": ["between", [from_date, to_date]]},
			fields=["holiday_date", "weekly_off", "is_half_day"],
			order_by="holiday_date asc",
		)
		holidays_by_hl[hl_name] = rows

	output = []
	seen_emp_dates = set()
	for emp in employees:
		emp_ranges = ranges_map.get(emp.name, [])
		if hl_filter:
			emp_ranges = [r for r in emp_ranges if r["holiday_list"] == hl_filter]

		if not emp_ranges:
			if status_filter == "YES":
				continue
			output.append(
				{
					"employee": emp.name,
					"employee_name": emp.employee_name,
					"company": emp.company,
					"branch": emp.branch or "",
					"department": emp.department or "",
					"holiday_assigned": "NO",
					"holiday_list": "",
					"applicable_dates": "",
					"holiday_date": None,
					"weekly_off": 0,
					"is_half_day": 0,
				}
			)
			continue

		if status_filter == "NO":
			continue

		for rng in emp_ranges:
			applicable = f"{rng['from_date']} to {rng['to_date']}"
			hl_dates = [
				h
				for h in holidays_by_hl.get(rng["holiday_list"], [])
				if rng["from_date"] <= getdate(h.holiday_date) <= rng["to_date"]
			]
			if not hl_dates:
				output.append(
					{
						"employee": emp.name,
						"employee_name": emp.employee_name,
						"company": emp.company,
						"branch": emp.branch or "",
						"department": emp.department or "",
						"holiday_assigned": "YES",
						"holiday_list": rng["holiday_list"],
						"applicable_dates": applicable,
						"holiday_date": None,
						"weekly_off": 0,
						"is_half_day": 0,
					}
				)
				continue

			for h in hl_dates:
				dedupe_key = (emp.name, rng["holiday_list"], str(h.holiday_date))
				if dedupe_key in seen_emp_dates:
					continue
				seen_emp_dates.add(dedupe_key)
				output.append(
					{
						"employee": emp.name,
						"employee_name": emp.employee_name,
						"company": emp.company,
						"branch": emp.branch or "",
						"department": emp.department or "",
						"holiday_assigned": "YES",
						"holiday_list": rng["holiday_list"],
						"applicable_dates": applicable,
						"holiday_date": h.holiday_date,
						"weekly_off": cint(h.weekly_off),
						"is_half_day": cint(h.is_half_day),
					}
				)

	return output


@frappe.whitelist()
@frappe.validate_and_sanitize_search_inputs
def get_branches_for_company(doctype, txt, searchfield, start, page_len, filters):
	"""Return Branch values belonging to employees in the selected Company."""
	filters = filters or {}
	company = filters.get("company")
	like_txt = f"%{txt or ''}%"

	if company:
		return frappe.db.sql(
			"""
			SELECT DISTINCT branch
			FROM `tabEmployee`
			WHERE company = %s
				AND branch IS NOT NULL
				AND branch != ''
				AND branch LIKE %s
			ORDER BY branch ASC
			LIMIT %s OFFSET %s
			""",
			(company, like_txt, cint(page_len) or 20, cint(start) or 0),
		)

	return frappe.db.sql(
		"""
		SELECT name
		FROM `tabBranch`
		WHERE name LIKE %s
		ORDER BY name ASC
		LIMIT %s OFFSET %s
		""",
		(like_txt, cint(page_len) or 20, cint(start) or 0),
	)


@frappe.whitelist()
@frappe.validate_and_sanitize_search_inputs
def get_holiday_lists_for_company(doctype, txt, searchfield, start, page_len, filters):
	"""Return Holiday Lists tagged to the selected Company or referenced by an active rule for it."""
	filters = filters or {}
	company = filters.get("company")
	like_txt = f"%{txt or ''}%"

	if company and frappe.get_meta("Holiday List").has_field("custom_company"):
		return frappe.db.sql(
			"""
			SELECT DISTINCT hl.name
			FROM `tabHoliday List` hl
			LEFT JOIN `tabHoliday Calendar Rule` hcr
				ON hcr.holiday_list = hl.name AND hcr.company = %s
			WHERE hl.name LIKE %s
				AND (hl.custom_company = %s OR hcr.name IS NOT NULL)
			ORDER BY hl.from_date DESC, hl.name ASC
			LIMIT %s OFFSET %s
			""",
			(company, like_txt, company, cint(page_len) or 20, cint(start) or 0),
		)

	return frappe.db.sql(
		"""
		SELECT name
		FROM `tabHoliday List`
		WHERE name LIKE %s
		ORDER BY from_date DESC, name ASC
		LIMIT %s OFFSET %s
		""",
		(like_txt, cint(page_len) or 20, cint(start) or 0),
	)
