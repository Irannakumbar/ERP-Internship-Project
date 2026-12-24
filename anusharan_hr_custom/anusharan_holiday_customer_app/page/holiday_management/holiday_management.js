// Copyright (c) 2026, Anusharan Group and contributors
// Integrated Holiday Management Page for Frappe HRMS v16.

const safe = (value) => frappe.utils.escape_html(String(value == null ? "" : value));

function display_text(value) {
	const raw = String(value == null ? "" : value);
	const parsed = new DOMParser().parseFromString(raw, "text/html");
	const readable = (parsed.body.textContent || "").replace(/\s+/g, " ").trim();
	return safe(readable);
}

frappe.pages["holiday-management"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: __("Holiday Management"),
		single_column: true,
	});

	wrapper._hm_state = {
		page,
		data: null,
		active_tab: "calendars",
		selected_calendar: null,
		selected_rule: null,
	};

	const $body = $(`
		<div class="hm-wrap" style="padding: 12px 4px;">
			<style>
				.hm-wrap .hm-table-card {
					border: 1px solid #e2e6ed;
					border-radius: 8px;
					background: #fff;
					overflow: auto;
				}
				.hm-wrap table.hm-table {
					width: 100%;
					margin: 0;
					border-collapse: collapse;
					font-size: 13px;
					table-layout: fixed;
				}
				.hm-wrap table.hm-table th,
				.hm-wrap table.hm-table td {
					padding: 9px 12px;
					vertical-align: middle;
					border: 1px solid #e8ecf2;
					word-wrap: break-word;
				}
				.hm-wrap table.hm-table thead th {
					background: #f6f8fb;
					color: #1b2a4a;
					font-weight: 600;
					font-size: 12.5px;
					white-space: nowrap;
					border-bottom: 1px solid #d8dee8;
				}
				.hm-wrap table.hm-table tbody tr:hover {
					background: #fafbfd;
				}
				.hm-wrap table.hm-table .hm-col-center {
					text-align: center;
				}
				.hm-wrap table.hm-table .hm-col-right {
					text-align: right;
				}
				.hm-wrap table.hm-table .hm-col-nowrap {
					white-space: nowrap;
				}
				.hm-wrap table.hm-table .hm-actions {
					display: inline-flex;
					align-items: center;
					justify-content: center;
					gap: 6px;
					flex-wrap: nowrap;
				}
			</style>
			<div class="hm-tabs" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;border-bottom:1px solid #e2e6ed;padding-bottom:10px;">
				<button class="btn btn-sm btn-primary hm-tab" data-tab="calendars">${__("Holiday Calendars & Dates")}</button>
				<button class="btn btn-sm btn-default hm-tab" data-tab="rules">${__("Holiday Calendar Rules")}</button>
				<button class="btn btn-sm btn-default hm-tab" data-tab="employees">${__("Employee Assignment Summary")}</button>
				<button class="btn btn-sm btn-default hm-tab" data-tab="audit">${__("Holiday Audit History")}</button>
				<div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap;">
					<button class="btn btn-sm btn-default hm-open-report">${__("Holiday Assignment Details Report")}</button>
					<button class="btn btn-sm btn-default hm-refresh">${__("Refresh")}</button>
				</div>
			</div>
			<div class="hm-content"></div>
		</div>
	`).appendTo(page.main);

	$body.on("click", ".hm-tab", function () {
		const tab = $(this).data("tab");
		wrapper._hm_state.active_tab = tab;
		$body.find(".hm-tab").removeClass("btn-primary").addClass("btn-default");
		$(this).removeClass("btn-default").addClass("btn-primary");
		render_active_tab(wrapper);
	});

	$body.on("click", ".hm-open-report", () => {
		frappe.set_route("query-report", "Holiday Assignment Details");
	});

	$body.on("click", ".hm-refresh", () => {
		load_dashboard(wrapper);
	});

	load_dashboard(wrapper);
};

function load_dashboard(wrapper) {
	const $content = $(wrapper).find(".hm-content");
	$content.html(`<div class="text-muted" style="padding:20px;">${__("Loading Holiday Management data...")}</div>`);
	frappe.call({
		method: "anusharan_hr_custom.holiday_management_api.get_dashboard_data",
		callback(r) {
			wrapper._hm_state.data = r.message || {};
			render_active_tab(wrapper);
		},
	});
}

