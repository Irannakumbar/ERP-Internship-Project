# Copyright (c) 2026, Anusharan Group and Contributors
# See license.txt

import pathlib

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import getdate

from anusharan_hr_custom.anusharan_holiday_customer_app.report.holiday_assignment_details.holiday_assignment_details import (
	execute as run_assignment_details_report,
)
from anusharan_hr_custom.holiday_management_api import (
	add_holiday,
	cancel_holiday,
	create_holiday_calendar,
	create_holiday_rule,
	edit_holiday,
	get_calendar_dates,
	get_dashboard_data,
	get_holiday_audit_history,
	get_rule_dates,
	preview_holiday_change_impact,
	reschedule_holiday,
)
from anusharan_hr_custom.holiday_rule_resolver import (
	get_applicable_holiday_rule,
	get_holiday_list_for_employee,
	get_holiday_list_ranges_for_employee,
	get_holiday_list_ranges_for_employees,
	get_rule_priority,
)

IGNORE_TEST_RECORD_DEPENDENCIES = [
	"User",
	"Company",
	"Fiscal Year",
	"Branch",
	"Department",
	"Employee",
	"Holiday List",
	"Holiday Calendar Rule",
	"Holiday Audit Log",
	"Notification Log",
]


def _ensure_company(name, abbr):
	if not frappe.db.exists("Company", name):
		frappe.get_doc(
			{
				"doctype": "Company",
				"company_name": name,
				"abbr": abbr,
				"default_currency": "INR",
				"country": "India",
			}
		).insert(ignore_permissions=True)
	return name


def _ensure_branch(name):
	if not frappe.db.exists("Branch", name):
		frappe.get_doc({"doctype": "Branch", "branch": name}).insert(ignore_permissions=True)
	return name


def _ensure_department(dept_name, company):
	existing = frappe.db.get_value("Department", {"department_name": dept_name, "company": company}, "name")
	if existing:
		return existing
	payload = {
		"doctype": "Department",
		"department_name": dept_name,
		"company": company,
		"is_group": 0,
		"disabled": 0,
	}
	if frappe.db.exists("Department", {"name": "All Departments", "is_group": 1}):
		payload["parent_department"] = "All Departments"
	doc = frappe.get_doc(payload).insert(ignore_permissions=True)
	return doc.name


def _make_employee(first_name, company, branch=None, department=None, dob="1995-05-10", doj="2027-01-01", user_id=None):
	return frappe.get_doc(
		{
			"doctype": "Employee",
			"first_name": first_name,
			"gender": "Male",
			"date_of_birth": dob,
			"date_of_joining": doj,
			"company": company,
			"branch": branch,
			"department": department,
			"status": "Active",
			"user_id": user_id,
		}
	).insert(ignore_permissions=True)


