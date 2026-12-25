// Copyright (c) 2026, Anusharan Group and contributors
// For license information, please see license.txt

frappe.query_reports["Holiday Assignment Details"] = {
	filters: [
		{
			fieldname: "company",
			label: __("Company"),
			fieldtype: "Link",
			options: "Company",
			on_change: function (query_report) {
				query_report.set_filter_value("branch", "");
				query_report.set_filter_value("department", "");
				query_report.set_filter_value("holiday_list", "");
				query_report.set_filter_value("employee", "");
				query_report.refresh();
			},
		},
		{
			fieldname: "branch",
			label: __("Branch"),
			fieldtype: "Link",
			options: "Branch",
			get_query: function () {
				const company = frappe.query_report.get_filter_value("company");
				return {
					query: "anusharan_hr_custom.anusharan_holiday_customer_app.report.holiday_assignment_details.holiday_assignment_details.get_branches_for_company",
					filters: { company: company || "" },
				};
			},
		},
		{
			fieldname: "department",
			label: __("Department"),
			fieldtype: "Link",
			options: "Department",
			get_query: function () {
				const company = frappe.query_report.get_filter_value("company");
				const filters = {};
				if (company) {
					filters.company = company;
				}
				return { filters };
			},
		},
		{
			fieldname: "holiday_list",
			label: __("Holiday List"),
			fieldtype: "Link",
			options: "Holiday List",
			get_query: function () {
				const company = frappe.query_report.get_filter_value("company");
				return {
					query: "anusharan_hr_custom.anusharan_holiday_customer_app.report.holiday_assignment_details.holiday_assignment_details.get_holiday_lists_for_company",
					filters: { company: company || "" },
				};
			},
			on_change: function (query_report) {
				const hl = query_report.get_filter_value("holiday_list");
				if (!hl) {
					query_report.refresh();
					return;
				}
				frappe.db.get_value("Holiday List", hl, ["from_date", "to_date"], (r) => {
					if (r && r.from_date && r.to_date) {
						query_report.set_filter_value("from_date", r.from_date);
						query_report.set_filter_value("to_date", r.to_date);
					}
					query_report.refresh();
				});
			},
		},
		{ fieldname: "from_date", label: __("From Date"), fieldtype: "Date" },
		{ fieldname: "to_date", label: __("To Date"), fieldtype: "Date" },
		{
			fieldname: "employee",
			label: __("Employee"),
			fieldtype: "Link",
			options: "Employee",
			get_query: function () {
				const filters = {};
				const company = frappe.query_report.get_filter_value("company");
				const branch = frappe.query_report.get_filter_value("branch");
				const department = frappe.query_report.get_filter_value("department");
				if (company) {
					filters.company = company;
				}
				if (branch) {
					filters.branch = branch;
				}
				if (department) {
					filters.department = department;
				}
				return { filters };
			},
		},
		{
			fieldname: "status",
			label: __("Holiday Assigned?"),
			fieldtype: "Select",
			options: "\nYES\nNO",
		},
	],
};
