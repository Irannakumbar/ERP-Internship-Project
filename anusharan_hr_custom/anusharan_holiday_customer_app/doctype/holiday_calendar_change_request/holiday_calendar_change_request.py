# Copyright (c) 2026, Anusharan Group and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import cint, getdate

from anusharan_hr_custom.services.holiday_rule_service import (
    preview_holiday_assignment,
)


class HolidayCalendarChangeRequest(Document):

    def validate(self):

        if not self.employee:
            frappe.throw("Employee is mandatory.")

        if not self.effective_date:
            frappe.throw("Effective Date is mandatory.")

        if self.new_holiday_list:
            frappe.throw(
                "Do not select a Holiday List manually. "
                "The system will assign it automatically "
                "using the matching Holiday Calendar Rule."
            )

        employee = frappe.get_doc("Employee", self.employee)

        if employee.status != "Active":
            frappe.throw("Only active employees are allowed.")

        effective_date = getdate(self.effective_date)

        if employee.date_of_joining:
            if effective_date < getdate(employee.date_of_joining):
                frappe.throw(
                    "Effective Date cannot be before joining date."
                )

        if employee.relieving_date:
            if effective_date > getdate(employee.relieving_date):
                frappe.throw(
                    "Effective Date cannot be after relieving date."
                )

        # Prevent multiple Draft or Pending Approval requests.
        pending_requests = frappe.get_all(
            "Holiday Calendar Change Request",
            filters={
                "employee": self.employee,
                "docstatus": 0,
                "workflow_state": ["in", ["Draft", "Pending Approval"]],
                "name": ["!=", self.name or ""],
            },
            fields=["name", "workflow_state"],
            limit=1,
        )

        if pending_requests:
            frappe.throw(
                "Another Holiday Calendar Change Request "
                f"({pending_requests[0].name}) is already "
                f"{pending_requests[0].workflow_state}. "
                "Complete or reject it before creating another request."
            )

        # Load all approved requests in chronological order.
        approved_requests = frappe.get_all(
            "Holiday Calendar Change Request",
            filters={
                "employee": self.employee,
                "docstatus": 1,
                "workflow_state": "Approved",
            },
            fields=[
                "name",
                "effective_date",
                "creation",
                "processing_status",
                "previous_company",
                "new_company",
                "previous_branch",
                "new_branch",
                "clear_branch",
                "previous_department",
                "new_department",
                "clear_department",
            ],
            order_by="effective_date asc, creation asc, name asc",
        )

        # A failed approved request must be resolved first.
        failed_requests = [
            request
            for request in approved_requests
            if request.processing_status == "Failed"
        ]

        if failed_requests:
            frappe.throw(
                "An earlier approved request has failed processing: "
                f"{failed_requests[0].name}. "
                "Resolve that request before creating another request."
            )

        # Determine the latest planned organizational state.
        if approved_requests:

            latest_request = approved_requests[-1]

            latest_effective_date = getdate(
                latest_request.effective_date
            )

            if effective_date <= latest_effective_date:
                frappe.throw(
                    "The new Effective Date must be later than "
                    "the latest approved request's Effective Date "
                    f"({latest_effective_date})."
                )

            previous_values = {
                "company": (
                    latest_request.new_company
                    or latest_request.previous_company
                ),
                "branch": (
                    None
                    if cint(latest_request.clear_branch)
                    else (
                        latest_request.new_branch
                        or latest_request.previous_branch
                    )
                ),
                "department": (
                    None
                    if cint(latest_request.clear_department)
                    else (
                        latest_request.new_department
                        or latest_request.previous_department
                    )
                ),
            }

        else:

            previous_values = {
                "company": employee.company,
                "branch": employee.branch,
                "department": employee.department,
            }

        # Store the planned previous organizational values
        # only when this is a new request.
        if self.is_new():

            self.previous_company = previous_values["company"]
            self.previous_branch = previous_values["branch"]
            self.previous_department = previous_values["department"]

        if not previous_values["company"]:
            frappe.throw("Company is mandatory.")

        # Explicit clearing and new values cannot be combined.
        if cint(self.clear_branch) and self.new_branch:
            frappe.throw(
                "Select either a new Branch or Clear Branch, not both."
            )

        if cint(self.clear_department) and self.new_department:
            frappe.throw(
                "Select either a new Department or Clear Department, "
                "not both."
            )

        # Calculate the proposed organizational values.
        proposed_values = {
            "company": self.new_company or previous_values["company"],
            "branch": (
                None
                if cint(self.clear_branch)
                else (
                    self.new_branch
                    or previous_values["branch"]
                )
            ),
            "department": (
                None
                if cint(self.clear_department)
                else (
                    self.new_department
                    or previous_values["department"]
                )
            ),
        }

        # Validate Company.
        company = frappe.db.get_value(
            "Company",
            proposed_values["company"],
            ["name", "is_group"],
            as_dict=True,
        )

        if not company:
            frappe.throw("Selected Company does not exist.")

        if company.is_group:
            frappe.throw(
                "A group Company cannot be assigned to an employee."
            )

        # Validate Branch.
        if proposed_values["branch"]:
            if not frappe.db.exists(
                "Branch",
                proposed_values["branch"],
            ):
                frappe.throw("Selected Branch does not exist.")

        # Validate Department.
        if proposed_values["department"]:

            department = frappe.db.get_value(
                "Department",
                proposed_values["department"],
                ["company", "disabled", "is_group"],
                as_dict=True,
            )

            if not department:
                frappe.throw("Selected Department does not exist.")

            if department.company != proposed_values["company"]:
                frappe.throw(
                    "The planned Department does not belong to "
                    "the proposed Company. Select a valid Department "
                    "or explicitly clear the Department."
                )

            if department.disabled:
                frappe.throw(
                    "A disabled Department cannot be assigned."
                )

            if department.is_group:
                frappe.throw(
                    "A group Department cannot be assigned "
                    "to an employee."
                )

        # Ensure at least one organizational value changes.
        actual_changes = [
            field
            for field in ("company", "branch", "department")
            if proposed_values[field] != previous_values[field]
        ]

        if not actual_changes:
            frappe.throw(
                "Provide at least one organizational change "
                "to Company, Branch, or Department."
            )

        # Preview the previous Holiday List using the planned
        # previous organizational values.
        previous_preview = preview_holiday_assignment(
            employee=self.employee,
            assignment_date=effective_date,
            proposed_values=previous_values,
        )

        # Preview the target Holiday List using the proposed values.
        proposed_preview = preview_holiday_assignment(
            employee=self.employee,
            assignment_date=effective_date,
            proposed_values=proposed_values,
        )

        # Save the previous Holiday List for audit purposes.
        if self.is_new():
            self.previous_holiday_list = (
                previous_preview["holiday_list"]
            )