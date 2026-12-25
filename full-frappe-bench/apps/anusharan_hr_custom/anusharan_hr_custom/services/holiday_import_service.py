# Copyright (c) 2026, Anusharan Group and contributors
# For license information, please see license.txt

"""
Reusable backend service for Excel Template Generation, Validation, Preview,
and Error Report generation for ERPNext Holiday List bulk import.

Never modifies Frappe/ERPNext core. Never executes formulas or macros.
"""

import datetime
import io
import os
import re
import zipfile

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table, TableStyleInfo

from frappe.utils import getdate, strip_html_tags

TEMPLATE_FILENAME = "Holiday_Import_Template.xlsx"
ERROR_REPORT_FILENAME = "Holiday_Import_Errors.xlsx"
ALLOWED_EXTENSION = ".xlsx"
MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024  # ZIP-bomb guard
MAX_ARCHIVE_ENTRIES = 500
MAX_DATA_ROWS = 2000
MAX_DESCRIPTION_LEN = 500

INSTRUCTIONS_SHEET_NAME = "Instructions"
HOLIDAYS_SHEET_NAME = "Holidays"
EXPECTED_HEADERS = ("Holiday Date", "Holiday Description", "Is Half Day")
EXAMPLE_PREFIX = "[EXAMPLE]"

_EXCEL_ERROR_TOKENS = {"#VALUE!", "#REF!", "#NAME?", "#DIV/0!", "#N/A", "#NUM!", "#NULL!"}
_DATE_FORMATS = ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d")
_YES_VALUES = {"yes", "y"}
_NO_VALUES = {"no", "n"}

# Visual palette matching Anusharan Holiday Management design system
_PLUM = "6B2D5C"
_PLUM_SOFT = "F6EFF4"
_CRIMSON = "8F2634"
_CRIMSON_SOFT = "FBF1F2"
_HEADER_BG = "F3F4F6"
_BORDER_COLOR = "D0D7DE"
_TEXT_DARK = "1C222B"
_TEXT_MUTED = "68707D"


def _thin_border():
	side = Side(style="thin", color=_BORDER_COLOR)
	return Border(left=side, right=side, top=side, bottom=side)


def _clean_text(value):
	if value is None:
		return ""
	text = strip_html_tags(str(value))
	return re.sub(r"\s+", " ", text).strip()


def _safe_filename(filename):
	base = os.path.basename(str(filename or "upload.xlsx")).strip()
	return base or "upload.xlsx"