function render_active_tab(wrapper) {
	const tab = wrapper._hm_state.active_tab;
	if (tab === "calendars") render_calendars_tab(wrapper);
	else if (tab === "rules") render_rules_tab(wrapper);
	else if (tab === "employees") render_employees_tab(wrapper);
	else if (tab === "audit") render_audit_tab(wrapper);
}

function render_calendars_tab(wrapper) {
	const state = wrapper._hm_state;
	const data = state.data || {};
	const lists = data.holiday_lists || [];
	const $content = $(wrapper).find(".hm-content");

	const rows = lists
		.map(
			(hl) => `<tr>
				<td><a href="/desk/holiday-list/${encodeURIComponent(hl.name)}"><b>${safe(hl.name)}</b></a></td>
				<td class="hm-col-nowrap">${safe(hl.from_date)}</td>
				<td class="hm-col-nowrap">${safe(hl.to_date)}</td>
				<td class="hm-col-center">${safe(hl.weekly_off || "—")}</td>
				<td class="hm-col-center">${safe(hl.total_holidays || 0)}</td>
				<td class="hm-col-center hm-col-nowrap">
					<span class="hm-actions">
						<button class="btn btn-xs btn-default hm-view-cal-dates" data-hl="${safe(hl.name)}">${__("View Dates")}</button>
						${
							data.can_write_holiday_list
								? `<button class="btn btn-xs btn-default hm-add-holiday" data-hl="${safe(hl.name)}">${__("Add Holiday")}</button>`
								: ""
						}
					</span>
				</td>
			</tr>`
		)
		.join("");

	$content.html(`
		<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
			<h4 style="margin:0;">${__("Existing Holiday Lists")} (${lists.length})</h4>
			<div style="display:flex;gap:6px;">
				${data.can_create_holiday_list ? `<button class="btn btn-sm btn-primary hm-new-cal">${__("Create Holiday Calendar")}</button>` : ""}
				${data.can_write_holiday_list ? `<button class="btn btn-sm btn-default hm-add-holiday-pick">${__("Add Holiday")}</button>` : ""}
			</div>
		</div>
		<div class="hm-table-card">
			<table class="table table-bordered table-sm hm-table">
				<colgroup>
					<col style="width:24%;">
					<col style="width:14%;">
					<col style="width:14%;">
					<col style="width:14%;">
					<col style="width:10%;">
					<col style="width:24%;">
				</colgroup>
				<thead><tr>
					<th>${__("Holiday List")}</th>
					<th>${__("From Date")}</th>
					<th>${__("To Date")}</th>
					<th class="hm-col-center">${__("Weekly Off")}</th>
					<th class="hm-col-center">${__("Entries")}</th>
					<th class="hm-col-center">${__("Actions")}</th>
				</tr></thead>
				<tbody>${rows || `<tr><td colspan="6" class="text-muted hm-col-center">${__("No Holiday Lists found.")}</td></tr>`}</tbody>
			</table>
		</div>
		<div class="hm-cal-dates-area" style="margin-top:16px;"></div>
	`);

	$content.find(".hm-new-cal").on("click", () => open_create_calendar_dialog(wrapper));
	$content.find(".hm-add-holiday-pick").on("click", () => open_add_holiday_dialog(wrapper, null));
	$content.find(".hm-add-holiday").on("click", function () {
		open_add_holiday_dialog(wrapper, $(this).attr("data-hl"));
	});
	$content.find(".hm-view-cal-dates").on("click", function () {
		load_calendar_dates(wrapper, $(this).attr("data-hl"));
	});

	if (state.selected_calendar) {
		load_calendar_dates(wrapper, state.selected_calendar);
	}
}

