
import frappe
from frappe.utils import getdate

from anusharan_hr_custom.services.holiday_rule_service import (
    create_holiday_list_assignment,
)

from anusharan_hr_custom.services.transaction_safety import (
    capture_transaction_state,
    restore_transaction_state,
)


def process_single_holiday_change_request(request_name, savepoint):
    """
    Process one approved Holiday Calendar Change Request safely.

    Lock and load the request and employee using current reads.
    Isolate transaction callbacks so failed operations do not leave
    behind realtime notifications or callbacks.
    """

    frappe.db.savepoint(savepoint)
    transaction_snapshot = None

    try:
        # Capture transaction callback state.
        transaction_snapshot = capture_transaction_state()

        # Lock and load the latest Change Request.
        request = frappe.get_doc(
            "Holiday Calendar Change Request",
            request_name,
            for_update=True,
        )

        if request.docstatus != 1:
            frappe.throw("Request is not submitted.")

        if request.workflow_state != "Approved":
            frappe.throw("Request is not approved.")

        if request.processing_status != "Pending":
            return

        # Lock and load the latest Employee.
        employee = frappe.get_doc(
            "Employee",
            request.employee,
            for_update=True,
        )

        if employee.status != "Active":
            frappe.throw(
                f"Employee {employee.name} is not Active."
            )

        # Prevent processing stale organisational change requests.
        previous_values = {
            "company": request.previous_company or None,
            "branch": request.previous_branch or None,
            "department": request.previous_department or None,
        }

        current_values = {
            "company": employee.company or None,
            "branch": employee.branch or None,
            "department": employee.department or None,
        }

        if previous_values != current_values:
            frappe.throw(
                "Employee organisational details have changed since "
                "this request was created. Please review the request "
                "before processing."
            )

        effective_date = getdate(request.effective_date)

        # Build proposed employee values.
        proposed_values = {
            "company": request.new_company or employee.company,
            "branch": request.new_branch or employee.branch,
            "department": (
                request.new_department or employee.department
            ),
        }

        # Clear old department if it does not belong to new company.
        if (
            proposed_values["company"] != employee.company
            and not request.new_department
            and employee.department
        ):
            old_department_company = frappe.db.get_value(
                "Department",
                employee.department,
                "company",
            )

            if old_department_company != proposed_values["company"]:
                proposed_values["department"] = None

        # Validate proposed department.
        if proposed_values["department"]:
            department_company = frappe.db.get_value(
                "Department",
                proposed_values["department"],
                "company",
            )

            if department_company != proposed_values["company"]:
                frappe.throw(
                    "The proposed Department does not belong "
                    "to the proposed Company."
                )

        # Create draft assignment using the matching rule.
        result = create_holiday_list_assignment(
            employee=employee.name,
            assignment_date=effective_date,
            proposed_values=proposed_values,
        )

        # Update Employee after successful assignment creation.
        employee.company = proposed_values["company"]
        employee.branch = proposed_values["branch"]
        employee.department = proposed_values["department"]
        employee.save(ignore_permissions=True)

        # Submit Holiday List Assignment.
        assignment = frappe.get_doc(
            "Holiday List Assignment",
            result["assignment"],
            for_update=True,
        )

        assignment.submit()

        # Mark request as processed.
        frappe.db.set_value(
            "Holiday Calendar Change Request",
            request.name,
            {
                "processing_status": "Processed",
                "processing_error": None,
                "processed_on": frappe.utils.now_datetime(),
                "holiday_list_assignment": assignment.name,
            },
            update_modified=True,
        )

        frappe.logger().info(
            f"Holiday Change Request {request.name} processed. "
            f"Employee: {employee.name}, "
            f"Holiday List: {result['holiday_list']}, "
            f"Assignment: {assignment.name}"
        )

    except (
        frappe.db.InternalError,
        frappe.QueryDeadlockError,
        frappe.QueryTimeoutError,
        frappe.RetryBackgroundJobError,
    ):
        frappe.db.rollback(save_point=savepoint)

        if transaction_snapshot is not None:
            restore_transaction_state(transaction_snapshot)

        raise

    except Exception:
        frappe.db.rollback(save_point=savepoint)

        if transaction_snapshot is not None:
            restore_transaction_state(transaction_snapshot)

        error_message = frappe.get_traceback()

        frappe.db.set_value(
            "Holiday Calendar Change Request",
            request_name,
            {
                "processing_status": "Failed",
                "processing_error": error_message[-4000:],
                "processed_on": frappe.utils.now_datetime(),
            },
            update_modified=True,
        )

        frappe.log_error(
            title=f"Holiday Change Request Failed: {request_name}",
            message=error_message,
        )



def process_holiday_change_request_job(request_name):
    """
    Execute one Holiday Calendar Change Request in its own RQ job.
    Transient database errors are allowed to reach Frappe's retry handler.
    """

    process_single_holiday_change_request(
        request_name=request_name,
        savepoint="holiday_change_request",
    )



def process_effective_holiday_change_requests():
    """
    Dispatch the earliest eligible approved request per employee.
    Later requests for the same employee are handled in a future run.
    """

    today = getdate()

    requests = frappe.get_all(
        "Holiday Calendar Change Request",
        filters={
            "docstatus": 1,
            "workflow_state": "Approved",
            "processing_status": "Pending",
            "effective_date": ["<=", today],
        },
        fields=[
            "name",
            "employee",
            "effective_date",
        ],
        order_by="effective_date asc, creation asc",
    )

    queued_employees = set()
    queued_count = 0

    for request in requests:
        employee = request.employee

        if employee in queued_employees:
            continue

        frappe.enqueue(
            "anusharan_hr_custom.tasks.process_holiday_change_request_job",
            queue="default",
            enqueue_after_commit=True,
            job_id=f"holiday_change_request:{request.name}",
            deduplicate=True,
            request_name=request.name,
        )

        queued_employees.add(employee)
        queued_count += 1

    frappe.logger().info(
        f"Holiday Change Request dispatcher registered "
        f"{queued_count} background jobs."
    )

    return queued_count
