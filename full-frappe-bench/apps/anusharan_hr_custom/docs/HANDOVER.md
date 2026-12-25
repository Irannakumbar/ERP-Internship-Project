# Project Handover Guide
## Anusharan Group – Holiday Management System (`anusharan_hr_custom`)

### 1. Clean Repository Structure (80 files — zero clutter)
- `anusharan_hr_custom/hooks.py` — `doctype_js`, `doc_events` (`Employee.after_insert`, `Employee.on_update`, `Holiday List.on_update`), `scheduler_events`, `fixtures`
- `anusharan_hr_custom/events.py` — safe auto-assignment on Employee creation & transfer audit on update
- `anusharan_hr_custom/tasks.py` — daily Change Request dispatcher, RQ worker, Bulk Sync job & CSV error report
- `anusharan_hr_custom/services/`
  - `holiday_rule_service.py` — rule matching engine, validation, preview, Bulk Sync & history APIs
  - `holiday_list_version_service.py` — Excel parsing/validation, Version History snapshots, diff/compare & employee impact preview
  - `audit_service.py` — structured `Holiday Audit Log` writer
  - `transaction_safety.py` — savepoint rollback callback/realtime isolation
- `anusharan_hr_custom/dock/anusharan_hr_custom/` — Frappe 16 companion `Dock` (`mount_on: "hrms"`)
- `anusharan_hr_custom/fixtures/` — `custom_html_block.json`, `workflow.json` (`is_active: 0`), `workflow_state.json`, `workflow_action_master.json`
- `anusharan_hr_custom/public/` — `holiday_dashboard.{html,css,js}` + `holiday_list_ext.js`
- `anusharan_hr_custom/anusharan_holiday_customer_app/`
  - DocTypes: `holiday_calendar_rule`, `holiday_calendar_change_request`, `holiday_bulk_sync`, `holiday_bulk_sync_item`, `holiday_audit_log`, `holiday_list_version_history`
  - Reports: `employee_holiday_assignment_history`, `holiday_rule_exceptions`
  - Sidebar & Workspace: `holiday_management`
- `docs/` — `TECHNICAL_DESIGN.md`, `HR_USER_GUIDE.md`, `TEST_EVIDENCE.md`, `DEPLOYMENT_GUIDE.md`, `HANDOVER.md`, `REQUIREMENT_TRACKER.md`

### 2. Where HR Finds Everything
Open **Frappe HR** → left dock rail → **Holiday Management** icon (calendar-check):
- `Home` (Dashboard)
- `Holiday Lists` *(with **Upload Annual Excel**, **Check Affected Employees**, and **Version History & Compare** buttons)*
- `Holiday Calendar Rules`
- `Holiday Assignments` *(standard HRMS `Holiday List Assignment`)*
- `Holiday Change Requests`
- `Bulk Holiday Sync` *(filters: `Company`, `Branch`, `Department`, `Employee`, `Employment Status`)*
- `Reports & Audit`: `Assignment History`, `Holiday Rule Exceptions`, `Version History`, `Holiday Audit Log`

### 3. Backups Created
- `sites/holiday.localhost/private/backups/20261223_125402-holiday_localhost-*`
- `~/anusharan_hr_custom_pre_r17_20261223.tar.gz`

### 4. Known Notes & Gated Release Items
1. **Shift Type precedence (HRMS v16):** Keep `Shift Type.holiday_list` **blank** when employee-level `Holiday List Assignment` calendars are required.
2. **Site `Custom DocPerm` on `Holiday List`:** `HR Manager` has full R/W/C/D; `HR User` currently has `Select` only; `System Manager` has `Read/Select` only.
3. **Workflow activation:** `Holiday Calendar Change Approval` stays `is_active = 0` pending IT/HR staging sign-off.
4. **Production checklist:** Set `allow_tests = false`, add live UI screenshots to `docs/`, verify live `Shift Type` / `Leave Application` / `Auto Attendance` records on staging, run HR pilot, and commit the clean repo to Git.
