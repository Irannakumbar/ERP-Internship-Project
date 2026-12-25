# Copyright (c) 2026, Anusharan Group and Contributors
# See license.txt

import base64
import datetime
import io
import json
import zipfile

import openpyxl

import frappe
from frappe.tests import IntegrationTestCase

from anusharan_hr_custom.holiday_management_api import (
	download_holiday_import_error_report,
	download_holiday_import_template,
	log_holiday_import_action,
	validate_holiday_import_file,
)
from anusharan_hr_custom.services.holiday_import_service import (
	HOLIDAYS_SHEET_NAME,
	INSTRUCTIONS_SHEET_NAME,
	MAX_FILE_SIZE_BYTES,
	generate_error_report_bytes,
	generate_holiday_import_template_bytes,
	validate_uploaded_workbook_bytes,
)


def _make_xlsx_bytes(rows, sheet_name="Holidays", headers=("Holiday Date", "Holiday Description", "Is Half Day")):
	wb = openpyxl.Workbook()
	ws = wb.active
	ws.title = sheet_name
	if headers is not None:
		ws.append(list(headers))
	for row in rows:
		ws.append(list(row))
	buf = io.BytesIO()
	wb.save(buf)
	return buf.getvalue()


def _b64(data):
	return base64.b64encode(data).decode("ascii")