function load_calendar_dates(wrapper, holiday_list) {
	wrapper._hm_state.selected_calendar = holiday_list;
	const $area = $(wrapper).find(".hm-cal-dates-area");
	const canWrite = Boolean((wrapper._hm_state.data || {}).can_write_holiday_list);
	$area.html(`<div class="text-muted">${__("Loading dates...")}</div>`);

	frappe.call({
		method: "anusharan_hr_custom.holiday_management_api.get_calendar_dates",
		args: { holiday_list },
		callback(r) {
			const res = r.message || {};
			const rows = (res.dates || [])
				.map(
					(row) => `<tr>
						<td class="hm-col-nowrap">${safe(row.holiday_date)}</td>
						<td>${display_text(row.description)}</td>
						<td class="hm-col-center">${row.weekly_off ? __("Yes") : __("No")}</td>
						<td class="hm-col-center">${row.is_half_day ? __("Yes") : __("No")}</td>
						${
							canWrite
								? `<td class="hm-col-center hm-col-nowrap">
									<span class="hm-actions">
										<button class="btn btn-xs btn-default hm-edit-hol" data-date="${safe(row.holiday_date)}" data-desc="${display_text(row.description)}" data-wo="${row.weekly_off}" data-hd="${row.is_half_day}">${__("Edit")}</button>
										<button class="btn btn-xs btn-default hm-resched-hol" data-date="${safe(row.holiday_date)}" data-desc="${display_text(row.description)}">${__("Reschedule")}</button>
										<button class="btn btn-xs btn-danger hm-cancel-hol" data-date="${safe(row.holiday_date)}" data-desc="${display_text(row.description)}">${__("Cancel Holiday")}</button>
									</span>
								</td>`
								: ""
						}
					</tr>`
				)
				.join("");

			$area.html(`
				<div style="border:1px solid #e2e6ed;border-radius:8px;padding:14px;background:#fff;">
					<h5 style="margin:0 0 10px 0;">${safe(res.holiday_list)} &mdash; ${safe(res.from_date)} to ${safe(res.to_date)} (${res.total_holidays || 0} entries)</h5>
					<div class="hm-table-card" style="max-height:380px;">
						<table class="table table-bordered table-sm hm-table" style="font-size:12.5px;">
							<colgroup>
								<col style="width:15%;">
								<col style="width:${canWrite ? "37%" : "59%"};">
								<col style="width:12%;">
								<col style="width:12%;">
								${canWrite ? `<col style="width:24%;">` : ""}
							</colgroup>
							<thead><tr>
								<th>${__("Date")}</th>
								<th>${__("Description")}</th>
								<th class="hm-col-center">${__("Weekly Off")}</th>
								<th class="hm-col-center">${__("Half Day")}</th>
								${canWrite ? `<th class="hm-col-center">${__("Manage Holiday")}</th>` : ""}
							</tr></thead>
							<tbody>${rows || `<tr><td colspan="${canWrite ? 5 : 4}" class="text-muted hm-col-center">${__("No holiday dates.")}</td></tr>`}</tbody>
						</table>
					</div>
				</div>
			`);

			$area.find(".hm-edit-hol").on("click", function () {
				open_holiday_change_dialog(wrapper, holiday_list, "Edit", {
					holiday_date: $(this).attr("data-date"),
					description: $(this).attr("data-desc"),
					weekly_off: cint($(this).attr("data-wo")),
					is_half_day: cint($(this).attr("data-hd")),
				});
			});
			$area.find(".hm-resched-hol").on("click", function () {
				open_holiday_change_dialog(wrapper, holiday_list, "Reschedule", {
					holiday_date: $(this).attr("data-date"),
					description: $(this).attr("data-desc"),
				});
			});
			$area.find(".hm-cancel-hol").on("click", function () {
				open_holiday_change_dialog(wrapper, holiday_list, "Cancel", {
					holiday_date: $(this).attr("data-date"),
					description: $(this).attr("data-desc"),
				});
			});
		},
	});
}

