# Deployment Guide
## Anusharan Group – Holiday Management System (`anusharan_hr_custom`)

### 1. Pre-Deployment Backup (Mandatory)
```bash
cd ~/holiday-bench/frappe-bench
bench --site <target-site> backup --with-files
ls -lht sites/<target-site>/private/backups/ | head -n 10
```
Record current app versions before upgrading:
```bash
bench --site <target-site> version
```

### 2. Installation / Update
```bash
cd ~/holiday-bench/frappe-bench/apps/anusharan_hr_custom
git pull origin version-16

cd ~/holiday-bench/frappe-bench
# If fresh install:
# bench --site <target-site> install-app anusharan_hr_custom
bench --site <target-site> migrate
bench --site <target-site> clear-cache
bench restart
```

### 3. Post-Migration Verification
1. Verify existing `Holiday Calendar Rule` records have valid `Date` values in `effective_from` and `effective_to`.
2. Verify `Holiday Calendar Change Request` has `clear_branch`, `clear_department`, `matched_rule`, and `proposed_holiday_list`.
3. Verify DocTypes `Holiday Audit Log`, `Holiday Bulk Sync`, and `Holiday Bulk Sync Item` exist.
4. Verify Reports `Employee Holiday Assignment History` and `Holiday Rule Exceptions` load.
5. Verify Workspace `Holiday Management` is visible to `HR Manager`, `HR User`, and `System Manager`.
6. Verify `Shift Type.holiday_list` is intentionally **blank** on shifts that must follow employee-level Holiday List Assignments.
7. Verify `Scheduled Job Type` for `anusharan_hr_custom.tasks.process_effective_holiday_change_requests` is enabled (`stopped = 0`).

### 4. Staging Approval Before Production
- Activate the Workflow `Holiday Calendar Change Approval` (`is_active = 1`) **only** after HR and IT sign off on staging test results.
- Keep `allow_tests = false` in production!
- Never run unapproved bulk synchronization during installation or migration.

### 5. Rollback Procedure
```bash
cd ~/holiday-bench/frappe-bench
bench --site <target-site> restore sites/<target-site>/private/backups/<timestamp>-database.sql.gz \
  --with-public-files sites/<target-site>/private/backups/<timestamp>-files.tar \
  --with-private-files sites/<target-site>/private/backups/<timestamp>-private-files.tar
cd apps/anusharan_hr_custom && git checkout <previous-commit>
cd ~/holiday-bench/frappe-bench && bench --site <target-site> clear-cache && bench restart
```

### 6. Production Checklist
- [ ] Full DB + files backup verified off-host
- [ ] Staging acceptance tests passed & signed off by IT and HR
- [ ] `allow_tests` disabled (`false`) on production site
- [ ] Workflow `Holiday Calendar Change Approval` reviewed and approver roles verified
- [ ] `Shift Type.holiday_list` audited across all active shifts
- [ ] Initial Bulk Sync dry-run preview reviewed by HR prior to explicit confirmation
