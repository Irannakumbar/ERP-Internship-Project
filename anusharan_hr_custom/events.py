# Copyright (c) 2026, Anusharan Group and contributors
# For license information, please see license.txt

import frappe
from frappe.utils import getdate


def validate_employee_immutable_dates(doc, method=None):
	"""
	Protect Date of Birth and Date of Joining from being edited after Employee creation.
	Both fields remain editable when creating a new Employee record.
	"""
	if doc.is_new():
		return

	previous_doc = doc.get_doc_before_save()
	if not previous_doc:
		# Fallback to DB values if called programmatically without doc_before_save
		previous_values = frappe.db.get_value(
			"Employee",
			doc.name,
			["date_of_birth", "date_of_joining"],
			as_dict=True,
		)
		if not previous_values:
			return
		prev_dob = previous_values.date_of_birth
		prev_doj = previous_values.date_of_joining
	else:
		prev_dob = previous_doc.date_of_birth
		prev_doj = previous_doc.date_of_joining

	if prev_dob and doc.date_of_birth and getdate(prev_dob) != getdate(doc.date_of_birth):
		frappe.throw(
			"Date of Birth cannot be modified after the Employee record has been created.",
			title="Field Locked",
		)
	if prev_dob and not doc.date_of_birth:
		frappe.throw(
			"Date of Birth cannot be cleared after the Employee record has been created.",
			title="Field Locked",
		)

	if prev_doj and doc.date_of_joining and getdate(prev_doj) != getdate(doc.date_of_joining):
		frappe.throw(
			"Date of Joining cannot be modified after the Employee record has been created.",
			title="Field Locked",
		)
	if prev_doj and not doc.date_of_joining:
		frappe.throw(
			"Date of Joining cannot be cleared after the Employee record has been created.",
			title="Field Locked",
		)
