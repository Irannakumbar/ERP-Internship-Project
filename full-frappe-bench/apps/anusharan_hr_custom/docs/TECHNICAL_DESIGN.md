# Technical Design Document
## Anusharan Group – Holiday Management System (`anusharan_hr_custom`)

### 1. Architecture Overview

The solution stays entirely inside the custom Frappe app `anusharan_hr_custom` (module: `Anusharan Holiday Customer App`). Zero Frappe, ERPNext, or HRMS core files are modified.

```text
Holiday Calendar Rule (Master)
        │
        ▼
services/holiday_rule_service.py  ◄── Shared Rule Matching, Validation, Preview, History & Bulk Sync APIs
        │
        ├──► Holiday Calendar Change Request (Submittable + Workflow)
        │         └──► tasks.py (Daily Dispatcher + RQ Worker + Sequential Lock + Savepoint Rollback)
        │                   └──► Holiday List Assignment (Standard HRMS DocType) + Employee Org Update
        │
        ├──► Holiday Bulk Sync (Dry-Run Preview + Explicit Confirmation + Progress + Error CSV)
        │         └──► tasks.py (run_bulk_sync_job)
        │                   └──► Holiday List Assignment (Standard HRMS DocType)
        │
        ├──► Reports: Employee Holiday Assignment History & Holiday Rule Exceptions
        │
        └──► services/audit_service.py ──► Holiday Audit Log (Immutable Audit Trail)
```

### 2. DocTypes & Relationships

| DocType | Type | Naming | Key Fields & Relationships |
| --- | --- | --- | --- |
| `Holiday Calendar Rule` | Custom Master | `HCR-.#####` | `rule_name`, `company` (Link Company, reqd), `branch` (Link Branch), `department` (Link Department), `holiday_list` (Link Holiday List, reqd), `priority` (Int), `enabled` (Check), `effective_from` (Date, reqd), `effective_to` (Date), `notes`. `track_changes = 1`. |
| `Holiday Calendar Change Request` | Submittable | `HCCR-.#####` | `employee`, `effective_date`, `previous_*` (read-only), `new_company`, `new_branch`, `clear_branch`, `new_department`, `clear_department`, `matched_rule` (read-only), `proposed_holiday_list` (read-only), `new_holiday_list` (hidden, blocked for manual entry), `processing_status` (`Pending`/`Processed`/`Failed`), `holiday_list_assignment`, `processed_on`, `processing_error`. `track_changes = 1`. |
| `Holiday Bulk Sync` | Custom Master | `HBS-.YYYY.-.#####` | `title`, `effective_date`, `company`, `branch`, `department`, `status`, `confirm_sync`, counts, `error_report_file` (Attach CSV), `items` (Table: `Holiday Bulk Sync Item`). `track_changes = 1`. |
| `Holiday Bulk Sync Item` | Child Table | Auto | `employee`, `employee_name`, `company`, `branch`, `department`, `matching_rule`, `proposed_holiday_list`, `effective_date`, `existing_assignment`, `proposed_action`, `status`, `assignment_created`, `exception_reason`. |
| `Holiday Audit Log` | Immutable Log | `HAL-.YYYY.-.#####` | `timestamp`, `user`, `action`, `result`, `employee`, `reference_doctype`, `reference_name`, `previous_values` (JSON), `new_values` (JSON), `error_reason`. |
| `Holiday List Assignment` | Standard HRMS | `HR-HLA-.YYYY.-` | Single source of truth for employee-level holiday assignments. Historical submitted records are never deleted or overwritten. |

### 3. Rule Matching Engine Precedence

Implemented in `anusharan_hr_custom.services.holiday_rule_service.select_matching_holiday_rule()`:

1. Filter enabled rules where `company == emp.company`, `effective_from <= assignment_date`, and (`effective_to` is blank or `effective_to >= assignment_date`).
2. Match optional `branch` and `department` (`blank` acts as wildcard).
3. Compute `specificity = int(bool(rule.branch)) + int(bool(rule.department))`:
   - **Specificity 2 (Priority 1)**: `Company + Branch + Department`
   - **Specificity 1 (Priority 2)**: `Company + Branch` **OR** `Company + Department`
   - **Specificity 0 (Priority 3)**: `Company only`
4. Sort by `(specificity, priority)` descending.
5. If multiple rules share the top `(specificity, priority)` and point to **different** `holiday_list` values, raise `ValidationError` listing the conflicting rule names.

