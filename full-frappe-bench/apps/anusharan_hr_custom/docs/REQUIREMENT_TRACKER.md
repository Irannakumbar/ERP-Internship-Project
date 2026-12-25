# Requirement Tracker (SRS R01–R23)
## Anusharan Group – Holiday Management System (`anusharan_hr_custom`)

**Status Legend**: `COMPLETED AND VERIFIED` | `PARTIALLY IMPLEMENTED` | `NOT IMPLEMENTED` | `BLOCKED`

| ID | Requirement | Status | Test Evidence / Notes |
| --- | --- | --- | --- |
| R01 | Holiday Calendar Rule master | COMPLETED AND VERIFIED | All fields (label `Enabled` for `Active`), overlap/duplicate & date validation (`test_holiday_calendar_rule.py`) |
| R02 | Rule matching priority & conflict blocking | COMPLETED AND VERIFIED | `C+B+D` → `C+B`/`C+D` → `C`; equal-specificity conflicts blocked |
| R03 | Employee Holiday Assignment | COMPLETED AND VERIFIED | Uses standard HRMS `Holiday List Assignment`; `Employee.after_insert` auto-assigns safely |
| R04 | Duplicate prevention | COMPLETED AND VERIFIED | Idempotent repeat sync & same-date conflict blocking |
| R05 | Employee transfer management | COMPLETED AND VERIFIED | `Holiday Calendar Change Request` + `Employee.on_update` audit; preserves history |
| R06 | Effective-date handling | COMPLETED AND VERIFIED | Joining/relieving checks, Holiday List range check, future-date deferral & sequencing |
| R07 | HR interface (inside Frappe HR) | COMPLETED AND VERIFIED | Companion `Dock` (`mount_on: "hrms"`), `Sidebar` (incl. `Holiday Assignments`, `Version History`), `Holiday Management Dashboard` & exported fixtures |
| R08 | Preview / dry-run | COMPLETED AND VERIFIED | Read-only preview with `current_holiday_list` and `selection_reason` |
| R09 | Bulk synchronization | COMPLETED AND VERIFIED | Filters: `employee`, `company`, `branch`, `department`, `employment_status`; confirm guard, background job, progress & CSV error report |
| R10 | Exception reporting | COMPLETED AND VERIFIED | `Holiday Rule Exceptions` report (Missing, Conflicting, Invalid HL/Emp, Assignment Conflict) |
| R11 | Audit logging | COMPLETED AND VERIFIED | `Holiday Audit Log` includes `effective_date`, `previous_holiday_list`, `new_holiday_list`, `assignment_status`, `reason` |
| R12 | HRMS integration | COMPLETED AND VERIFIED | Verified against HRMS `16.61.0` source; zero core edits |
| R13 | Shift Type validation | COMPLETED (AUTOMATED) / LIVE PENDING | Override behavior verified in automated suite; live site currently has `0` `Shift Type` records |
| R14 | Leave Application testing | COMPLETED (AUTOMATED) / LIVE PENDING | Verified in `test_hrms_leave_application_and_auto_attendance_shift_precedence`; live UI verification pending |
| R15 | Auto Attendance testing | COMPLETED (AUTOMATED) / LIVE PENDING | Verified with blank & populated `Shift Type.holiday_list`; live UI verification pending |
| R16 | Permissions | COMPLETED AND VERIFIED | Server-side `_require_roles()` + `PermissionError` tests; respects site `Custom DocPerm` on `Holiday List` |
| R17 | Annual Excel upload | COMPLETED AND VERIFIED | `openpyxl`/`xlrd` parser + dry-run validation (duplicate, invalid, missing description, outside year) + confirm import |
| R18 | Annual Holiday List editing | COMPLETED AND VERIFIED | Governed via `Holiday List` `on_update` hook & `doctype_js` extension; preserves baseline v1 |
| R19 | Version history | COMPLETED AND VERIFIED | Immutable `Holiday List Version History` DocType (`HLVH-.YYYY.-.#####`) storing complete row snapshots |
| R20 | Version comparison | COMPLETED AND VERIFIED | `compare_holiday_list_versions()` + dialog showing Added, Removed, Modified (date & description), Unchanged, user, timestamp & reason |
| R21 | Employee-impact preview | COMPLETED AND VERIFIED | `get_holiday_list_employee_impact()` detects active employees & submitted Attendance/Leave overlaps; blocks unconfirmed upload on assigned lists |
| R22 | Historical data protection | COMPLETED AND VERIFIED | Immutable Version History (`PermissionError` + `on_trash` block); submitted HLAs, Attendance & Leave untouched |
| R23 | Documentation & handover | PARTIALLY IMPLEMENTED | 6 `.md` docs updated; UI screenshots & final Git commit + staging sign-off (`Workflow.is_active=0`, `allow_tests=false` on prod) remain |

### Summary
- **Automated Integration Suite:** **23 / 23 PASSED** (`19` core/bulk/HRMS + `4` Excel upload / Version History / impact / status filter)
- **Holiday Assignment Details Report Verification (2026-12-23):** **10 / 10 PASSED** (company-scoped branch filter, all 8 filter/priority/date-range cases, weekly-off preservation, and duplicate prevention).
- **Live Gated Items:** Workflow activation (`is_active: 0`), live `Shift Type` / `Leave` / `Auto Attendance` staging check, screenshots in `docs/`, Git commit, and setting `allow_tests = false` on production.

### Bug Fix Update – Holiday Assignment Details Report (2026-12-23)
- **Completed:**
  - Confirmed report already uses the authoritative `holiday_rule_resolver.get_holiday_list_ranges_for_employees()` (priority `4 > 3 > 2 > 1`) and does not rely on standard `Holiday List Assignment`.
  - Added `get_branches_for_company` whitelisted search query in `holiday_assignment_details.py` so `Branch` dropdown only lists branches belonging to the selected `Company`.
  - Added dependent `get_query` filters (`Company` → `Branch`, `Department`, `Employee`) and `on_change` filter clearing on `Company` change in `holiday_assignment_details.js`.
  - Added explicit `(employee, holiday_list, holiday_date)` deduplication guard in `holiday_assignment_details.py`.
  - Verified 10/10 cases against live `holiday.localhost` data (rolled back after testing; no existing records modified or deleted).
- **Partially Implemented:**
  - `validate_holiday_calendar_rule` checks that `Department` belongs to `Company`, but does not yet warn/block when `Branch` has no employees in the selected `Company` (allowed `HCR-00001`/`HCR-00002` mismatch).
- **Pending (User Data Action):**
  - Existing rules `HCR-00001` (`Anusharan Enterprises` + `NALLP SIRSI`) and `HCR-00002` (`Anusharan Enterprises` + `NALLP SR`) still point to mismatched Company–Branch pairs (all 5 `Anusharan Enterprises` employees are in branch `AE`).
  - Holiday Lists `iranna` and `irannna kj` currently have `0` holiday entries.
