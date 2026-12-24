# Anusharan Group – Holiday Management System (`anusharan_hr_custom`)

Custom Frappe HR / ERPNext v16 application for Anusharan Group that automatically determines and assigns employee-level Holiday Lists using standard **Holiday List Assignment** records driven by configurable **Holiday Calendar Rules**.

## Features

- **Holiday Calendar Rule Master**: Scope-based rules by `Company`, optional `Branch`, and optional `Department` with effective dates, priority tie-breaking, enabled flag, duplicate/overlap protection, and audit logging.
- **Deterministic Matching Engine**: Precedence `Company + Branch + Department` > `Company + Branch` / `Company + Department` > `Company only`, with equal-specificity conflict detection (never picks arbitrarily).
- **Standard Holiday List Assignment Integration**: Uses HRMS's native `Holiday List Assignment` DocType with zero core framework modifications.
- **Holiday Calendar Change Requests**: Approval-gated transfer requests with automatic Holiday List derivation, explicit `Clear Branch` / `Clear Department` support, chronological sequential processing, planned-state calculation, failed-predecessor blocking, safe savepoint rollback, and retry action.
- **Background Processing**: Daily dispatcher and RQ worker (`anusharan_hr_custom.tasks`) with deduplicated job IDs, `enqueue_after_commit`, callback isolation (`transaction_safety.py`), and transient DB error re-raising for safe retries.
- **Bulk Sync with Dry-Run Preview**: `Holiday Bulk Sync` DocType with read-only dry-run preview, explicit confirmation checkbox, background processing with progress bar, idempotent repeat execution, and downloadable CSV error report.
- **Reports & HR Workspace**: Dedicated `Holiday Management` Workspace with shortcuts to Holiday Lists, Rules, Assignments, Change Requests, Bulk Sync, Audit Log, and two Script Reports:
  - `Employee Holiday Assignment History`
  - `Holiday Rule Exceptions`
- **Audit Logging & RBAC**: Immutable `Holiday Audit Log` DocType + `track_changes` version tracking + strict server-side role enforcement (`HR Manager`, `System Manager`, read-only `HR User`).

## Environment & Versions

- Frappe Framework: `16.66.0`
- ERPNext: `16.64.0`
- HRMS: `16.61.0`
- Custom App: `anusharan_hr_custom` `0.0.1` (Module: `Anusharan Holiday Customer App`)
- Development Site: `holiday.localhost`

## Installation

```bash
cd ~/holiday-bench/frappe-bench
bench --site holiday.localhost backup --with-files
bench --site holiday.localhost install-app anusharan_hr_custom   # if not yet installed
bench --site holiday.localhost migrate
bench --site holiday.localhost clear-cache
```

## Key Commands

```bash
# Run automated tests (development/staging only — keep allow_tests false in production)
bench --site holiday.localhost set-config allow_tests true
bench --site holiday.localhost run-tests --app anusharan_hr_custom

# Start bench in development
bench start

# Manually trigger daily change-request dispatcher (staging/dev check only)
bench --site holiday.localhost execute anusharan_hr_custom.tasks.process_effective_holiday_change_requests
```

## Documentation

- [Technical Design Document](docs/TECHNICAL_DESIGN.md)
- [HR User Guide](docs/HR_USER_GUIDE.md)
- [Test Evidence](docs/TEST_EVIDENCE.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [Handover Guide](docs/HANDOVER.md)
- [Requirement Tracker](docs/REQUIREMENT_TRACKER.md)

## License

MIT