function render_rules_tab(wrapper) {
	const data = wrapper._hm_state.data || {};
	const rules = data.rules || [];
	const $content = $(wrapper).find(".hm-content");

	const rows = rules
		.map(
			(r) => `<tr>
				<td><a href="/desk/holiday-calendar-rule/${encodeURIComponent(r.name)}"><b>${safe(r.name)}</b></a></td>
				<td>${safe(r.rule_name || "")}</td>
				<td>${safe(r.company)}</td>
				<td>${safe(r.branch || "All Branches")}</td>
				<td>${safe(r.department || "All Departments")}</td>
				<td>${safe(r.holiday_list)}</td>
				<td>${safe(r.effective_from)} &rarr; ${safe(r.effective_to || "Open")}</td>
				<td>P${safe(r.scope_priority)}</td>
				<td>${r.enabled ? '<span class="indicator-pill green">Active</span>' : '<span class="indicator-pill gray">Inactive</span>'}</td>
				<td><button class="btn btn-xs btn-default hm-view-rule-dates" data-rule="${safe(r.name)}">${__("View Dates")}</button></td>
			</tr>`
		)
		.join("");

	$content.html(`
		<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
			<h4 style="margin:0;">${__("Holiday Calendar Rules")} (${rules.length})</h4>
			${data.can_write_rule ? `<button class="btn btn-sm btn-primary hm-new-rule">${__("Create Rule")}</button>` : ""}
		</div>
		<div style="overflow:auto;">
			<table class="table table-bordered table-sm" style="font-size:12.5px;">
				<thead><tr>
					<th>${__("Rule ID")}</th><th>${__("Rule Name")}</th><th>${__("Company")}</th>
					<th>${__("Branch")}</th><th>${__("Department")}</th><th>${__("Holiday List")}</th>
					<th>${__("Effective Period")}</th><th>${__("Priority")}</th><th>${__("Status")}</th><th>${__("Action")}</th>
				</tr></thead>
				<tbody>${rows || `<tr><td colspan="10" class="text-muted text-center">${__("No rules found.")}</td></tr>`}</tbody>
			</table>
		</div>
		<div class="hm-rule-dates-area" style="margin-top:16px;"></div>
	`);

	$content.find(".hm-new-rule").on("click", () => open_create_rule_dialog(wrapper));
	$content.find(".hm-view-rule-dates").on("click", function () {
		load_rule_dates(wrapper, $(this).attr("data-rule"));
	});
}

function load_rule_dates(wrapper, rule_name) {
	const $area = $(wrapper).find(".hm-rule-dates-area");
	$area.html(`<div class="text-muted">${__("Resolving rule dates and employees...")}</div>`);

	frappe.call({
		method: "anusharan_hr_custom.holiday_management_api.get_rule_dates",
		args: { rule_name },
		callback(r) {
			const res = r.message || {};
			const rule = res.rule || {};
			const dateRows = (res.dates || [])
				.map(
					(d) => `<tr>
						<td style="white-space:nowrap;">${safe(d.holiday_date)}</td>
						<td>${display_text(d.description)}</td>
						<td>${d.weekly_off ? __("Yes") : __("No")}</td>
						<td>${d.is_half_day ? __("Yes") : __("No")}</td>
					</tr>`
				)
				.join("");

			const empRows = (res.employees || [])
				.map(
					(e) => `<tr data-assigned="${safe(e.holiday_assigned)}">
						<td>${safe(e.employee)}</td>
						<td>${safe(e.employee_name)}</td>
						<td>${safe(e.company)}</td>
						<td>${safe(e.branch || "—")}</td>
						<td>${safe(e.department || "—")}</td>
						<td><b>${e.holiday_assigned === "YES" ? '<span style="color:#1e7a50;">YES</span>' : '<span style="color:#8b1e3f;">NO</span>'}</b></td>
					</tr>`
				)
				.join("");

			$area.html(`
				<div style="border:1px solid #e2e6ed;border-radius:8px;padding:14px;background:#fff;">
					<h5 style="margin:0 0 8px 0;">
						${safe(rule.name)} &mdash; ${safe(rule.company)} / ${safe(rule.branch)} / ${safe(rule.department)}
						(${safe(rule.effective_from)} to ${safe(rule.effective_to || "Open")}, P${safe(rule.scope_priority)})
					</h5>
					<div class="row">
						<div class="col-md-5">
							<h6>${__("Dates in Rule Effective Period")} (${(res.dates || []).length})</h6>
							<div style="max-height:300px;overflow:auto;">
								<table class="table table-bordered table-sm" style="font-size:12.5px;">
									<thead><tr><th>${__("Date")}</th><th>${__("Description")}</th><th>${__("WO")}</th><th>${__("HD")}</th></tr></thead>
									<tbody>${dateRows || `<tr><td colspan="4" class="text-muted text-center">${__("No holiday dates in effective period.")}</td></tr>`}</tbody>
								</table>
							</div>
						</div>
						<div class="col-md-7">
							<h6>
								${__("Resolver-Based Employee Result")} &mdash;
								${__("Assigned")}: <b>${res.counts.assigned}</b> |
								${__("Not Assigned")}: <b>${res.counts.unassigned}</b> |
								${__("Total")}: <b>${res.counts.total}</b>
							</h6>
							<div style="max-height:300px;overflow:auto;">
								<table class="table table-bordered table-sm" style="font-size:12.5px;">
									<thead><tr><th>${__("ID")}</th><th>${__("Name")}</th><th>${__("Company")}</th><th>${__("Branch")}</th><th>${__("Department")}</th><th>${__("Assigned?")}</th></tr></thead>
									<tbody>${empRows || `<tr><td colspan="6" class="text-muted text-center">${__("No active employees in this company.")}</td></tr>`}</tbody>
								</table>
							</div>
						</div>
					</div>
				</div>
			`);
		},
	});
}