def generate_holiday_import_template_bytes():
	"""Build and return the official 2-worksheet .xlsx Holiday Import Template bytes.

	Opens directly on the clean 'Holidays' Excel Table (no distracting stripes),
	with 'Instructions' available as the second reference tab.
	"""
	wb = openpyxl.Workbook()
	border = _thin_border()

	# ------------------------------------------------------------------
	# Worksheet 1 (Active): Holidays — clean real Excel Table
	# ------------------------------------------------------------------
	ws = wb.active
	ws.title = HOLIDAYS_SHEET_NAME
	ws.freeze_panes = "A2"
	ws.views.sheetView[0].showGridLines = True

	ws.column_dimensions["A"].width = 20
	ws.column_dimensions["B"].width = 46
	ws.column_dimensions["C"].width = 18

	header_fill = PatternFill(start_color=_PLUM, end_color=_PLUM, fill_type="solid")
	header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
	for col_i, header in enumerate(EXPECTED_HEADERS, start=1):
		hc = ws.cell(row=1, column=col_i, value=header)
		hc.font = header_font
		hc.fill = header_fill
		hc.alignment = Alignment(horizontal="center" if col_i != 2 else "left", vertical="center", indent=1 if col_i == 2 else 0)
		hc.border = border
	ws.row_dimensions[1].height = 28

	sample_rows = [
		(datetime.date(2027, 1, 1), f"{EXAMPLE_PREFIX} New Year", "No"),
		(datetime.date(2027, 1, 14), f"{EXAMPLE_PREFIX} Festival Holiday", "No"),
		(datetime.date(2027, 8, 15), f"{EXAMPLE_PREFIX} Independence Day", "No"),
	]
	example_font = Font(name="Calibri", size=10.5, italic=True, color=_TEXT_MUTED)
	white_fill = PatternFill(start_color="FFFFFF", end_color="FFFFFF", fill_type="solid")
	for r_offset, (dt, desc, half_day) in enumerate(sample_rows, start=2):
		c_date = ws.cell(row=r_offset, column=1, value=dt)
		c_desc = ws.cell(row=r_offset, column=2, value=desc)
		c_hd = ws.cell(row=r_offset, column=3, value=half_day)
		c_date.number_format = "yyyy-mm-dd"
		c_date.alignment = Alignment(horizontal="center", vertical="center")
		c_desc.alignment = Alignment(horizontal="left", vertical="center", indent=1)
		c_hd.alignment = Alignment(horizontal="center", vertical="center")
		for cell in (c_date, c_desc, c_hd):
			cell.font = example_font
			cell.fill = white_fill
			cell.border = border
		ws.row_dimensions[r_offset].height = 24

	# Clean white bordered input rows inside the real Excel Table (A1:C50)
	input_font = Font(name="Calibri", size=10.5, color=_TEXT_DARK)
	for r_i in range(5, 51):
		c_date = ws.cell(row=r_i, column=1)
		c_desc = ws.cell(row=r_i, column=2)
		c_hd = ws.cell(row=r_i, column=3)
		c_date.number_format = "yyyy-mm-dd"
		c_date.alignment = Alignment(horizontal="center", vertical="center")
		c_desc.alignment = Alignment(horizontal="left", vertical="center", indent=1)
		c_hd.alignment = Alignment(horizontal="center", vertical="center")
		for cell in (c_date, c_desc, c_hd):
			cell.font = input_font
			cell.fill = white_fill
			cell.border = border
		ws.row_dimensions[r_i].height = 22

	# Continue date formatting cleanly beyond row 50
	for r_i in range(51, 302):
		ws.cell(row=r_i, column=1).number_format = "yyyy-mm-dd"

	# Real Excel Table object (no alternating stripes, clean light borders + filter headers)
	table = Table(displayName="HolidaysTable", ref="A1:C50")
	table.tableStyleInfo = TableStyleInfo(
		name="TableStyleLight1",
		showFirstColumn=False,
		showLastColumn=False,
		showRowStripes=False,
		showColumnStripes=False,
	)
	ws.add_table(table)

	dv_half_day = DataValidation(type="list", formula1='"Yes,No"', allow_blank=True)
	dv_half_day.promptTitle = "Is Half Day"
	dv_half_day.prompt = "Select Yes or No. Blank is treated as No."
	dv_half_day.errorTitle = "Invalid Value"
	dv_half_day.error = "Please select Yes or No."
	ws.add_data_validation(dv_half_day)
	dv_half_day.add("C2:C500")

	# ------------------------------------------------------------------
	# Worksheet 2: Instructions (reference tab)
	# ------------------------------------------------------------------
	ws_info = wb.create_sheet(title=INSTRUCTIONS_SHEET_NAME)
	ws_info.views.sheetView[0].showGridLines = False

	ws_info.column_dimensions["A"].width = 24
	ws_info.column_dimensions["B"].width = 52
	ws_info.column_dimensions["C"].width = 24

	title_cell = ws_info.cell(row=1, column=1, value="Anusharan Holiday List — Excel Import Template")
	ws_info.merge_cells("A1:C1")
	title_cell.font = Font(name="Calibri", size=15, bold=True, color="FFFFFF")
	title_cell.fill = PatternFill(start_color=_PLUM, end_color=_PLUM, fill_type="solid")
	title_cell.alignment = Alignment(horizontal="left", vertical="center", indent=1)
	ws_info.row_dimensions[1].height = 34

	subtitle = ws_info.cell(
		row=2,
		column=1,
		value="Use the 'Holidays' worksheet (first tab) to enter your holiday dates. Keep worksheet names and Row 1 column headers unchanged.",
	)
	ws_info.merge_cells("A2:C2")
	subtitle.font = Font(name="Calibri", size=11, italic=True, color=_TEXT_DARK)
	subtitle.fill = PatternFill(start_color=_PLUM_SOFT, end_color=_PLUM_SOFT, fill_type="solid")
	subtitle.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True, indent=1)
	ws_info.row_dimensions[2].height = 32

	row_idx = 4
	sec1 = ws_info.cell(row=row_idx, column=1, value="How to Use This Template")
	ws_info.merge_cells(start_row=row_idx, start_column=1, end_row=row_idx, end_column=3)
	sec1.font = Font(name="Calibri", size=12, bold=True, color=_PLUM)
	row_idx += 1

	steps = [
		("Step 1", "Open the 'Holidays' worksheet (first tab at the bottom)."),
		("Step 2", "Enter one holiday per row inside the table below Row 1 (or overwrite the [EXAMPLE] rows)."),
		("Step 3", "Do not rename the 'Holidays' worksheet or change Row 1 column headings."),
		("Step 4", "Save the file as an Excel Workbook (.xlsx). Macros (.xlsm) and .xls/.csv files are rejected."),
		("Step 5", "Return to the Holiday List form, click 'Import Files', upload the file, validate, preview, and confirm."),
	]
	for label, desc in steps:
		c1 = ws_info.cell(row=row_idx, column=1, value=label)
		c2 = ws_info.cell(row=row_idx, column=2, value=desc)
		ws_info.merge_cells(start_row=row_idx, start_column=2, end_row=row_idx, end_column=3)
		c1.font = Font(name="Calibri", size=10.5, bold=True, color=_TEXT_DARK)
		c2.font = Font(name="Calibri", size=10.5, color=_TEXT_DARK)
		c1.alignment = Alignment(vertical="center", indent=1)
		c2.alignment = Alignment(vertical="center", wrap_text=True)
		c1.border = border
		c2.border = border
		ws_info.cell(row=row_idx, column=3).border = border
		ws_info.row_dimensions[row_idx].height = 28
		row_idx += 1

	row_idx += 1
	sec2 = ws_info.cell(row=row_idx, column=1, value="Required Columns in 'Holidays' Worksheet")
	ws_info.merge_cells(start_row=row_idx, start_column=1, end_row=row_idx, end_column=3)
	sec2.font = Font(name="Calibri", size=12, bold=True, color=_PLUM)
	row_idx += 1

	for col_i, h_text in enumerate(("Column Header", "Description & Rules", "Required / Example"), start=1):
		hc = ws_info.cell(row=row_idx, column=col_i, value=h_text)
		hc.font = Font(name="Calibri", size=10.5, bold=True, color=_TEXT_DARK)
		hc.fill = PatternFill(start_color=_HEADER_BG, end_color=_HEADER_BG, fill_type="solid")
		hc.alignment = Alignment(horizontal="left", vertical="center", indent=1)
		hc.border = border
	ws_info.row_dimensions[row_idx].height = 26
	row_idx += 1

	col_guides = [
		(
			"Holiday Date",
			"Date of the holiday in YYYY-MM-DD format (or standard Excel date). Must be inside the Holiday List's From Date and To Date.",
			"Yes  |  2027-01-01",
		),
		(
			"Holiday Description",
			"Clear name of the holiday (up to 500 characters). Extra spaces are trimmed automatically.",
			"Yes  |  New Year",
		),
		(
			"Is Half Day",
			"Choose 'Yes' for a half-day holiday or 'No' for a full-day holiday. Blank cells are treated as 'No'.",
			"No  |  No",
		),
	]
	for hdr, rules, ex in col_guides:
		for col_i, val in enumerate((hdr, rules, ex), start=1):
			cell = ws_info.cell(row=row_idx, column=col_i, value=val)
			cell.font = Font(name="Calibri", size=10.5, bold=(col_i == 1), color=_TEXT_DARK)
			cell.alignment = Alignment(vertical="center", wrap_text=True, indent=1)
			cell.border = border
		ws_info.row_dimensions[row_idx].height = 46
		row_idx += 1

	row_idx += 1
	sec3 = ws_info.cell(row=row_idx, column=1, value="Important Rules")
	ws_info.merge_cells(start_row=row_idx, start_column=1, end_row=row_idx, end_column=3)
	sec3.font = Font(name="Calibri", size=12, bold=True, color=_PLUM)
	row_idx += 1

	rules_list = [
		"Parent details (Holiday List Name, Company, From Date, To Date, Color) are entered in the ERPNext form — do not repeat them here.",
		"Each holiday date may appear only once inside the Excel file.",
		"Rows starting with '[EXAMPLE]' are guidance rows only and are automatically skipped during import.",
		"Do not merge cells in the 'Holidays' worksheet data area.",
		"All dates must fall within the selected Holiday List's From Date and To Date.",
	]
	for rule_text in rules_list:
		rc = ws_info.cell(row=row_idx, column=1, value=f"•  {rule_text}")
		ws_info.merge_cells(start_row=row_idx, start_column=1, end_row=row_idx, end_column=3)
		rc.font = Font(name="Calibri", size=10.5, color=_TEXT_DARK)
		rc.alignment = Alignment(vertical="center", wrap_text=True, indent=1)
		ws_info.row_dimensions[row_idx].height = 24
		row_idx += 1

	# Ensure 'Holidays' is always the active sheet when opened in Excel
	wb.active = 0

	out = io.BytesIO()
	wb.save(out)
	return out.getvalue()


