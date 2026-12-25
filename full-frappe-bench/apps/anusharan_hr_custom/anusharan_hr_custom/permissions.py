# Copyright (c) 2026, Anusharan Group and contributors
# For license information, please see license.txt

import frappe

ALLOWED_APP_ROLES = {"System Manager", "HR Manager", "HR User"}


def check_app_permission():
	"""
	Control visibility of the Holiday Management tile on the Frappe v16 Desk launcher.

	This does NOT replace backend authorization: all DocType, Report, and API
	permission checks remain enforced server-side.
	"""
	user = frappe.session.user
	if not user or user == "Guest":
		return False
	if user == "Administrator":
		return True
	return bool(ALLOWED_APP_ROLES.intersection(frappe.get_roles(user)))