function render_employees_tab(wrapper) {
	const data = wrapper._hm_state.data || {};
	const employees = data.employees || [];
	const counts = data.counts || { assigned: 0, unassigned: 0, total: 0 };
	const $content = $(wrapper).find(".hm-content");

	const rows = employees
		.map((e) => {
			const searchText = [e.employee, e.employee_name, e.company, e.branch, e.department]
				.join(" ")
				.toLowerCase();
			return `<tr class="hm-emp-row" data-assigned="${safe(e.holiday_assigned)}" data-search="${safe(searchText)}">
				<td><a href="/desk/employee/${encodeURIComponent(e.employee)}">${safe(e.employee)}</a></td>
				<td>${safe(e.employee_name)}</td>
				<td>${safe(e.company)}</td>
				<td>${safe(e.branch || "—")}</td>
				<td>${safe(e.department || "—")}</td>
				<td>${e.holiday_assigned === "YES" ? '<span class="indicator-pill green">YES</span>' : '<span class="indicator-pill red">NO</span>'}</td>
				<td>${safe(e.holiday_list || "—")}</td>
				<td>${safe(e.rule || "—")}</td>
			</tr>`;
		})
		.join("");

	$content.html(`
		<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:12px;">
			<div style="display:flex;gap:14px;font-size:14px;">
				<span>${__("Assigned")}: <b class="hm-count-assigned" style="color:#1e7a50;">${counts.assigned}</b></span>
				<span>${__("Not Assigned")}: <b class="hm-count-unassigned" style="color:#8b1e3f;">${counts.unassigned}</b></span>
				<span>${__("Total Employees")}: <b class="hm-count-total">${counts.total}</b></span>
			</div>
			<input type="text" class="form-control form-control-sm hm-emp-search" style="max-width:340px;" placeholder="${__("Search Name, ID, Company, Branch or Department...")}">
		</div>
		<div style="max-height:460px;overflow:auto;">
			<table class="table table-bordered table-sm" style="font-size:12.5px;">
				<thead><tr>
					<th>${__("Employee ID")}</th><th>${__("Employee Name")}</th><th>${__("Company")}</th>
					<th>${__("Branch")}</th><th>${__("Department")}</th><th>${__("Holiday Assigned")}</th>
					<th>${__("Holiday List")}</th><th>${__("Rule")}</th>
				</tr></thead>
				<tbody>${rows || `<tr><td colspan="8" class="text-muted text-center">${__("No active employees found.")}</td></tr>`}</tbody>
			</table>
		</div>
	`);

	$content.find(".hm-emp-search").on("input", function () {
		const q = ($(this).val() || "").trim().toLowerCase();
		let assigned = 0;
		let unassigned = 0;
		let total = 0;

		$content.find(".hm-emp-row").each(function () {
			const hay = ($(this).attr("data-search") || "").toLowerCase();
			const match = !q || hay.includes(q);
			$(this).toggle(match);
			if (match) {
				total += 1;
				if ($(this).attr("data-assigned") === "YES") assigned += 1;
				else unassigned += 1;
			}
		});

		if (!q) {
			$content.find(".hm-count-assigned").text(counts.assigned);
			$content.find(".hm-count-unassigned").text(counts.unassigned);
			$content.find(".hm-count-total").text(counts.total);
		} else {
			$content.find(".hm-count-assigned").text(assigned);
			$content.find(".hm-count-unassigned").text(unassigned);
			$content.find(".hm-count-total").text(total);
		}
	});
}