def _validate_archive_safety(content, filename):
	"""Verify extension, size, genuine OOXML zip structure, and absence of macros."""
	safe_name = _safe_filename(filename)
	lower = safe_name.lower()
	if not lower.endswith(ALLOWED_EXTENSION):
		return False, safe_name, "Please upload a valid .xlsx Excel file. (.xls, .xlsm, and .csv files are not supported.)"
	if not content:
		return False, safe_name, "The uploaded Excel file is empty."
	if len(content) > MAX_FILE_SIZE_BYTES:
		return False, safe_name, "The uploaded file is too large. Maximum allowed size is 5 MB."

	buf = io.BytesIO(content)
	if not zipfile.is_zipfile(buf):
		return False, safe_name, "Please upload a valid Excel (.xlsx) workbook."

	try:
		with zipfile.ZipFile(io.BytesIO(content), "r") as zf:
			infos = zf.infolist()
			if len(infos) > MAX_ARCHIVE_ENTRIES:
				return False, safe_name, "The uploaded Excel file structure is not supported."
			total_uncompressed = 0
			names = set()
			for info in infos:
				entry_lower = info.filename.lower()
				names.add(entry_lower)
				total_uncompressed += info.file_size or 0
				if "vbaproject.bin" in entry_lower or "vbadata" in entry_lower:
					return False, safe_name, "Macro-enabled Excel files are not allowed. Please upload a standard .xlsx file."
			if total_uncompressed > MAX_UNCOMPRESSED_BYTES:
				return False, safe_name, "The uploaded Excel file exceeds safe processing limits."
			if "[content_types].xml" not in names or "xl/workbook.xml" not in names:
				return False, safe_name, "The uploaded file is not a valid Excel (.xlsx) workbook."
	except zipfile.BadZipFile:
		return False, safe_name, "The uploaded Excel file appears corrupted or invalid."

	return True, safe_name, None


