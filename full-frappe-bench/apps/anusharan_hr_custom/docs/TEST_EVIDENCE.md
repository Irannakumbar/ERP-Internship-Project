# Test Evidence
## Anusharan Group – Holiday Management System (`anusharan_hr_custom`)

- **Site:** `holiday.localhost`
- **Versions:** Frappe `16.66.0`, ERPNext `16.64.0`, HRMS `16.61.0`, `anusharan_hr_custom` `0.0.1`
- **Execution Date:** 2026-12-23
- **Summary:** **23 / 23 Passed** (`19 / 19` core/bulk/HRMS + `4 / 4` Excel upload / Version History / impact / status filter)

### Commands Executed
```bash
bench --site holiday.localhost run-tests --app anusharan_hr_custom
bench --site holiday.localhost run-tests --module anusharan_hr_custom.anusharan_holiday_customer_app.doctype.holiday_list_version_history.test_holiday_list_version_history
```

### Automated Test Results (`23 / 23 PASS`)

| # | Test Suite / Test Case | PRD AC | Result |
| --- | --- | --- | --- |
| 1 | `test_acceptance_exact_matching_scenarios` | AC01–AC04 | **PASS** |
| 2 | `test_company_branch_and_company_department_and_company_fallback` | AC05 | **PASS** |
| 3 | `test_equal_specificity_conflict_and_priority_tiebreaker` | AC06 | **PASS** |
| 4 | `test_disabled_rule_and_effective_dates_and_missing_rule` | AC07 | **PASS** |
| 5 | `test_duplicate_and_overlapping_rules_blocked` | FR-01 | **PASS** |
| 6 | `test_invalid_dates_and_holiday_list_range_blocked` | FR-01 | **PASS** |
| 7 | `test_rule_field_types_and_audit_log` | FR-01, AC20 | **PASS** |
| 8 | `test_department_transfer_end_to_end_and_submission_does_not_process` | AC08 | **PASS** |
| 9 | `test_clear_branch_clear_department_and_company_transfer` | AC08, AC19 | **PASS** |
| 10 | `test_future_effective_date_not_dispatched` | FR-04 | **PASS** |
| 11 | `test_manual_holiday_list_and_clear_conflicts_rejected` | FR-04 | **PASS** |
| 12 | `test_sequential_planned_state_and_failed_predecessor_blocking` | FR-04, NFR-03 | **PASS** |
| 13 | `test_transient_db_error_reraises_and_business_error_rolls_back` | NFR-02, NFR-03 | **PASS** |
| 14 | `test_bulk_sync_dry_run_confirmation_idempotency_and_csv_error_report` | AC09, FR-11 | **PASS** |
| 15 | `test_bulk_sync_employee_filter_and_selection_reason` | FR-11 | **PASS** |
| 16 | `test_bulk_sync_employment_status_filter` | FR-11 | **PASS** |
| 17 | `test_employee_auto_assignment_on_create_and_missing_rule_non_blocking` | FR-03, AC07, AC20 | **PASS** |
| 18 | `test_reports_history_and_missing_rule_exceptions` | AC07, FR-12 | **PASS** |
| 19 | `test_permissions_unauthorized_user_blocked` | AC12 | **PASS** |
| 20 | `test_hrms_leave_application_and_auto_attendance_shift_precedence` | AC10, AC11 | **PASS** |
| 21 | `test_excel_validation_rejects_bad_rows` | AC14 | **PASS** |
| 22 | `test_excel_upload_version_history_edit_compare_and_immutability` | AC13, AC15–AC20 | **PASS** |
| 23 | `test_excel_upload_unauthorized_user_blocked` | AC12, AC13 | **PASS** |

### Known Notes & Remaining Staging Checks
- Benign `V17FrappeDeprecationWarning` for `frappe.cache()` originates inside Frappe core `redis_wrapper.py`.
- `holiday.localhost` currently has `0` live `Shift Type`, `Leave Application`, and `Attendance` records — live staging walkthrough and screenshots remain pending IT/HR staging sign-off.
- `Workflow: Holiday Calendar Change Approval` remains `is_active = 0` pending approval.
- `allow_tests` must be set to `false` on production.
