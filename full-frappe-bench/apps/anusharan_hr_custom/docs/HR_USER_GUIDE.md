# HR User Guide
## Anusharan Group – Holiday Management System

Open the **Holiday Management** workspace from the Frappe Desk sidebar.

### 1. Creating Holiday Lists
1. Click **Holiday Lists** → **Add Holiday List**.
2. Enter the name (e.g., `Renault Hubli Sales 2027`), **From Date**, and **To Date**.
3. Use **Add Weekly Holidays** / **Add Local Holidays** or add holiday rows manually.
4. Click **Save**.

### 2. Creating Holiday Calendar Rules
1. Click **Holiday Calendar Rules** → **Add Holiday Calendar Rule**.
2. Select **Company** (mandatory), optional **Branch**, and optional **Department**.
   - Leave Branch/Department blank to make a broader fallback rule.
3. Select the **Holiday List** and set **Effective From** (and optional **Effective To**).
   - Both dates must fall within the Holiday List's date range.
4. Set **Priority** (default `0`) only when breaking ties between equal-specificity rules.
5. Keep **Enabled** checked and click **Save**.
6. To retire a rule without losing history, uncheck **Enabled** and save.

> **Precedence**: `Company + Branch + Department` beats `Company + Branch` or `Company + Department`, which beat `Company only`.

### 3. Reviewing Assignments & History
- Click **Employee Holiday Assignments** to view standard HRMS `Holiday List Assignment` records.
- Click **Assignment History** (report) to inspect an employee's **Previous**, **Current**, **Future**, and **Draft** assignments, effective start/end dates, and linked Change Requests.

### 4. Submitting Employee Transfers (Change Requests)
1. Click **Holiday Change Requests** → **Add Holiday Calendar Change Request**.
2. Select **Employee** and **Effective Date**.
   - The system auto-fills **Previous / Planned Organisational State** (accounting for any earlier approved future request).
3. Enter the proposed **New Company**, **New Branch**, or **New Department**.
   - To explicitly remove a branch or department, check **Clear Branch** or **Clear Department** (never select both a new value and its clear checkbox).
   - When changing Company, explicitly pick a valid Department in the new Company or check **Clear Department**.
4. Review the auto-populated **Matched Rule** and **Derived Holiday List** (HR cannot select the Holiday List manually).
5. Enter a **Reason**, click **Save**, and submit for approval using the workflow action.
6. After approval, the daily background job automatically processes the request on or after its **Effective Date**.
7. If a request ever shows **Failed**, open it, review **Processing Error**, fix the underlying issue, and click **Retry Processing** (`HR Manager` / `System Manager`).

### 5. Previewing & Running Bulk Synchronization
1. Click **Bulk Sync** → **Add Holiday Bulk Sync**.
2. Enter a **Title**, **Effective Date**, and optional **Company / Branch / Department** filters.
3. Click **Save**, then click **Preview / Dry Run**.
   - No records are created or modified during preview.
4. Review every row's status (`Ready`, `Already Assigned`, `Skipped`, `Missing Rule`, `Conflicting Rule`, `Invalid Holiday List`, `Invalid Employee`, `Assignment Conflict`).
5. Once satisfied, check **I Confirm Bulk Synchronization** and click **Run Confirmed Bulk Sync** → confirm the prompt.
6. After completion, inspect counts (`Synced`, `Skipped`, `Failed`) and click **Download Error CSV** if any exceptions/failures occurred.

### 6. Reviewing Exceptions & Audit Logs
- Click **Employees Missing a Rule** or **Exception Review** to open `Holiday Rule Exceptions` with the reason and recommended HR action for every employee needing attention.
- Click **Holiday Audit Log** to inspect rule changes, assignment creations, transfers, workflow transitions, bulk sync runs, and errors.