def _parse_excel_date(value):
	"""Return (date_obj, error_msg). Never guesses ambiguous garbage."""
	if value is None or (isinstance(value, str) and not value.strip()):
		return None, "Holiday Date is missing."
	if isinstance(value, bool):
		return None, "Holiday Date is invalid."
	if isinstance(value, datetime.datetime):
		return value.date(), None
	if isinstance(value, datetime.date):
		return value, None
	if isinstance(value, (int, float)):
		return None, "Holiday Date must be a valid Excel date or YYYY-MM-DD text."

	text = str(value).strip()
	if text.upper() in _EXCEL_ERROR_TOKENS or text.startswith("="):
		return None, "Holiday Date contains an invalid formula or error value."

	for fmt in _DATE_FORMATS:
		try:
			return datetime.datetime.strptime(text, fmt).date(), None
		except ValueError:
			continue
	return None, f"Invalid date '{text}'. Use YYYY-MM-DD format (for example, 2027-01-01)."


def _parse_half_day(value):
	"""Return (0_or_1, label, error_msg)."""
	if value is None:
		return 0, "No", None
	if isinstance(value, bool):
		return (1, "Yes", None) if value else (0, "No", None)
	text = str(value).strip()
	if not text:
		return 0, "No", None
	low = text.lower()
	if low in _YES_VALUES:
		return 1, "Yes", None
	if low in _NO_VALUES:
		return 0, "No", None
	return 0, text, f"Invalid Is Half Day value '{text}'. Use 'Yes', 'No', or leave blank."