function render_audit_tab(wrapper) {
	const $content = $(wrapper).find(".hm-content");
	$content.html(`<div class="text-muted">${__("Loading audit history...")}</div>`);

	frappe.call({
		method: "anusharan_hr_custom.holiday_management_api.get_holiday_audit_history",
		args: { limit: 100 },
		callback(r) {
			const logs = r.message || [];
			const rows = logs
				.map(
					(l) => `<tr>
						<td style="white-space:nowrap;">${safe(String(l.timestamp || ""))}</td>
						<td>${safe(l.user)}</td>
						<td><b>${safe(l.action)}</b></td>
						<td>${safe(l.holiday_list || "—")}</td>
						<td>${safe(l.previous_date || "—")} &rarr; ${safe(l.new_date || "—")}</td>
						<td>${display_text(l.previous_description || "—")} &rarr; ${display_text(l.new_description || "—")}</td>
						<td>${safe(l.company_impact || "—")} / ${safe(l.branch_impact || "—")}</td>
						<td>${safe(l.affected_employees_count || 0)}</td>
						<td>${safe(l.notification_status || "Not Required")}</td>
						<td>${safe(l.reason || "")}</td>
					</tr>`
				)
				.join("");

			$content.html(`
				<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
					<h4 style="margin:0;">${__("Holiday Audit History")} (${logs.length})</h4>
					<a class="btn btn-sm btn-default" href="/desk/holiday-audit-log">${__("Open Full Audit Log")}</a>
				</div>
				<div style="max-height:460px;overflow:auto;">
					<table class="table table-bordered table-sm" style="font-size:12px;">
						<thead><tr>
							<th>${__("Changed On")}</th><th>${__("Changed By")}</th><th>${__("Action")}</th>
							<th>${__("Holiday List")}</th><th>${__("Date Change")}</th><th>${__("Description Change")}</th>
							<th>${__("Company / Branch Impact")}</th><th>${__("Affected")}</th>
							<th>${__("Notification Status")}</th><th>${__("Reason")}</th>
						</tr></thead>
						<tbody>${rows || `<tr><td colspan="10" class="text-muted text-center">${__("No audit logs yet.")}</td></tr>`}</tbody>
					</table>
				</div>
			`);
		},
	});
}

function open_create_calendar_dialog(wrapper) {
	const d = new frappe.ui.Dialog({
		title: __("Create Holiday Calendar"),
		fields: [
			{ fieldname: "calendar_name", fieldtype: "Data", label: __("Calendar Name"), reqd: 1 },
			{ fieldname: "from_date", fieldtype: "Date", label: __("From Date"), reqd: 1 },
			{ fieldname: "to_date", fieldtype: "Date", label: __("To Date"), reqd: 1 },
			{
				fieldname: "weekly_off",
				fieldtype: "Select",
				label: __("Weekly Off"),
				options: "\nSunday\nMonday\nTuesday\nWednesday\nThursday\nFriday\nSaturday",
				default: "Sunday",
			},
			{ fieldname: "generate_weekly_offs", fieldtype: "Check", label: __("Generate Weekly Off Dates"), default: 1 },
		],
		primary_action_label: __("Create Calendar"),
		primary_action(vals) {
			frappe.call({
				method: "anusharan_hr_custom.holiday_management_api.create_holiday_calendar",
				args: vals,
				freeze: true,
				callback(r) {
					if (!r.exc) {
						d.hide();
						frappe.show_alert({ message: __("Created Holiday List {0}.", [r.message.name]), indicator: "green" });
						load_dashboard(wrapper);
					}
				},
			});
		},
	});
	d.show();
}