class TestHolidayExcelImport(IntegrationTestCase):
	def setUp(self):
		self.hr_user = "ut_hi_hrmgr@example.com"
		self.unauth_user = "ut_hi_emp@example.com"
		for email, role in ((self.hr_user, "HR Manager"), (self.unauth_user, "Employee")):
			if not frappe.db.exists("User", email):
				frappe.get_doc(
					{
						"doctype": "User",
						"email": email,
						"first_name": "UT",
						"last_name": role,
						"send_welcome_email": 0,
						"roles": [{"role": role}],
					}
				).insert(ignore_permissions=True)

	def _call_as_hr(self, fn, *args, **kwargs):
		orig = frappe.session.user
		frappe.set_user(self.hr_user)
		try:
			return fn(*args, **kwargs)
		finally:
			frappe.set_user(orig)

	def test_01_template_generation_and_structure(self):
		content = generate_holiday_import_template_bytes()
		self.assertGreater(len(content), 1000)

		wb = openpyxl.load_workbook(io.BytesIO(content))
		self.assertEqual(wb.sheetnames, [HOLIDAYS_SHEET_NAME, INSTRUCTIONS_SHEET_NAME])
		ws = wb[HOLIDAYS_SHEET_NAME]
		self.assertEqual(wb.active.title, HOLIDAYS_SHEET_NAME)
		self.assertEqual(ws.freeze_panes, "A2")
		self.assertIn("HolidaysTable", ws.tables)
		self.assertFalse(ws.tables["HolidaysTable"].tableStyleInfo.showRowStripes)
		headers = [ws.cell(1, i).value for i in (1, 2, 3)]
		self.assertEqual(headers, ["Holiday Date", "Holiday Description", "Is Half Day"])
		self.assertTrue(len(ws.data_validations.dataValidation) >= 1)
		self.assertIn("Yes,No", ws.data_validations.dataValidation[0].formula1)

		# Also verify whitelisted download API
		res = self._call_as_hr(download_holiday_import_template)
		self.assertTrue(res["filename"].endswith(".xlsx"))
		self.assertGreater(len(base64.b64decode(res["content_base64"])), 1000)

	def test_02_valid_upload_and_import(self):
		xlsx = _make_xlsx_bytes(
			[
				(datetime.date(2027, 1, 1), "New Year", "No"),
				("2027-01-14", "Festival Holiday", ""),
				("2027-08-15", "Independence Day", "Yes"),
				("2027-10-02", "[EXAMPLE] Should Be Skipped", "No"),
			]
		)
		res = self._call_as_hr(
			validate_holiday_import_file,
			from_date="2027-01-01",
			to_date="2027-12-31",
			file_name="valid_2027.xlsx",
			file_content_base64=_b64(xlsx),
		)
		self.assertTrue(res["ok"])
		self.assertEqual(res["summary"]["total"], 3)
		self.assertEqual(res["summary"]["valid"], 3)
		self.assertEqual(res["summary"]["invalid"], 0)
		self.assertEqual(res["summary"]["duplicates"], 0)
		self.assertEqual(res["summary"]["example_rows_skipped"], 1)
		self.assertEqual(res["valid_rows"][2]["is_half_day"], 1)
		self.assertEqual(res["valid_rows"][1]["is_half_day"], 0)

	def test_03_missing_date_and_missing_description(self):
		xlsx = _make_xlsx_bytes(
			[
				(None, "No Date Holiday", "No"),
				("2027-01-26", "   ", "No"),
			]
		)
		res = validate_uploaded_workbook_bytes(xlsx, "missing.xlsx", "2027-01-01", "2027-12-31")
		self.assertFalse(res["ok"])
		self.assertEqual(res["summary"]["invalid"], 2)
		self.assertIn("Holiday Date is missing", res["rows"][0]["error_text"])
		self.assertIn("Holiday Description is missing", res["rows"][1]["error_text"])

	def test_04_invalid_dates(self):
		xlsx = _make_xlsx_bytes(
			[
				("2027-02-30", "Impossible Feb Date", "No"),
				("not-a-date", "Garbage Text Date", "No"),
			]
		)
		res = validate_uploaded_workbook_bytes(xlsx, "bad_dates.xlsx", "2027-01-01", "2027-12-31")
		self.assertFalse(res["ok"])
		self.assertEqual(res["summary"]["invalid"], 2)
		self.assertEqual(len(res["error_rows"]), 2)

	def test_05_duplicates_within_excel_and_against_form(self):
		xlsx = _make_xlsx_bytes(
			[
				("2027-01-26", "Republic Day", "No"),
				("2027-01-26", "Republic Day Again", "No"),
				("2027-08-15", "Independence Day", "No"),
			]
		)
		res = validate_uploaded_workbook_bytes(
			xlsx,
			"dups.xlsx",
			"2027-01-01",
			"2027-12-31",
			existing_dates=["2027-08-15"],
			import_mode="append",
		)
		self.assertFalse(res["ok"])
		self.assertEqual(res["summary"]["duplicates"], 2)
		self.assertIn("row 2", res["rows"][1]["error_text"])
		self.assertIn("already exists", res["rows"][2]["error_text"])

	def test_06_out_of_range_and_invalid_half_day(self):
		xlsx = _make_xlsx_bytes(
			[
				("2026-12-31", "Before Range", "No"),
				("2028-01-01", "After Range", "No"),
				("2027-05-01", "May Day", "Maybe"),
			]
		)
		res = validate_uploaded_workbook_bytes(xlsx, "range.xlsx", "2027-01-01", "2027-12-31")
		self.assertFalse(res["ok"])
		self.assertEqual(res["summary"]["invalid"], 3)
		self.assertIn("before", res["rows"][0]["error_text"])
		self.assertIn("after", res["rows"][1]["error_text"])
		self.assertIn("Yes", res["rows"][2]["error_text"])

	def test_07_empty_wrong_sheet_and_wrong_headers(self):
		empty_xlsx = _make_xlsx_bytes([])
		self.assertFalse(validate_uploaded_workbook_bytes(empty_xlsx, "empty.xlsx")["ok"])

		only_ex = generate_holiday_import_template_bytes()
		ex_res = validate_uploaded_workbook_bytes(only_ex, "template_only.xlsx")
		self.assertFalse(ex_res["ok"])
		self.assertEqual(ex_res["summary"]["example_rows_skipped"], 3)

		wrong_sheet = _make_xlsx_bytes([("2027-01-01", "New Year", "No")], sheet_name="WrongTab")
		ws_res = validate_uploaded_workbook_bytes(wrong_sheet, "ws.xlsx")
		self.assertFalse(ws_res["ok"])
		self.assertIn("Holidays", ws_res["message"])

		wrong_hdr = _make_xlsx_bytes(
			[("2027-01-01", "New Year", "No")],
			headers=("Date", "Title", "Half"),
		)
		hdr_res = validate_uploaded_workbook_bytes(wrong_hdr, "hdr.xlsx")
		self.assertFalse(hdr_res["ok"])
		self.assertIn("Holiday Date", hdr_res["message"])

		no_hdr = _make_xlsx_bytes([], headers=None)
		nh_res = validate_uploaded_workbook_bytes(no_hdr, "nohdr.xlsx")
		self.assertFalse(nh_res["ok"])

	def test_08_file_type_size_macro_and_corrupt_guards(self):
		self.assertFalse(validate_uploaded_workbook_bytes(b"a,b,c", "bad.csv")["ok"])
		self.assertFalse(validate_uploaded_workbook_bytes(b"fake", "bad.xls")["ok"])
		self.assertFalse(validate_uploaded_workbook_bytes(b"fake", "bad.xlsm")["ok"])
		self.assertFalse(validate_uploaded_workbook_bytes(b"not-a-zip", "spoof.xlsx")["ok"])

		big = b"0" * (MAX_FILE_SIZE_BYTES + 10)
		big_res = validate_uploaded_workbook_bytes(big, "big.xlsx")
		self.assertFalse(big_res["ok"])
		self.assertIn("5 MB", big_res["message"])

		# Simulate macro-enabled workbook inside .xlsx extension
		buf = io.BytesIO()
		with zipfile.ZipFile(buf, "w") as zf:
			zf.writestr("[Content_Types].xml", "<Types/>")
			zf.writestr("xl/workbook.xml", "<workbook/>")
			zf.writestr("xl/vbaProject.bin", "macro")
		macro_res = validate_uploaded_workbook_bytes(buf.getvalue(), "macro.xlsx")
		self.assertFalse(macro_res["ok"])
		self.assertIn("Macro", macro_res["message"])

	def test_09_error_report_generation(self):
		err_rows = [
			{
				"excel_row": 2,
				"holiday_date": "2027-02-30",
				"description": "Bad Date",
				"is_half_day_label": "No",
				"status": "Invalid",
				"error_text": "Row 2: Invalid date '2027-02-30'.",
			}
		]
		report_bytes = generate_error_report_bytes(err_rows)
		wb = openpyxl.load_workbook(io.BytesIO(report_bytes))
		ws = wb.active
		self.assertEqual(ws.cell(1, 1).value, "Excel Row")
		self.assertEqual(ws.cell(2, 5).value, "Invalid")

		api_res = self._call_as_hr(download_holiday_import_error_report, json.dumps(err_rows))
		self.assertTrue(api_res["filename"].endswith(".xlsx"))

	def test_10_unauthorized_user_blocked(self):
		xlsx = _make_xlsx_bytes([("2027-01-01", "New Year", "No")])
		orig = frappe.session.user
		frappe.set_user(self.unauth_user)
		try:
			with self.assertRaises(frappe.PermissionError):
				download_holiday_import_template()
			with self.assertRaises(frappe.PermissionError):
				validate_holiday_import_file(
					from_date="2027-01-01",
					to_date="2027-12-31",
					file_name="x.xlsx",
					file_content_base64=_b64(xlsx),
				)
			with self.assertRaises(frappe.PermissionError):
				download_holiday_import_error_report(json.dumps([]))
		finally:
			frappe.set_user(orig)

	def test_11_new_existing_and_repeated_holiday_list_import(self):
		hl_name = "UT Excel Import HL 2027"
		if frappe.db.exists("Holiday List", hl_name):
			frappe.delete_doc("Holiday List", hl_name, ignore_permissions=True, force=True)

		# New unsaved Holiday List -> validate -> populate -> save
		xlsx1 = _make_xlsx_bytes(
			[
				("2027-01-01", "New Year", "No"),
				("2027-08-15", "Independence Day", "Yes"),
			]
		)
		v1 = self._call_as_hr(
			validate_holiday_import_file,
			from_date="2027-01-01",
			to_date="2027-12-31",
			file_name="first.xlsx",
			file_content_base64=_b64(xlsx1),
		)
		self.assertTrue(v1["ok"])

		hl = frappe.get_doc(
			{
				"doctype": "Holiday List",
				"holiday_list_name": hl_name,
				"from_date": "2027-01-01",
				"to_date": "2027-12-31",
			}
		)
		for row in v1["valid_rows"]:
			hl.append(
				"holidays",
				{
					"holiday_date": row["holiday_date"],
					"description": row["description"],
					"is_half_day": row["is_half_day"],
					"weekly_off": 0,
				},
			)
		hl.insert(ignore_permissions=True)
		self.assertEqual(hl.total_holidays, 1.5)

		# Repeated import in append mode detects duplicates
		existing_dates = [str(r.holiday_date) for r in hl.holidays]
		v_repeat = self._call_as_hr(
			validate_holiday_import_file,
			from_date="2027-01-01",
			to_date="2027-12-31",
			holiday_list=hl_name,
			existing_dates=json.dumps(existing_dates),
			import_mode="append",
			file_name="repeat.xlsx",
			file_content_base64=_b64(xlsx1),
		)
		self.assertFalse(v_repeat["ok"])
		self.assertEqual(v_repeat["summary"]["duplicates"], 2)

		# Replace mode allows replacing cleanly & logging audit
		v_replace = self._call_as_hr(
			validate_holiday_import_file,
			from_date="2027-01-01",
			to_date="2027-12-31",
			holiday_list=hl_name,
			existing_dates=json.dumps(existing_dates),
			import_mode="replace",
			file_name="replace.xlsx",
			file_content_base64=_b64(xlsx1),
		)
		self.assertTrue(v_replace["ok"])
		audit_id = self._call_as_hr(log_holiday_import_action, hl_name, "replace", 2)
		self.assertTrue(audit_id)

		frappe.delete_doc("Holiday List", hl_name, ignore_permissions=True, force=True)