def _parse_bound_date(value):
	if not value:
		return None
	try:
		return getdate(value)
	except Exception:
		return None


def validate_uploaded_workbook_bytes(
	content,
	filename,
	from_date=None,
	to_date=None,
	existing_dates=None,
	import_mode="append",
):
	"""
	Validate uploaded .xlsx bytes and return a structured preview dict.
	Never modifies the database.
	"""
	ok_file, safe_name, file_err = _validate_archive_safety(content, filename)
	if not ok_file:
		return {
			"ok": False,
			"filename": safe_name,
			"import_mode": import_mode,
			"summary": {"total": 0, "valid": 0, "invalid": 0, "duplicates": 0, "example_rows_skipped": 0},
			"rows": [],
			"valid_rows": [],
			"error_rows": [],
			"message": file_err,
		}

	bound_from = _parse_bound_date(from_date)
	bound_to = _parse_bound_date(to_date)
	if bound_from and bound_to and bound_to < bound_from:
		return {
			"ok": False,
			"filename": safe_name,
			"import_mode": import_mode,
			"summary": {"total": 0, "valid": 0, "invalid": 0, "duplicates": 0, "example_rows_skipped": 0},
			"rows": [],
			"valid_rows": [],
			"error_rows": [],
			"message": "To Date cannot be earlier than From Date on the Holiday List form.",
		}

	mode = "replace" if str(import_mode or "").lower() == "replace" else "append"
	existing_set = set()
	if mode == "append" and existing_dates:
		for item in existing_dates:
			d = _parse_bound_date(item)
			if d:
				existing_set.add(d)

	wb = None
	try:
		wb = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True)
		if HOLIDAYS_SHEET_NAME not in wb.sheetnames:
			return {
				"ok": False,
				"filename": safe_name,
				"import_mode": mode,
				"summary": {"total": 0, "valid": 0, "invalid": 0, "duplicates": 0, "example_rows_skipped": 0},
				"rows": [],
				"valid_rows": [],
				"error_rows": [],
				"message": f"The Excel template structure is incorrect. Worksheet '{HOLIDAYS_SHEET_NAME}' was not found.",
			}

		ws = wb[HOLIDAYS_SHEET_NAME]
		row_iter = ws.iter_rows(values_only=True)
		header_row = next(row_iter, None)
		if not header_row:
			return {
				"ok": False,
				"filename": safe_name,
				"import_mode": mode,
				"summary": {"total": 0, "valid": 0, "invalid": 0, "duplicates": 0, "example_rows_skipped": 0},
				"rows": [],
				"valid_rows": [],
				"error_rows": [],
				"message": "The Excel template structure is incorrect. Row 1 column headers are missing.",
			}

		actual_headers = tuple(_clean_text(c) for c in list(header_row)[:3])
		expected_lower = tuple(h.lower() for h in EXPECTED_HEADERS)
		actual_lower = tuple(h.lower() for h in actual_headers)
		if actual_lower != expected_lower:
			return {
				"ok": False,
				"filename": safe_name,
				"import_mode": mode,
				"summary": {"total": 0, "valid": 0, "invalid": 0, "duplicates": 0, "example_rows_skipped": 0},
				"rows": [],
				"valid_rows": [],
				"error_rows": [],
				"message": (
					"The Excel template structure is incorrect. Row 1 headers must be: "
					+ ", ".join(EXPECTED_HEADERS)
					+ "."
				),
			}

		preview_rows = []
		valid_rows = []
		error_rows = []
		seen_in_file = {}
		example_skipped = 0
		processed_count = 0

		for excel_row_num, raw_vals in enumerate(row_iter, start=2):
			vals = list(raw_vals) if raw_vals else []
			raw_date = vals[0] if len(vals) > 0 else None
			raw_desc = vals[1] if len(vals) > 1 else None
			raw_hd = vals[2] if len(vals) > 2 else None

			# Skip completely empty rows
			if (
				(raw_date is None or str(raw_date).strip() == "")
				and (raw_desc is None or str(raw_desc).strip() == "")
				and (raw_hd is None or str(raw_hd).strip() == "")
			):
				continue

			# Skip clearly marked template example rows
			desc_clean = _clean_text(raw_desc)
			if desc_clean.upper().startswith(EXAMPLE_PREFIX):
				example_skipped += 1
				continue

			processed_count += 1
			if processed_count > MAX_DATA_ROWS:
				return {
					"ok": False,
					"filename": safe_name,
					"import_mode": mode,
					"summary": {
						"total": len(preview_rows),
						"valid": len(valid_rows),
						"invalid": len(error_rows),
						"duplicates": sum(1 for r in preview_rows if r["status"] == "Duplicate"),
						"example_rows_skipped": example_skipped,
					},
					"rows": preview_rows,
					"valid_rows": valid_rows,
					"error_rows": error_rows,
					"message": f"Too many rows in the Excel file. Maximum allowed is {MAX_DATA_ROWS} holidays per import.",
				}

			errors = []
			is_duplicate = False

			parsed_date, date_err = _parse_excel_date(raw_date)
			if date_err:
				errors.append(f"Row {excel_row_num}: {date_err}")
				date_display = "" if raw_date is None else _clean_text(raw_date)
			else:
				date_display = parsed_date.isoformat()
				if bound_from and parsed_date < bound_from:
					errors.append(
						f"Row {excel_row_num}: Date {date_display} is before the Holiday List From Date ({bound_from})."
					)
				elif bound_to and parsed_date > bound_to:
					errors.append(
						f"Row {excel_row_num}: Date {date_display} is after the Holiday List To Date ({bound_to})."
					)

				if parsed_date in seen_in_file:
					is_duplicate = True
					errors.append(
						f"Row {excel_row_num}: Duplicate date {date_display} (already listed in Excel row {seen_in_file[parsed_date]})."
					)
				else:
					seen_in_file[parsed_date] = excel_row_num
					if parsed_date in existing_set:
						is_duplicate = True
						errors.append(
							f"Row {excel_row_num}: Date {date_display} already exists in this Holiday List."
						)

			if isinstance(raw_desc, str) and raw_desc.strip().upper() in _EXCEL_ERROR_TOKENS:
				errors.append(f"Row {excel_row_num}: Holiday Description contains an Excel error value.")
			elif not desc_clean:
				errors.append(f"Row {excel_row_num}: Holiday Description is missing.")
			elif len(desc_clean) > MAX_DESCRIPTION_LEN:
				errors.append(
					f"Row {excel_row_num}: Holiday Description is too long (maximum {MAX_DESCRIPTION_LEN} characters)."
				)

			hd_int, hd_label, hd_err = _parse_half_day(raw_hd)
			if hd_err:
				errors.append(f"Row {excel_row_num}: {hd_err}")

			if errors:
				status = "Duplicate" if is_duplicate and len(errors) == 1 else ("Duplicate" if is_duplicate else "Invalid")
			else:
				status = "Valid"

			row_entry = {
				"excel_row": excel_row_num,
				"holiday_date": date_display,
				"description": desc_clean,
				"is_half_day": hd_int,
				"is_half_day_label": hd_label,
				"status": status,
				"errors": errors,
				"error_text": " | ".join(errors),
			}
			preview_rows.append(row_entry)
			if status == "Valid":
				valid_rows.append(row_entry)
			else:
				error_rows.append(row_entry)
	finally:
		if wb is not None:
			wb.close()

	if not preview_rows:
		msg = "No holiday rows were found in the 'Holidays' worksheet."
		if example_skipped:
			msg += f" ({example_skipped} [EXAMPLE] sample row(s) were skipped automatically.)"
		return {
			"ok": False,
			"filename": safe_name,
			"import_mode": mode,
			"summary": {
				"total": 0,
				"valid": 0,
				"invalid": 0,
				"duplicates": 0,
				"example_rows_skipped": example_skipped,
			},
			"rows": [],
			"valid_rows": [],
			"error_rows": [],
			"message": msg,
		}

	dup_count = sum(1 for r in preview_rows if r["status"] == "Duplicate")
	invalid_only_count = sum(1 for r in preview_rows if r["status"] == "Invalid")
	all_ok = len(error_rows) == 0 and len(valid_rows) > 0

	if all_ok:
		summary_msg = f"All {len(valid_rows)} holiday row(s) passed validation and are ready to import."
		if example_skipped:
			summary_msg += f" ({example_skipped} sample [EXAMPLE] row(s) skipped.)"
	else:
		summary_msg = (
			f"Please correct the highlighted rows before importing: "
			f"{len(error_rows)} row(s) need attention ({dup_count} duplicate, {invalid_only_count} invalid)."
		)

	return {
		"ok": all_ok,
		"filename": safe_name,
		"import_mode": mode,
		"summary": {
			"total": len(preview_rows),
			"valid": len(valid_rows),
			"invalid": invalid_only_count,
			"duplicates": dup_count,
			"example_rows_skipped": example_skipped,
		},
		"rows": preview_rows,
		"valid_rows": valid_rows,
		"error_rows": error_rows,
		"message": summary_msg,
	}