function open_add_holiday_dialog(wrapper, preselected_hl) {
	const lists = ((wrapper._hm_state.data || {}).holiday_lists || []).map((x) => x.name);
	const d = new frappe.ui.Dialog({
		title: __("Add Holiday"),
		fields: [
			{ fieldname: "holiday_list", fieldtype: "Select", label: __("Holiday List"), options: lists.join("\n"), default: preselected_hl || lists[0], reqd: 1 },
			{ fieldname: "from_date", fieldtype: "Date", label: __("From Date"), reqd: 1 },
			{ fieldname: "to_date", fieldtype: "Date", label: __("To Date (Optional Range End)") },
			{ fieldname: "description", fieldtype: "Small Text", label: __("Description"), reqd: 1 },
			{ fieldname: "weekly_off", fieldtype: "Check", label: __("Weekly Off"), default: 0 },
			{ fieldname: "is_half_day", fieldtype: "Check", label: __("Half Day"), default: 0 },
		],
		primary_action_label: __("Add Holiday"),
		primary_action(vals) {
			frappe.call({
				method: "anusharan_hr_custom.holiday_management_api.add_holiday",
				args: vals,
				freeze: true,
				callback(r) {
					if (!r.exc) {
						d.hide();
						wrapper._hm_state.selected_calendar = vals.holiday_list;
						frappe.show_alert({ message: __("Added {0} holiday row(s).", [r.message.count]), indicator: "green" });
						load_dashboard(wrapper);
					}
				},
			});
		},
	});
	d.show();
}

function open_create_rule_dialog(wrapper) {
	const data = wrapper._hm_state.data || {};
	const d = new frappe.ui.Dialog({
		title: __("Create Holiday Calendar Rule"),
		fields: [
			{ fieldname: "rule_name", fieldtype: "Data", label: __("Rule Name") },
			{ fieldname: "company", fieldtype: "Link", label: __("Company"), options: "Company", reqd: 1 },
			{
				fieldname: "branch_applicability",
				fieldtype: "Select",
				label: __("Branch Applicability"),
				options: "All Branches\nSpecific Branch",
				default: "All Branches",
				reqd: 1,
			},
			{
				fieldname: "branch",
				fieldtype: "Link",
				label: __("Branch"),
				options: "Branch",
				depends_on: "eval:doc.branch_applicability == 'Specific Branch'",
			},
			{ fieldname: "department", fieldtype: "Link", label: __("Department (Optional)"), options: "Department" },
			{ fieldname: "holiday_list", fieldtype: "Link", label: __("Holiday Calendar to Assign"), options: "Holiday List", reqd: 1 },
			{ fieldname: "effective_from", fieldtype: "Date", label: __("Effective From"), reqd: 1 },
			{ fieldname: "effective_to", fieldtype: "Date", label: __("Effective To") },
			{ fieldname: "enabled", fieldtype: "Check", label: __("Active"), default: 1 },
			{ fieldname: "notes", fieldtype: "Small Text", label: __("Notes") },
		],
		primary_action_label: __("Create Rule"),
		primary_action(vals) {
			frappe.call({
				method: "anusharan_hr_custom.holiday_management_api.create_holiday_rule",
				args: vals,
				freeze: true,
				callback(r) {
					if (!r.exc) {
						d.hide();
						frappe.show_alert({ message: __("Created rule {0}.", [r.message.name]), indicator: "green" });
						load_dashboard(wrapper);
					}
				},
			});
		},
	});
	d.show();
}

