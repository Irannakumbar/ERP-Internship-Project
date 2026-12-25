// Copyright (c) 2026, Anusharan Group and contributors
// For license information, please see license.txt
//
// Adds the "Import Files" button on the standard ERPNext Holiday List form
// to guide HR through: Download Template -> Upload .xlsx -> Validate & Preview -> Confirm Import.
// Does NOT modify ERPNext core files and preserves manual Add Row functionality.

(function () {
	const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
	const ALLOWED_EXT = ".xlsx";

	const HI_ICONS = {
		upload: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;flex-shrink:0;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
		download: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;flex-shrink:0;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
		check: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;flex-shrink:0;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
		alert: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
		file: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;flex-shrink:0;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`,
	};

	const HI_CSS = `
		.hi-dialog .modal-dialog { max-width: 860px; }
		.hi-dialog .modal-header { padding: 18px 22px; border-bottom: 1px solid #dfe3e8; }
		.hi-dialog .modal-title { font-size: 19px; font-weight: 700; color: #1c222b; }
		.hi-dialog .modal-body { padding: 20px 22px; font-size: 14px; color: #1c222b; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif; }
		.hi-steps { display: flex; gap: 8px; margin-bottom: 18px; flex-wrap: wrap; }
		.hi-step { display: inline-flex; align-items: center; gap: 7px; padding: 7px 12px; border-radius: 999px; font-size: 13px; font-weight: 600; background: #f1f3f5; color: #5b6472; border: 1px solid #dfe3e8; }
		.hi-step.is-active { background: #f6eff4; color: #6b2d5c; border-color: #dec6d8; }
		.hi-step.is-done { background: #edf6f1; color: #206346; border-color: #bedccb; }
		.hi-card { border: 1px solid #dfe3e8; border-radius: 10px; background: #ffffff; padding: 16px 18px; margin-bottom: 14px; }
		.hi-card-title { font-size: 15.5px; font-weight: 700; color: #1c222b; margin: 0 0 6px 0; display: flex; align-items: center; gap: 8px; }
		.hi-card-sub { font-size: 13.5px; color: #5b6472; margin: 0 0 12px 0; line-height: 1.45; }
		.hi-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 40px; padding: 0 16px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; border: 1px solid #c9cfd8; background: #fff; color: #1c222b; transition: all 0.15s ease; }
		.hi-btn:hover:not(:disabled) { background: #f6f7f9; border-color: #68707d; }
		.hi-btn:disabled { opacity: 0.5; cursor: not-allowed; }
		.hi-btn--primary { background: #6b2d5c; border-color: #6b2d5c; color: #fff; }
		.hi-btn--primary:hover:not(:disabled) { background: #532147; border-color: #532147; color: #fff; }
		.hi-btn--danger { background: #fbf1f2; border-color: #e7c2c7; color: #8f2634; }
		.hi-btn--danger:hover:not(:disabled) { background: #8f2634; border-color: #8f2634; color: #fff; }
		.hi-dropzone { border: 2px dashed #c9cfd8; border-radius: 10px; padding: 20px; text-align: center; background: #f9fafb; cursor: pointer; transition: border-color 0.15s ease, background 0.15s ease; }
		.hi-dropzone:hover, .hi-dropzone.is-drag { border-color: #6b2d5c; background: #f6eff4; }
		.hi-file-info { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 14px; border: 1px solid #bedccb; background: #edf6f1; border-radius: 8px; margin-top: 10px; flex-wrap: wrap; }
		.hi-file-meta { display: flex; align-items: center; gap: 8px; font-size: 13.5px; color: #206346; font-weight: 600; }
		.hi-banner { padding: 12px 14px; border-radius: 8px; font-size: 13.5px; line-height: 1.45; margin-bottom: 12px; display: flex; gap: 9px; align-items: flex-start; }
		.hi-banner--warn { background: #fcf4e6; border: 1px solid #ead0a1; color: #87550e; }
		.hi-banner--error { background: #fbf1f2; border: 1px solid #e7c2c7; color: #8f2634; }
		.hi-banner--ok { background: #edf6f1; border: 1px solid #bedccb; color: #206346; }
		.hi-mode-box { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
		.hi-mode-opt { border: 1.5px solid #dfe3e8; border-radius: 8px; padding: 10px 12px; cursor: pointer; background: #fff; }
		.hi-mode-opt.is-selected { border-color: #6b2d5c; background: #f6eff4; }
		.hi-mode-opt label { display: flex; gap: 8px; align-items: flex-start; margin: 0; cursor: pointer; font-size: 13.5px; }
		.hi-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 12px; }
		.hi-stat { border: 1px solid #dfe3e8; border-radius: 8px; padding: 10px 12px; background: #f9fafb; text-align: center; }
		.hi-stat-label { font-size: 12.5px; color: #5b6472; }
		.hi-stat-val { font-size: 22px; font-weight: 700; color: #1c222b; line-height: 1.2; margin-top: 2px; }
		.hi-stat--ok .hi-stat-val { color: #206346; }
		.hi-stat--err .hi-stat-val { color: #8f2634; }
		.hi-stat--warn .hi-stat-val { color: #87550e; }
		.hi-table-wrap { max-height: 300px; overflow: auto; border: 1px solid #dfe3e8; border-radius: 8px; }
		.hi-table { width: 100%; border-collapse: collapse; font-size: 13.5px; table-layout: fixed; }
		.hi-table thead th { position: sticky; top: 0; background: #f3f4f6; color: #1c222b; font-weight: 600; padding: 10px 10px; border-bottom: 1.5px solid #c9cfd8; text-align: left; }
		.hi-table tbody td { padding: 9px 10px; border-bottom: 1px solid #eaedf2; vertical-align: middle; word-wrap: break-word; overflow-wrap: anywhere; }
		.hi-table tbody tr.is-bad { background: #fbf1f2; }
		.hi-table tbody tr.is-dup { background: #fcf4e6; }
		.hi-badge { display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; }
		.hi-badge--ok { background: #edf6f1; color: #206346; border: 1px solid #bedccb; }
		.hi-badge--err { background: #fbf1f2; color: #8f2634; border: 1px solid #e7c2c7; }
		.hi-badge--dup { background: #fcf4e6; color: #87550e; border: 1px solid #ead0a1; }
		.hi-footer { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding-top: 14px; border-top: 1px solid #dfe3e8; margin-top: 14px; flex-wrap: wrap; }
		@media (max-width: 640px) {
			.hi-mode-box { grid-template-columns: 1fr; }
			.hi-stats { grid-template-columns: repeat(2, 1fr); }
		}
	`;

	const esc = (v) => frappe.utils.escape_html(String(v == null ? "" : v));

	function format_size(bytes) {
		if (!bytes) return "0 KB";
		if (bytes < 1024) return `${bytes} B`;
		if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
		return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
	}

	function trigger_base64_download(filename, b64, content_type) {
		const binary = atob(b64);
		const len = binary.length;
		const bytes = new Uint8Array(len);
		for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
		const blob = new Blob([bytes], { type: content_type || "application/octet-stream" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = filename;
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	function recalc_total_holidays(frm) {
		let total = 0;
		for (const row of frm.doc.holidays || []) {
			total += cint(row.is_half_day) ? 0.5 : 1;
		}
		frm.doc.total_holidays = total;
		frm.refresh_field("total_holidays");
	}

	function can_import(frm) {
		const roles = frappe.user_roles || [];
		const allowed = roles.includes("HR User") || roles.includes("HR Manager") || roles.includes("System Manager");
		if (!allowed) return false;
		return frm.is_new() ? frm.perm[0]?.create : frm.perm[0]?.write;
	}

	function open_holiday_import_dialog(frm) {
		const state = {
			file: null,
			import_mode: "append",
			validation: null,
			step: "upload", // upload | preview | confirm
			busy: false,
			replace_confirmed: false,
		};
		const is_saved = !frm.is_new();
		const existing_count = (frm.doc.holidays || []).length;

		const d = new frappe.ui.Dialog({
			title: __("Import Holidays from Excel"),
			size: "large",
			fields: [{ fieldname: "hi_body", fieldtype: "HTML" }],
		});
		d.$wrapper.addClass("hi-dialog");
		const $root = d.fields_dict.hi_body.$wrapper;

		function render() {
			const warn_parts = [];
			if (!frm.doc.from_date || !frm.doc.to_date) {
				warn_parts.push(
					__("Please enter <b>From Date</b> and <b>To Date</b> on the Holiday List form so dates can be checked against your calendar period.")
				);
			}
			if (frm.get_field("custom_company") && !frm.doc.custom_company) {
				warn_parts.push(
					__("Tip: Select a <b>Company</b> on the Holiday List form before importing to keep your calendars organized.")
				);
			}

			const stepUploadCls = state.step === "upload" ? "is-active" : "is-done";
			const stepPrevCls = state.step === "preview" ? "is-active" : state.step === "confirm" ? "is-done" : "";
			const stepConfCls = state.step === "confirm" ? "is-active" : "";

			let html = `<style>${HI_CSS}</style>
				<div class="hi-steps" role="list">
					<span class="hi-step ${stepUploadCls}">1. ${__("Download & Upload")}</span>
					<span class="hi-step ${stepPrevCls}">2. ${__("Validate & Preview")}</span>
					<span class="hi-step ${stepConfCls}">3. ${__("Confirm Import")}</span>
				</div>`;

			if (warn_parts.length && state.step === "upload") {
				html += `<div class="hi-banner hi-banner--warn">${HI_ICONS.alert}<div>${warn_parts.join("<br>")}</div></div>`;
			}

			if (state.step === "upload") {
				html += `
					<div class="hi-card">
						<h4 class="hi-card-title">${HI_ICONS.download}<span>${__("Download Holiday Excel Template")}</span></h4>
						<p class="hi-card-sub">${__("Download the official Excel template, enter your holiday details, and upload the completed file here.")}</p>
						<button type="button" class="hi-btn hi-dl-template">${HI_ICONS.download}<span>${__("Download Excel Template")}</span></button>
					</div>

					<div class="hi-card">
						<h4 class="hi-card-title">${HI_ICONS.upload}<span>${__("Upload Completed Excel File (.xlsx)")}</span></h4>
						<p class="hi-card-sub">${__("Only standard Excel (.xlsx) files up to 5 MB are accepted. Macros (.xlsm), .xls, and .csv files are rejected.")}</p>
						<input type="file" class="hi-file-input" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" style="display:none;" />
						<div class="hi-dropzone" tabindex="0" role="button" aria-label="${__("Select Excel file")}">
							<div style="color:#6b2d5c;margin-bottom:6px;">${HI_ICONS.upload}</div>
							<div style="font-weight:600;color:#1c222b;">${__("Click to choose an .xlsx file or drag & drop it here")}</div>
							<div style="font-size:12.5px;color:#68707d;margin-top:4px;">${__("Worksheet 'Holidays' with columns: Holiday Date, Holiday Description, Is Half Day")}</div>
						</div>
						${
							state.file
								? `<div class="hi-file-info">
									<div class="hi-file-meta">${HI_ICONS.file}<span>${esc(state.file.name)} (${esc(format_size(state.file.size))}) &mdash; ${__("Ready to validate")}</span></div>
									<button type="button" class="hi-btn hi-btn--danger hi-remove-file" style="height:34px;padding:0 12px;font-size:13px;">${__("Remove / Replace")}</button>
								</div>`
								: ""
						}
						${
							is_saved && existing_count > 0
								? `<div style="margin-top:14px;">
									<div style="font-weight:600;font-size:13.5px;margin-bottom:4px;">${__("How should imported dates be added to this existing Holiday List ({0} current rows)?", [existing_count])}</div>
									<div class="hi-mode-box">
										<div class="hi-mode-opt ${state.import_mode === "append" ? "is-selected" : ""}" data-mode="append">
											<label><input type="radio" name="hi_mode" value="append" ${state.import_mode === "append" ? "checked" : ""} /> <span><b>${__("Append New Dates")}</b><br><small style="color:#5b6472;">${__("Keeps existing holidays and blocks duplicate dates.")}</small></span></label>
										</div>
										<div class="hi-mode-opt ${state.import_mode === "replace" ? "is-selected" : ""}" data-mode="replace">
											<label><input type="radio" name="hi_mode" value="replace" ${state.import_mode === "replace" ? "checked" : ""} /> <span><b>${__("Replace All Holidays")}</b><br><small style="color:#8f2634;">${__("Clears current rows in the form and loads the Excel rows.")}</small></span></label>
										</div>
									</div>
								</div>`
								: ""
						}
					</div>

					<div class="hi-footer">
						<button type="button" class="hi-btn hi-cancel">${__("Cancel")}</button>
						<button type="button" class="hi-btn hi-btn--primary hi-validate" ${!state.file || state.busy ? "disabled" : ""}>
							${HI_ICONS.check}<span>${state.busy ? __("Validating...") : __("Validate Excel File")}</span>
						</button>
					</div>`;
			} else if (state.step === "preview" && state.validation) {
				const v = state.validation;
				const s = v.summary || { total: 0, valid: 0, invalid: 0, duplicates: 0, example_rows_skipped: 0 };
				const rowsHtml = (v.rows || [])
					.map((r) => {
						const trCls = r.status === "Invalid" ? "is-bad" : r.status === "Duplicate" ? "is-dup" : "";
						const badge =
							r.status === "Valid"
								? `<span class="hi-badge hi-badge--ok">${__("Valid")}</span>`
								: r.status === "Duplicate"
								? `<span class="hi-badge hi-badge--dup">${__("Duplicate")}</span>`
								: `<span class="hi-badge hi-badge--err">${__("Invalid")}</span>`;
						return `<tr class="${trCls}">
							<td style="text-align:center;white-space:nowrap;">${esc(r.excel_row)}</td>
							<td style="white-space:nowrap;">${esc(r.holiday_date || "—")}</td>
							<td>${esc(r.description || "—")}${r.error_text ? `<div style="font-size:12px;color:#8f2634;margin-top:3px;">${esc(r.error_text)}</div>` : ""}</td>
							<td style="text-align:center;white-space:nowrap;">${esc(r.is_half_day_label || "No")}</td>
							<td style="text-align:center;">${badge}</td>
						</tr>`;
					})
					.join("");

				html += `
					<div class="hi-banner ${v.ok ? "hi-banner--ok" : "hi-banner--error"}">
						${v.ok ? HI_ICONS.check : HI_ICONS.alert}
						<div><b>${esc(v.filename)}</b> &mdash; ${esc(v.message)}</div>
					</div>

					<div class="hi-stats">
						<div class="hi-stat"><div class="hi-stat-label">${__("Total Records")}</div><div class="hi-stat-val">${esc(s.total)}</div></div>
						<div class="hi-stat hi-stat--ok"><div class="hi-stat-label">${__("Valid Records")}</div><div class="hi-stat-val">${esc(s.valid)}</div></div>
						<div class="hi-stat hi-stat--err"><div class="hi-stat-label">${__("Invalid Records")}</div><div class="hi-stat-val">${esc(s.invalid)}</div></div>
						<div class="hi-stat hi-stat--warn"><div class="hi-stat-label">${__("Duplicate Records")}</div><div class="hi-stat-val">${esc(s.duplicates)}</div></div>
					</div>

					<div class="hi-table-wrap">
						<table class="hi-table">
							<colgroup>
								<col style="width:11%;">
								<col style="width:17%;">
								<col style="width:45%;">
								<col style="width:12%;">
								<col style="width:15%;">
							</colgroup>
							<thead><tr>
								<th style="text-align:center;">${__("Row")}</th>
								<th>${__("Holiday Date")}</th>
								<th>${__("Description")}</th>
								<th style="text-align:center;">${__("Half Day")}</th>
								<th style="text-align:center;">${__("Status")}</th>
							</tr></thead>
							<tbody>${rowsHtml || `<tr><td colspan="5" style="text-align:center;color:#68707d;padding:20px;">${__("No holiday rows found.")}</td></tr>`}</tbody>
						</table>
					</div>

					<div class="hi-footer">
						<div style="display:flex;gap:8px;flex-wrap:wrap;">
							<button type="button" class="hi-btn hi-back-upload">${__("Back")}</button>
							${
								(v.error_rows || []).length > 0
									? `<button type="button" class="hi-btn hi-btn--danger hi-dl-errors">${HI_ICONS.download}<span>${__("Download Error Report")}</span></button>`
									: ""
							}
						</div>
						<div style="display:flex;gap:8px;flex-wrap:wrap;">
							<button type="button" class="hi-btn hi-cancel">${__("Cancel")}</button>
							<button type="button" class="hi-btn hi-btn--primary hi-to-confirm" ${!v.ok ? "disabled" : ""}>${__("Continue to Import")}</button>
						</div>
					</div>`;
			} else if (state.step === "confirm" && state.validation) {
				const v = state.validation;
				const modeLabel = state.import_mode === "replace" ? __("Replace All Holidays") : __("Append New Dates");
				const needsReplaceAck = is_saved && existing_count > 0 && state.import_mode === "replace";

				html += `
					<div class="hi-card">
						<h4 class="hi-card-title" style="color:#206346;">${HI_ICONS.check}<span>${__("Ready to Import")}</span></h4>
						<p class="hi-card-sub">
							${__("You are about to load <b>{0}</b> validated holiday row(s) into this Holiday List form.", [v.valid_rows.length])}
							${__("Your existing parent fields (Name, Company, From Date, To Date, Color) will be preserved.")}
						</p>
						<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px 16px;font-size:13.5px;background:#f9fafb;border:1px solid #dfe3e8;border-radius:8px;padding:12px 14px;">
							<div><b>${__("Holiday List:")}</b> ${esc(frm.doc.holiday_list_name || __("New Holiday List"))}</div>
							<div><b>${__("Company:")}</b> ${esc(frm.doc.custom_company || "—")}</div>
							<div><b>${__("Period:")}</b> ${esc(frm.doc.from_date || "—")} ${__("to")} ${esc(frm.doc.to_date || "—")}</div>
							<div><b>${__("Import Mode:")}</b> ${esc(modeLabel)}</div>
							<div><b>${__("Holidays to Load:")}</b> ${esc(v.valid_rows.length)}</div>
							<div><b>${__("Save Behavior:")}</b> ${__("Review & click Save manually")}</div>
						</div>
						${
							needsReplaceAck
								? `<div class="hi-banner hi-banner--warn" style="margin-top:12px;margin-bottom:0;">
									${HI_ICONS.alert}
									<div>
										<label style="display:flex;gap:8px;align-items:flex-start;margin:0;cursor:pointer;">
											<input type="checkbox" class="hi-replace-ack" ${state.replace_confirmed ? "checked" : ""} />
											<span>${__("I understand that <b>{0} existing holiday row(s)</b> will be replaced in the form. I will review and click Save to apply the change.", [existing_count])}</span>
										</label>
									</div>
								</div>`
								: ""
						}
					</div>

					<div class="hi-footer">
						<button type="button" class="hi-btn hi-back-preview">${__("Back")}</button>
						<div style="display:flex;gap:8px;flex-wrap:wrap;">
							<button type="button" class="hi-btn hi-cancel">${__("Cancel")}</button>
							<button type="button" class="hi-btn hi-btn--primary hi-confirm-import" ${needsReplaceAck && !state.replace_confirmed ? "disabled" : ""}>
								${HI_ICONS.check}<span>${__("Confirm Import")}</span>
							</button>
						</div>
					</div>`;
			}

			$root.html(html);
			bind_events();
		}

		function set_selected_file(file) {
			if (!file) return;
			const name = String(file.name || "");
			if (!name.toLowerCase().endsWith(ALLOWED_EXT)) {
				frappe.msgprint({
					title: __("Unsupported File"),
					indicator: "red",
					message: __("Please upload a valid .xlsx Excel file. (.xls, .xlsm, and .csv files are not supported.)"),
				});
				return;
			}
			if (file.size > MAX_FILE_SIZE_BYTES) {
				frappe.msgprint({
					title: __("File Too Large"),
					indicator: "red",
					message: __("Maximum allowed Excel file size is 5 MB."),
				});
				return;
			}
			state.file = file;
			state.validation = null;
			render();
		}

		function bind_events() {
			$root.find(".hi-cancel").on("click", () => d.hide());
			$root.find(".hi-back-upload").on("click", () => {
				state.step = "upload";
				render();
			});
			$root.find(".hi-back-preview").on("click", () => {
				state.step = "preview";
				render();
			});

			$root.find(".hi-dl-template").on("click", function () {
				const $btn = $(this).prop("disabled", true);
				frappe.call({
					method: "anusharan_hr_custom.holiday_management_api.download_holiday_import_template",
					callback(r) {
						if (!r.exc && r.message && r.message.content_base64) {
							trigger_base64_download(
								r.message.filename,
								r.message.content_base64,
								r.message.content_type
							);
						}
					},
					always() {
						$btn.prop("disabled", false);
					},
				});
			});

			const $input = $root.find(".hi-file-input");
			const $drop = $root.find(".hi-dropzone");
			$drop.on("click", () => $input.trigger("click"));
			$drop.on("keydown", (e) => {
				if (e.key === "Enter" || e.key === " ") {
					e.preventDefault();
					$input.trigger("click");
				}
			});
			$input.on("change", function () {
				if (this.files && this.files[0]) set_selected_file(this.files[0]);
			});
			$drop.on("dragover dragenter", (e) => {
				e.preventDefault();
				e.stopPropagation();
				$drop.addClass("is-drag");
			});
			$drop.on("dragleave drop", (e) => {
				e.preventDefault();
				e.stopPropagation();
				$drop.removeClass("is-drag");
			});
			$drop.on("drop", (e) => {
				const files = e.originalEvent && e.originalEvent.dataTransfer ? e.originalEvent.dataTransfer.files : null;
				if (files && files[0]) set_selected_file(files[0]);
			});

			$root.find(".hi-remove-file").on("click", () => {
				state.file = null;
				state.validation = null;
				render();
			});

			$root.find(".hi-mode-opt").on("click", function () {
				state.import_mode = $(this).attr("data-mode") || "append";
				render();
			});

			$root.find(".hi-validate").on("click", function () {
				if (!state.file || state.busy) return;
				state.busy = true;
				render();

				const existingDates = (frm.doc.holidays || [])
					.map((r) => r.holiday_date)
					.filter(Boolean);

				const fd = new FormData();
				fd.append("file", state.file, state.file.name);
				fd.append("from_date", frm.doc.from_date || "");
				fd.append("to_date", frm.doc.to_date || "");
				fd.append("company", frm.doc.custom_company || "");
				fd.append("import_mode", state.import_mode);
				fd.append("existing_dates", JSON.stringify(existingDates));
				fd.append("holiday_list", is_saved ? frm.doc.name : "");

				fetch("/api/method/anusharan_hr_custom.holiday_management_api.validate_holiday_import_file", {
					method: "POST",
					headers: { "X-Frappe-CSRF-Token": frappe.csrf_token },
					body: fd,
					credentials: "same-origin",
				})
					.then(async (resp) => {
						const payload = await resp.json().catch(() => ({}));
						if (!resp.ok) {
							let errMsg = __("Unable to validate the uploaded Excel file.");
							if (payload._server_messages) {
								try {
									const arr = JSON.parse(payload._server_messages);
									if (arr && arr[0]) {
										const parsed = JSON.parse(arr[0]);
										if (parsed.message) errMsg = parsed.message;
									}
								} catch (e) {}
							}
							throw new Error(errMsg);
						}
						return payload.message;
					})
					.then((res) => {
						state.busy = false;
						state.validation = res;
						state.step = "preview";
						render();
					})
					.catch((err) => {
						state.busy = false;
						render();
						frappe.msgprint({
							title: __("Validation Failed"),
							indicator: "red",
							message: esc(err && err.message ? err.message : __("Please upload a valid Excel (.xlsx) file.")),
						});
					});
			});

			$root.find(".hi-dl-errors").on("click", function () {
				const errRows = (state.validation && state.validation.error_rows) || [];
				if (!errRows.length) return;
				const $btn = $(this).prop("disabled", true);
				frappe.call({
					method: "anusharan_hr_custom.holiday_management_api.download_holiday_import_error_report",
					args: { error_rows: JSON.stringify(errRows) },
					callback(r) {
						if (!r.exc && r.message && r.message.content_base64) {
							trigger_base64_download(
								r.message.filename,
								r.message.content_base64,
								r.message.content_type
							);
						}
					},
					always() {
						$btn.prop("disabled", false);
					},
				});
			});

			$root.find(".hi-to-confirm").on("click", () => {
				if (state.validation && state.validation.ok) {
					state.replace_confirmed = false;
					state.step = "confirm";
					render();
				}
			});

			$root.find(".hi-replace-ack").on("change", function () {
				state.replace_confirmed = $(this).is(":checked");
				$root.find(".hi-confirm-import").prop("disabled", !state.replace_confirmed);
			});

			$root.find(".hi-confirm-import").on("click", function () {
				const validRows = (state.validation && state.validation.valid_rows) || [];
				if (!validRows.length) return;

				$(this).prop("disabled", true);

				if (is_saved && state.import_mode === "replace") {
					frm.clear_table("holidays");
				}

				for (const item of validRows) {
					const row = frm.add_child("holidays");
					row.holiday_date = item.holiday_date;
					row.description = item.description;
					row.is_half_day = cint(item.is_half_day);
					row.weekly_off = 0;
				}

				// Keep dates neatly ordered and recalculate Total Holidays using ERPNext logic
				if (frm.doc.holidays && frm.doc.holidays.length) {
					frm.doc.holidays.sort((a, b) =>
						String(a.holiday_date || "").localeCompare(String(b.holiday_date || ""))
					);
					frm.doc.holidays.forEach((r, idx) => {
						r.idx = idx + 1;
					});
				}
				frm.refresh_field("holidays");
				recalc_total_holidays(frm);
				frm.dirty();

				if (is_saved) {
					frappe.call({
						method: "anusharan_hr_custom.holiday_management_api.log_holiday_import_action",
						args: {
							holiday_list: frm.doc.name,
							import_mode: state.import_mode,
							imported_count: validRows.length,
							company: frm.doc.custom_company || "",
						},
					});
				}

				d.hide();
				frappe.show_alert({
					message: __("Loaded {0} holiday row(s) into the form. Please review and click Save.", [
						validRows.length,
					]),
					indicator: "green",
				});
			});
		}

		render();
		d.show();
	}

	frappe.ui.form.on("Holiday List", {
		refresh(frm) {
			if (!can_import(frm)) return;
			frm.add_custom_button(__("Import Files"), () => open_holiday_import_dialog(frm));
		},
	});
})();
