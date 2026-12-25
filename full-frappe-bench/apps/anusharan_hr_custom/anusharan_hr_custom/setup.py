# Copyright (c) 2026, Anusharan Group and contributors
# For license information, please see license.txt

"""
Idempotent post-install / post-migrate setup helpers for Anusharan Holiday Management.

Configures Custom DocPerms for standard DocTypes (e.g., Holiday List) without
modifying ERPNext or HRMS core files.
"""

import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields


def after_install():
	ensure_holiday_list_company_field()
	ensure_holiday_list_permissions()


def after_migrate():
	ensure_holiday_list_company_field()
	ensure_holiday_list_permissions()


def ensure_holiday_list_company_field():
	"""
	Add an optional Company link field (`custom_company`) on standard Holiday List
	via Custom Field without modifying ERPNext core files.
	"""
	if not frappe.db.exists("DocType", "Holiday List"):
		return

	custom_fields = {
		"Holiday List": [
			{
				"fieldname": "custom_company",
				"label": "Company",
				"fieldtype": "Link",
				"options": "Company",
				"insert_after": "holiday_list_name",
				"in_list_view": 1,
				"in_standard_filter": 1,
				"description": "Company this Holiday Calendar belongs to (optional).",
			}
		]
	}
	create_custom_fields(custom_fields, update=True)
	frappe.clear_cache(doctype="Holiday List")


def ensure_holiday_list_permissions():
	"""
	Ensure HR User can create and edit Holiday Lists and System Manager has full access,
	matching the approved permission matrix without modifying ERPNext core JSON.

	Because Frappe replaces standard DocPerm entries with Custom DocPerm once ANY
	Custom DocPerm row exists for a DocType, this copies all existing standard
	permissions for Holiday List first (idempotently).
	"""
	doctype = "Holiday List"
	if not frappe.db.exists("DocType", doctype):
		return

	has_custom = frappe.db.exists("Custom DocPerm", {"parent": doctype})
	if not has_custom:
		std_perms = frappe.get_all(
			"DocPerm",
			filters={"parent": doctype},
			fields=[
				"role",
				"permlevel",
				"read",
				"write",
				"create",
				"delete",
				"submit",
				"cancel",
				"amend",
				"report",
				"export",
				"import",
				"share",
				"print",
				"email",
				"select",
				"if_owner",
			],
		)
		for perm in std_perms:
			if not frappe.db.exists("Role", perm.role):
				continue
			doc = frappe.get_doc(
				{
					"doctype": "Custom DocPerm",
					"parent": doctype,
					"parenttype": "DocType",
					"parentfield": "permissions",
					**perm,
				}
			)
			doc.insert(ignore_permissions=True)

	desired_roles = {
		"HR User": {
			"read": 1,
			"write": 1,
			"create": 1,
			"delete": 0,
			"select": 1,
			"report": 1,
			"export": 0,
			"print": 1,
			"email": 1,
			"share": 0,
		},
		"HR Manager": {
			"read": 1,
			"write": 1,
			"create": 1,
			"delete": 1,
			"select": 1,
			"report": 1,
			"export": 1,
			"print": 1,
			"email": 1,
			"share": 1,
		},
		"System Manager": {
			"read": 1,
			"write": 1,
			"create": 1,
			"delete": 1,
			"select": 1,
			"report": 1,
			"export": 1,
			"print": 1,
			"email": 1,
			"share": 1,
		},
	}

	for role, flags in desired_roles.items():
		if not frappe.db.exists("Role", role):
			continue
		existing = frappe.db.get_value(
			"Custom DocPerm",
			{"parent": doctype, "role": role, "permlevel": 0},
			"name",
		)
		if existing:
			frappe.db.set_value("Custom DocPerm", existing, flags, update_modified=True)
		else:
			frappe.get_doc(
				{
					"doctype": "Custom DocPerm",
					"parent": doctype,
					"parenttype": "DocType",
					"parentfield": "permissions",
					"role": role,
					"permlevel": 0,
					**flags,
				}
			).insert(ignore_permissions=True)

	frappe.clear_cache(doctype=doctype)
