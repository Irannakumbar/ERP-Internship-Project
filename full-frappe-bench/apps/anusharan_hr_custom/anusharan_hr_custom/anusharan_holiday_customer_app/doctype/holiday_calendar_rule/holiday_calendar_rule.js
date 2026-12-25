// Copyright (c) 2026, Anusharan Group and contributors
// For license information, please see license.txt

function render_matching_employees_preview(frm) {
	const $container = (() => {
		let $el = frm.$wrapper.find(".ahm-rule-employees-preview");
		if (!$el.length) {
			$el = $('<div class="ahm-rule-employees-preview" style="margin: 12px 0 18px;"></div>');
			frm.$wrapper.find(".form-layout").first().append($el);
		}
		return $el;
	})();

	if (!frm.doc.company) {
		$container.html(
			`<div style="padding:12px 16px;border:1px dashed #cbd3df;border-radius:8px;color:#5b677b;font-size:13.5px;">
				${__("Select a <b>Company</b> (and optional Branch / Department) to preview matching employees.")}
			</div>`
		);
		return;
	}

	frappe.call({
		method: "anusharan_hr_custom.holiday_management_api.get_matching_employees_for_scope",
		args: {
			company: frm.doc.company,
			branch: frm.doc.branch || "",
			department: frm.doc.department || "",
			limit: 50,
		},
		callback(r) {
			const data = r && r.message ? r.message : { total: 0, employees: [], truncated: false };
			const scopeParts = [frm.doc.company];
			if (frm.doc.branch) scopeParts.push(frm.doc.branch);
			if (frm.doc.department) scopeParts.push(frm.doc.department);
			const scopeLabel = frappe.utils.escape_html(scopeParts.join(" / "));

			if (!data.total) {
				$container.html(
					`<div style="padding:14px 16px;border:1px solid #e2e6ed;border-radius:10px;background:#f8fafc;">
						<div style="font-weight:600;color:#1b2a4a;margin-bottom:4px;">${__("Matching Active Employees")}: 0</div>
						<div style="font-size:13px;color:#5b677b;">${__("No active employees currently match")} <b>${scopeLabel}</b>.</div>
					</div>`
				);
				return;
			}

			const rowsHtml = data.employees
				.map(
					(emp) => `
					<tr>
						<td style="padding:7px 10px;white-space:nowrap;">
							<a href="/desk/employee/${encodeURIComponent(emp.name)}">${frappe.utils.escape_html(emp.name)}</a>
						</td>
						<td style="padding:7px 10px;">${frappe.utils.escape_html(emp.employee_name || "")}</td>
						<td style="padding:7px 10px;">${frappe.utils.escape_html(emp.company || "")}</td>
						<td style="padding:7px 10px;">${frappe.utils.escape_html(emp.branch || "—")}</td>
						<td style="padding:7px 10px;">${frappe.utils.escape_html(emp.department || "—")}</td>
					</tr>`
				)
				.join("");

			const moreNote = data.truncated
				? `<div style="font-size:12.5px;color:#5b677b;margin-top:8px;">${__(
						"Showing first {0} of {1} matching active employees.",
						[data.employees.length, data.total]
				  )}</div>`
				: "";

			$container.html(
				`<div style="padding:14px 16px;border:1px solid #e2e6ed;border-radius:10px;background:#ffffff;box-shadow:0 1px 4px rgba(27,42,74,0.05);">
					<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
						<div style="font-weight:700;font-size:14.5px;color:#1b2a4a;">
							${__("Employees in Selected Scope")} &mdash; <span style="color:#8b1e3f;">${scopeLabel}</span>
						</div>
						<span style="display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;background:#f9eef2;color:#8b1e3f;font-size:12.5px;font-weight:700;">
							${data.total} ${data.total === 1 ? __("Employee") : __("Employees")}
						</span>
					</div>
					<div style="max-height:280px;overflow:auto;border:1px solid #eef1f6;border-radius:8px;">
						<table style="width:100%;border-collapse:collapse;font-size:13px;">
							<thead>
								<tr style="background:#f6f8fb;text-align:left;color:#1b2a4a;">
									<th style="padding:8px 10px;border-bottom:1px solid #e2e6ed;">${__("Employee ID")}</th>
									<th style="padding:8px 10px;border-bottom:1px solid #e2e6ed;">${__("Name")}</th>
									<th style="padding:8px 10px;border-bottom:1px solid #e2e6ed;">${__("Company")}</th>
									<th style="padding:8px 10px;border-bottom:1px solid #e2e6ed;">${__("Branch")}</th>
									<th style="padding:8px 10px;border-bottom:1px solid #e2e6ed;">${__("Department")}</th>
								</tr>
							</thead>
							<tbody>${rowsHtml}</tbody>
						</table>
					</div>
					${moreNote}
				</div>`
			);
		},
	});
}

frappe.ui.form.on("Holiday Calendar Rule", {
	setup(frm) {
		frm.set_query("branch", () => {
			return {
				query: "anusharan_hr_custom.anusharan_holiday_customer_app.report.holiday_assignment_details.holiday_assignment_details.get_branches_for_company",
				filters: {
					company: frm.doc.company || "",
				},
			};
		});

		frm.set_query("department", () => {
			const filters = {
				is_group: 0,
				disabled: 0,
			};
			if (frm.doc.company) {
				filters.company = frm.doc.company;
			}
			return { filters };
		});
	},

	refresh(frm) {
		frm.dashboard.set_headline_alert(
			__(
				"Matching precedence: <b>Company + Branch + Department</b> &gt; <b>Company + Branch</b> / <b>Company + Department</b> &gt; <b>Company only</b>. Priority breaks ties within the same specificity."
			),
			"blue"
		);
		render_matching_employees_preview(frm);
	},

	company(frm) {
		frm.set_value("branch", "");
		if (frm.doc.department && frm.doc.company) {
			frappe.call({
				method: "anusharan_hr_custom.holiday_management_api.is_department_in_company",
				args: {
					department: frm.doc.department,
					company: frm.doc.company,
				},
				callback(r) {
					if (r.message === false) {
						frm.set_value("department", "");
					}
					render_matching_employees_preview(frm);
				},
			});
		} else {
			render_matching_employees_preview(frm);
		}
	},

	branch(frm) {
		render_matching_employees_preview(frm);
	},

	department(frm) {
		render_matching_employees_preview(frm);
	},
});