def generate_error_report_bytes(error_rows):
	"""Generate a clean downloadable .xlsx error report for rejected rows."""
	wb = openpyxl.Workbook()
	ws = wb.active
	ws.title = "Import Errors"
	ws.freeze_panes = "A2"
	border = _thin_border()

	headers = ("Excel Row", "Holiday Date", "Holiday Description", "Is Half Day", "Status", "Error Reason")
	widths = (12, 16, 36, 14, 13, 56)
	for col_i, (h, w) in enumerate(zip(headers, widths), start=1):
		ws.column_dimensions[openpyxl.utils.get_column_letter(col_i)].width = w
		hc = ws.cell(row=1, column=col_i, value=h)
		hc.font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
		hc.fill = PatternFill(start_color=_CRIMSON, end_color=_CRIMSON, fill_type="solid")
		hc.alignment = Alignment(horizontal="left" if col_i in (3, 6) else "center", vertical="center")
		hc.border = border
	ws.row_dimensions[1].height = 26

	err_fill = PatternFill(start_color=_CRIMSON_SOFT, end_color=_CRIMSON_SOFT, fill_type="solid")
	for r_i, item in enumerate(error_rows or [], start=2):
		if not isinstance(item, dict):
			continue
		vals = (
			item.get("excel_row", ""),
			_clean_text(item.get("holiday_date", "")),
			_clean_text(item.get("description", "")),
			_clean_text(item.get("is_half_day_label", "")),
			_clean_text(item.get("status", "Invalid")),
			_clean_text(item.get("error_text", "")),
		)
		for col_i, val in enumerate(vals, start=1):
			c = ws.cell(row=r_i, column=col_i, value=val)
			c.font = Font(name="Calibri", size=10.5, color=_CRIMSON if col_i in (5, 6) else _TEXT_DARK)
			c.fill = err_fill
			c.alignment = Alignment(
				horizontal="left" if col_i in (3, 6) else "center",
				vertical="center",
				wrap_text=(col_i in (3, 6)),
			)
			c.border = border
		ws.row_dimensions[r_i].height = 28

	out = io.BytesIO()
	wb.save(out)
	return out.getvalue()
