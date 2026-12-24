// Copyright (c) 2026, Anusharan Group and contributors
// For license information, please see license.txt
// Keeps Date of Birth and Date of Joining editable during initial Employee creation,
// and makes both read-only (never hidden) after the Employee record is saved.

function lock_employee_immutable_dates(frm) {
	const is_saved = !frm.is_new();
	frm.set_df_property("date_of_birth", "read_only", is_saved ? 1 : 0);
	frm.set_df_property("date_of_joining", "read_only", is_saved ? 1 : 0);
	frm.set_df_property("date_of_birth", "hidden", 0);
	frm.set_df_property("date_of_joining", "hidden", 0);
}

frappe.ui.form.on("Employee", {
	refresh(frm) {
		lock_employee_immutable_dates(frm);
	},
	after_save(frm) {
		lock_employee_immutable_dates(frm);
	},
});