Rule save validation (`validate_holiday_rule_dates`) enforces:
- Valid non-group Company, valid Branch, valid non-group enabled Department belonging to Company.
- Valid Holiday List with `from_date` and `to_date` covering `[effective_from, effective_to]`.
- No duplicate or overlapping enabled rules for the **exact same scope** `(company, branch or None, department or None)`.
- Different scopes (e.g. `Company-only` vs `Company+Branch`, or `Company+Branch` vs `Company+Department`) are permitted so precedence and conflict detection operate accurately.

### 4. Change Request & Transfer Lifecycle

1. **Creation / Draft Validation**:
   - Manual `new_holiday_list` is strictly rejected.
   - Only `Active` employees allowed; `effective_date` must fall within `[date_of_joining, relieving_date]`.
   - Only one Draft / Pending Approval request per employee at a time.
   - Walks existing approved requests chronologically via `get_planned_employee_state()` to compute planned `previous_*` values.
   - Rejects new requests if any earlier approved request is `Failed`, or if `effective_date <= latest_approved.effective_date`.
   - Enforces mutual exclusion between `clear_branch`/`new_branch` and `clear_department`/`new_department`.
   - **Never silently clears Department when Company changes.**
   - Automatically derives `matched_rule` and `proposed_holiday_list` (safely allowing a missing previous rule so employees without a rule can be transferred into a valid rule scope).
2. **Approval**:
   - Workflow `Holiday Calendar Change Approval` transitions: `Draft` (HR Manager) → `Pending Approval` → `Approved` (`docstatus=1`, System Manager) / `Rejected` (`docstatus=0`).
   - Submission alone **never** triggers processing.
3. **Daily Dispatcher & RQ Worker (`tasks.py`)**:
   - `process_effective_holiday_change_requests()` queries **both** `Pending` and `Failed` approved requests with `effective_date <= today`, ordered by `(effective_date, creation, name)`.
   - Any employee with an earlier `Failed` request is **blocked** from later dispatch.
   - At most **one** earliest `Pending` request per employee is enqueued with `job_id=f"holiday_change_request:{name}"`, `deduplicate=True`, `enqueue_after_commit=True`.
   - `process_single_holiday_change_request()` acquires `FOR UPDATE` locks on both request and employee, re-checks effective date, checks `_has_earlier_blocking_request()`, verifies expected previous org state, respects `clear_branch` and `clear_department`, creates draft `Holiday List Assignment`, updates `Employee`, submits `Holiday List Assignment`, marks request `Processed`, and writes `Holiday Audit Log`.
   - Savepoint rollback + `services/transaction_safety.py` discards callbacks and realtime events on failure.
   - Transient DB errors (`InternalError`, `QueryDeadlockError`, `QueryTimeoutError`, `RetryBackgroundJobError`) roll back and **re-raise** so RQ retries without marking `Failed`.

### 5. HRMS v16 Holiday List Resolution Findings

Verified directly against installed HRMS `16.61.0` source code and automated integration tests:

| Feature | Source Path | Resolution Order | Shift Type Override? |
| --- | --- | --- | --- |
| **Leave Application** | `hrms/hr/doctype/leave_application/leave_application.py` → `get_holidays()` → `hrms/utils/holiday_list.py` → `get_holiday_dates_between_range()` | 1. Employee `Holiday List Assignment` (latest `from_date <= date`) <br> 2. Company `Holiday List Assignment` <br> 3. Earliest assignment fallback | **NO** — Never reads `Shift Type.holiday_list`. |
| **Auto Attendance** | `hrms/hr/doctype/shift_type/shift_type.py` → `get_holiday_list()` (line 403) & `get_dates_for_attendance()` (line 311) | 1. `Shift Type.holiday_list` (if set!) <br> 2. `get_holiday_list_for_employee()` (Employee HLA → Company HLA) | **YES** — If `Shift Type.holiday_list` is populated, it **overrides** employee-level `Holiday List Assignment` in Auto Attendance! |

**Design Recommendation**: Keep `Shift Type.holiday_list` **blank** for shifts shared across units with different holiday calendars so that both Leave Application and Auto Attendance consistently obey employee-level `Holiday List Assignment` records.

### 6. Security & RBAC

| Role | Rule | Change Request | Bulk Sync | Audit Log & Reports |
| --- | --- | --- | --- | --- |
| `System Manager` | Full | Full (incl. Cancel, Approve/Reject workflow) | Full | Read / Export / Print |
| `HR Manager` | Full | Create / Read / Write / Submit | Create / Read / Write / Preview / Confirm | Read / Export / Print |
| `HR User` | Read-only | Read-only | No access | Read / Export / Print |
| Other / `Employee` | Blocked | Blocked | Blocked | Blocked (`PermissionError` on all APIs) |