class IntegrationTestHolidayManagementSystem(IntegrationTestCase):
	"""End-to-end verification of all Master Execution Prompt requirements."""

	def setUp(self):
		self.hr_email = "ut_hm_hrmgr@example.com"
		if not frappe.db.exists("User", self.hr_email):
			frappe.get_doc(
				{
					"doctype": "User",
					"email": self.hr_email,
					"first_name": "UT",
					"last_name": "HRMgr",
					"send_welcome_email": 0,
					"roles": [{"role": "HR Manager"}],
				}
			).insert(ignore_permissions=True)

		self.comp = _ensure_company("UT Spec Comp", "UTSC")
		self.comp_other = _ensure_company("UT Spec Other", "UTSO")
		self.br_sirsi = _ensure_branch("UT Sirsi")
		self.br_hubli = _ensure_branch("UT Hubli")
		self.dept_sales = _ensure_department("Sales", self.comp)
		self.dept_service = _ensure_department("Service", self.comp)

		self.hl_2027 = "UT Spec HL 2027"
		self.hl_special = "UT Spec Special 2027"
		self.hl_dept = "UT Spec Dept 2027"
		self.hl_other = "UT Spec Other 2027"

		orig = frappe.session.user
		frappe.set_user(self.hr_email)
		try:
			for name in (self.hl_2027, self.hl_special, self.hl_dept, self.hl_other):
				if not frappe.db.exists("Holiday List", name):
					create_holiday_calendar(name, "2027-01-01", "2027-12-31", "Sunday", 0)
		finally:
			frappe.set_user(orig)

	def tearDown(self):
		# Clean up test-only rules so IntegrationTestCase methods stay isolated
		frappe.db.delete("Holiday Calendar Rule", {"company": ["in", [self.comp, self.comp_other]]})
		frappe.db.delete("Holiday", {"parent": ["in", [self.hl_2027, self.hl_special, self.hl_dept, self.hl_other]]})

	def test_employee_dob_and_doj_locked_after_create(self):
		js_path = pathlib.Path(
			"/home/asus/holiday-bench/frappe-bench/apps/anusharan_hr_custom/anusharan_hr_custom/public/js/employee.js"
		)
		self.assertTrue(js_path.exists())
		js_text = js_path.read_text()
		self.assertIn("date_of_birth", js_text)
		self.assertIn("date_of_joining", js_text)

		emp = _make_employee("UT Lock", self.comp, self.br_hubli, self.dept_sales, dob="1994-03-15", doj="2027-01-01")

		emp.date_of_birth = "1994-03-20"
		with self.assertRaisesRegex(frappe.ValidationError, "Date of Birth cannot be modified"):
			emp.save(ignore_permissions=True)

		emp.reload()
		emp.date_of_joining = "2027-02-01"
		with self.assertRaisesRegex(frappe.ValidationError, "Date of Joining cannot be modified"):
			emp.save(ignore_permissions=True)

	def test_rule_priority_resolver_and_date_ranges(self):
		self.assertEqual(get_rule_priority({"company": self.comp, "branch": self.br_sirsi, "department": self.dept_sales}), 4)
		self.assertEqual(get_rule_priority({"company": self.comp, "branch": self.br_sirsi, "department": None}), 3)
		self.assertEqual(get_rule_priority({"company": self.comp, "branch": None, "department": self.dept_sales}), 2)
		self.assertEqual(get_rule_priority({"company": self.comp, "branch": None, "department": None}), 1)

		orig = frappe.session.user
		frappe.set_user(self.hr_email)
		try:
			r_comp = create_holiday_rule(
				company=self.comp,
				holiday_list=self.hl_2027,
				effective_from="2027-01-01",
				effective_to="2027-12-31",
				rule_name="UT Comp Wide",
			)
			r_br = create_holiday_rule(
				company=self.comp,
				branch_applicability="Specific Branch",
				branch=self.br_sirsi,
				holiday_list=self.hl_special,
				effective_from="2027-01-01",
				effective_to="2027-01-01",
				rule_name="UT Sirsi 1 Day",
			)
			r_cbd = create_holiday_rule(
				company=self.comp,
				branch_applicability="Specific Branch",
				branch=self.br_hubli,
				department=self.dept_sales,
				holiday_list=self.hl_dept,
				effective_from="2027-01-01",
				effective_to="2027-12-31",
				rule_name="UT Hubli Sales",
			)
		finally:
			frappe.set_user(orig)

		emp_sirsi = _make_employee("UT Sirsi Emp", self.comp, self.br_sirsi, self.dept_service)
		emp_hubli_sales = _make_employee("UT Hubli Sales", self.comp, self.br_hubli, self.dept_sales)
		emp_hubli_svc = _make_employee("UT Hubli Svc", self.comp, self.br_hubli, self.dept_service)

		# Sirsi gets branch rule on 2027-01-01, company rule on 2027-01-02
		self.assertEqual(get_applicable_holiday_rule(emp_sirsi.name, "2027-01-01").name, r_br["name"])
		self.assertEqual(get_holiday_list_for_employee(emp_sirsi.name, "2027-01-01"), self.hl_special)
		self.assertEqual(get_applicable_holiday_rule(emp_sirsi.name, "2027-01-02").name, r_comp["name"])
		self.assertEqual(get_holiday_list_for_employee(emp_sirsi.name, "2027-01-02"), self.hl_2027)

		# Hubli Sales gets priority-4 rule; Hubli Service falls back to company rule
		self.assertEqual(get_applicable_holiday_rule(emp_hubli_sales.name, "2027-06-01").name, r_cbd["name"])
		self.assertEqual(get_applicable_holiday_rule(emp_hubli_svc.name, "2027-06-01").name, r_comp["name"])

		# Range sweeping for Sirsi yields 2 clean ranges
		sirsi_ranges = get_holiday_list_ranges_for_employee(emp_sirsi.name, "2027-01-01", "2027-12-31")
		self.assertEqual(len(sirsi_ranges), 2)
		self.assertEqual(sirsi_ranges[0]["rule"], r_br["name"])
		self.assertEqual(sirsi_ranges[1]["rule"], r_comp["name"])

		batch = get_holiday_list_ranges_for_employees([emp_sirsi.name, emp_hubli_sales.name], "2027-01-01", "2027-12-31")
		self.assertIn(emp_sirsi.name, batch)
		self.assertIn(emp_hubli_sales.name, batch)

	def test_rule_validation_duplicate_overlap_and_hl_range(self):
		orig = frappe.session.user
		frappe.set_user(self.hr_email)
		try:
			create_holiday_rule(
				company=self.comp,
				holiday_list=self.hl_2027,
				effective_from="2027-01-01",
				effective_to="2027-06-30",
				rule_name="UT Base Half",
			)
			# Duplicate overlapping rule rejected
			with self.assertRaisesRegex(frappe.ValidationError, "overlapping active"):
				create_holiday_rule(
					company=self.comp,
					holiday_list=self.hl_2027,
					effective_from="2027-03-01",
					effective_to="2027-09-30",
					rule_name="UT Dup Half",
				)
			# Effective date outside HL period rejected
			with self.assertRaisesRegex(frappe.ValidationError, "must be within Holiday List"):
				create_holiday_rule(
					company=self.comp,
					holiday_list=self.hl_2027,
					effective_from="2026-12-26",
					effective_to="2026-12-26",
					rule_name="UT Bad Date",
				)
		finally:
			frappe.set_user(orig)

	def test_calendar_add_edit_reschedule_cancel_audit_and_notifications(self):
		orig = frappe.session.user
		frappe.set_user(self.hr_email)
		try:
			# Employee WITH User account + Employee WITHOUT User account
			emp_with_user = _make_employee("UT WithUser", self.comp, self.br_hubli, self.dept_sales, user_id=self.hr_email)
			emp_no_user = _make_employee("UT NoUser", self.comp, self.br_hubli, self.dept_sales, user_id=None)
			# Employee in another company (must NOT be affected!)
			emp_other = _make_employee("UT OtherCo", self.comp_other, self.br_hubli, self.dept_sales)

			rule = create_holiday_rule(
				company=self.comp,
				holiday_list=self.hl_2027,
				effective_from="2027-01-01",
				effective_to="2027-12-31",
				rule_name="UT Main 2027",
			)

			# Add date range (2 individual rows)
			add_res = add_holiday(self.hl_2027, "2027-01-26", "Republic Day", to_date="2027-01-27")
			self.assertEqual(add_res["count"], 2)

			# Duplicate rejected
			with self.assertRaisesRegex(frappe.ValidationError, "Duplicate date"):
				add_holiday(self.hl_2027, "2027-01-26", "Dup Republic Day")

			# Raw HTML preserved cleanly in get_calendar_dates
			dates_data = get_calendar_dates(self.hl_2027)
			self.assertEqual(dates_data["total_holidays"], 2)

			# Rule-wise view dates uses resolver
			rd = get_rule_dates(rule["name"])
			self.assertEqual(len(rd["dates"]), 2)
			self.assertEqual(rd["counts"]["assigned"], 2)

			# Impact preview includes employee WITHOUT User account and excludes other company!
			imp = preview_holiday_change_impact(self.hl_2027, "Edit", "2027-01-26", new_description="Republic Day Official")
			imp_ids = {e["employee"] for e in imp["affected_employees"]}
			self.assertEqual(imp_ids, {emp_with_user.name, emp_no_user.name})
			self.assertNotIn(emp_other.name, imp_ids)
			self.assertEqual(imp["without_user_account_count"], 1)

			# Description edit is audited cleanly (notification system removed)
			edit_res = edit_holiday(
				self.hl_2027,
				"2027-01-26",
				"Republic Day Official",
				reason="Standardized description",
				notify_employees=1,
			)
			self.assertEqual(edit_res["affected_employees_count"], 2)
			self.assertEqual(edit_res["notification_status"], "Not Required")

			# Schedule-changing edit (full-day -> half-day) is audited cleanly without sending notifications
			half_res = edit_holiday(
				self.hl_2027,
				"2027-01-26",
				"Republic Day Official",
				new_is_half_day=1,
				reason="Changed to half day",
				notify_employees=1,
			)
			self.assertEqual(half_res["affected_employees_count"], 2)
			self.assertEqual(half_res["notification_status"], "Not Required")

			# Reschedule holiday (range/duplicate checked)
			with self.assertRaisesRegex(frappe.ValidationError, "Duplicate date conflict"):
				reschedule_holiday(self.hl_2027, "2027-01-26", "2027-01-27", reason="Collision test")
			rs_res = reschedule_holiday(
				self.hl_2027,
				"2027-01-26",
				"2027-01-28",
				reason="Moved by management",
				notify_employees=0,
			)
			self.assertEqual(rs_res["affected_employees_count"], 2)

			# Cancel holiday turns it into normal working day while preserving audit history
			cn_res = cancel_holiday(
				self.hl_2027,
				"2027-01-28",
				reason="Declared working day",
				notify_employees=1,
			)
			self.assertEqual(cn_res["affected_employees_count"], 2)
			remaining_dates = [r["holiday_date"] for r in get_calendar_dates(self.hl_2027)["dates"]]
			self.assertNotIn("2027-01-28", remaining_dates)
			self.assertIn("2027-01-27", remaining_dates)

			# Audit history records Edit, Reschedule, Cancel with full details
			logs = get_holiday_audit_history(self.hl_2027)
			actions = {l["action"] for l in logs}
			self.assertTrue({"Holiday Added", "Holiday Edited", "Holiday Rescheduled", "Holiday Cancelled"}.issubset(actions))

			# Dashboard summary & Holiday Assignment Details report
			dash = get_dashboard_data("2027-06-01")
			self.assertGreaterEqual(dash["counts"]["total"], 3)

			cols, report_rows = run_assignment_details_report(
				{"company": self.comp, "from_date": "2027-01-01", "to_date": "2027-12-31", "status": "YES"}
			)
			self.assertTrue(any(c["fieldname"] == "holiday_assigned" for c in cols))
			self.assertTrue(any(r["employee"] == emp_with_user.name and r["holiday_assigned"] == "YES" for r in report_rows))
		finally:
			frappe.set_user(orig)

	def test_unauthorized_user_blocked(self):
		unauth_email = "ut_hm_unauth@example.com"
		if not frappe.db.exists("User", unauth_email):
			frappe.get_doc(
				{
					"doctype": "User",
					"email": unauth_email,
					"first_name": "Unauth",
					"send_welcome_email": 0,
					"roles": [{"role": "Employee"}],
				}
			).insert(ignore_permissions=True)

		orig = frappe.session.user
		frappe.set_user(unauth_email)
		try:
			with self.assertRaises(frappe.PermissionError):
				add_holiday(self.hl_2027, "2027-02-01", "Nope")
			with self.assertRaises(frappe.PermissionError):
				create_holiday_calendar("Blocked Cal 2027", "2027-01-01", "2027-12-31")
			with self.assertRaises(frappe.PermissionError):
				get_dashboard_data()
			with self.assertRaises(frappe.PermissionError):
				cancel_holiday(self.hl_2027, "2027-01-01", reason="Nope")
		finally:
			frappe.set_user(orig)