function open_holiday_change_dialog(wrapper, holiday_list, action, row) {
	const fields = [
		{ fieldname: "info", fieldtype: "HTML", options: `<div class="text-muted" style="margin-bottom:8px;"><b>${safe(holiday_list)}</b> &mdash; ${safe(action)} holiday on <b>${safe(row.holiday_date)}</b> (${safe(row.description)})</div>` },
	];
	if (action === "Reschedule") {
		fields.push({ fieldname: "new_date", fieldtype: "Date", label: __("New Holiday Date"), reqd: 1 });
		fields.push({ fieldname: "new_description", fieldtype: "Small Text", label: __("Description"), default: row.description });
	} else if (action === "Edit") {
		fields.push({ fieldname: "new_description", fieldtype: "Small Text", label: __("Updated Description"), default: row.description, reqd: 1 });
		fields.push({ fieldname: "new_weekly_off", fieldtype: "Check", label: __("Weekly Off"), default: row.weekly_off || 0 });
		fields.push({ fieldname: "new_is_half_day", fieldtype: "Check", label: __("Half Day"), default: row.is_half_day || 0 });
	}
	fields.push(
		{ fieldname: "reason", fieldtype: "Small Text", label: __("Reason for Change"), reqd: 1 },
		{ fieldname: "notify_employees", fieldtype: "Check", label: __("Notify affected employees (In-App / Email)"), default: 1 },
		{ fieldname: "impact_html", fieldtype: "HTML" }
	);

	const d = new frappe.ui.Dialog({
		title: __("{0} Holiday", [action]),
		size: "large",
		fields,
		secondary_action_label: __("Preview Impact"),
		secondary_action() {
			const vals = d.get_values(true);
			frappe.call({
				method: "anusharan_hr_custom.holiday_management_api.preview_holiday_change_impact",
				args: {
					holiday_list,
					action,
					holiday_date: row.holiday_date,
					new_date: vals.new_date,
					new_description: vals.new_description,
					new_weekly_off: vals.new_weekly_off,
					new_is_half_day: vals.new_is_half_day,
				},
				callback(r) {
					if (!r.message) return;
					const im = r.message;
					const empRows = (im.affected_employees || [])
						.map(
							(e) => `<tr>
								<td>${safe(e.employee)}</td>
								<td>${safe(e.employee_name)}</td>
								<td>${safe(e.company)}</td>
								<td>${safe(e.branch || "—")}</td>
								<td>${safe(e.rule)}</td>
								<td>${safe(e.notification_channel)}</td>
							</tr>`
						)
						.join("");
					d.fields_dict.impact_html.$wrapper.html(`
						<div class="alert alert-warning" style="margin-top:8px;font-size:12.5px;">
							<b>Affected Employees:</b> ${im.affected_employees_count}
							(${im.without_user_account_count} without ERPNext User account — still listed below)<br>
							<b>Companies:</b> ${safe((im.companies || []).join(", ") || "None")} |
							<b>Branches:</b> ${safe((im.branches || []).join(", ") || "None")}<br>
							<b>Submitted Attendance Overlaps:</b> ${im.overlaps.attendance} |
							<b>Submitted Leave Overlaps:</b> ${im.overlaps.leave_application}
							${action === "Cancel" ? `<br><b>Note:</b> Cancelling turns ${safe(row.holiday_date)} into a normal working day. Historical Attendance/Leave records are preserved and overtime is handled separately.` : ""}
						</div>
						<div style="max-height:220px;overflow:auto;">
							<table class="table table-bordered table-sm" style="font-size:12px;">
								<thead><tr><th>ID</th><th>Name</th><th>Company</th><th>Branch</th><th>Rule</th><th>Notification Channel</th></tr></thead>
								<tbody>${empRows || `<tr><td colspan="6" class="text-muted text-center">No active employees affected.</td></tr>`}</tbody>
							</table>
						</div>
					`);
				},
			});
		},
		primary_action_label: __("Confirm & {0}", [action]),
		primary_action(vals) {
			const methodMap = {
				Edit: "anusharan_hr_custom.holiday_management_api.edit_holiday",
				Reschedule: "anusharan_hr_custom.holiday_management_api.reschedule_holiday",
				Cancel: "anusharan_hr_custom.holiday_management_api.cancel_holiday",
			};
			frappe.call({
				method: methodMap[action],
				args: Object.assign({ holiday_list, holiday_date: row.holiday_date }, vals),
				freeze: true,
				callback(r) {
					if (!r.exc && r.message) {
						d.hide();
						frappe.show_alert({
							message: __("{0} complete. Affected: {1} | Notifications: {2}", [
								action,
								r.message.affected_employees_count,
								r.message.notification_status,
							]),
							indicator: "green",
						});
						load_calendar_dates(wrapper, holiday_list);
					}
				},
			});
		},
	});
	d.show();
}
