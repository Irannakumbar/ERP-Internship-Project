# Copyright (c) 2026, Anusharan Group and contributors
# For license information, please see license.txt

import json

import frappe


def _serialize(value):
	if value is None:
		return None
	if isinstance(value, str):
		return value
	try:
		return json.dumps(value, indent=2, default=str, sort_keys=True)
	except Exception:
		return str(value)


def log_holiday_audit(
	action,
	result="Info",
	holiday_list=None,
	employee=None,
	reference_doctype=None,
	reference_name=None,
	previous_date=None,
	new_date=None,
	previous_description=None,
	new_description=None,
	previous_properties=None,
	new_properties=None,
	company_impact=None,
	branch_impact=None,
	affected_employees=None,
	notification_status="Not Required",
	notification_details=None,
	reason=None,
	error_reason=None,
	user=None,
):
	"""Write an immutable entry to Holiday Audit Log."""
	if not frappe.db.exists("DocType", "Holiday Audit Log") or not frappe.db.table_exists("Holiday Audit Log"):
		return None

	affected_list = affected_employees if isinstance(affected_employees, list) else []
	doc = frappe.get_doc(
		{
			"doctype": "Holiday Audit Log",
			"timestamp": frappe.utils.now_datetime(),
			"user": user or frappe.session.user or "Administrator",
			"action": (action or "")[:140],
			"result": result if result in ("Success", "Skipped", "Failed", "Info") else "Info",
			"holiday_list": holiday_list,
			"employee": employee,
			"reference_doctype": reference_doctype,
			"reference_name": reference_name,
			"previous_date": previous_date,
			"new_date": new_date,
			"previous_description": previous_description,
			"new_description": new_description,
			"company_impact": (company_impact or "")[:140] or None,
			"branch_impact": (branch_impact or "")[:140] or None,
			"affected_employees_count": len(affected_list),
			"notification_status": notification_status or "Not Required",
			"reason": (str(reason)[:1000] if reason else None),
			"previous_properties": _serialize(previous_properties),
			"new_properties": _serialize(new_properties),
			"affected_employees": _serialize(affected_list) if affected_employees is not None else None,
			"notification_details": _serialize(notification_details) if notification_details is not None else None,
			"error_reason": (str(error_reason)[-4000:] if error_reason else None),
		}
	)
	doc.insert(ignore_permissions=True)
	return doc.name
