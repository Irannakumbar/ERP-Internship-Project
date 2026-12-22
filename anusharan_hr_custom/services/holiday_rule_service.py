
import frappe


def select_matching_holiday_rule(employee_data, rules):
    """
    Select the most suitable holiday rule using employee details.
    """

    matching_rules = []

    for rule in rules:

        if rule.company != employee_data.company:
            continue

        if rule.branch and rule.branch != employee_data.branch:
            continue

        if rule.department and rule.department != employee_data.department:
            continue

        specificity = sum([
            bool(rule.branch),
            bool(rule.department),
        ])

        matching_rules.append({
            "name": rule.name,
            "holiday_list": rule.holiday_list,
            "priority": rule.priority or 0,
            "specificity": specificity,
        })

    if not matching_rules:
        return None

    matching_rules.sort(
        key=lambda r: (r["specificity"], r["priority"]),
        reverse=True,
    )

    best = matching_rules[0]

    equally_ranked = [
        rule for rule in matching_rules
        if rule["specificity"] == best["specificity"]
        and rule["priority"] == best["priority"]
    ]

    holiday_lists = {
        rule["holiday_list"] for rule in equally_ranked
    }

    if len(holiday_lists) > 1:
        frappe.throw("Conflicting Holiday Calendar Rules.")

    return best


def get_matching_holiday_rule(
    employee,
    assignment_date,
    company=None,
    branch=None,
    department=None,
    proposed_values=None,
):
    """
    Find the most suitable active Holiday Calendar Rule.

    Supports proposed employee details, including explicitly
    clearing Branch or Department.
    """

    assignment_date = frappe.utils.getdate(assignment_date)

    employee_data = frappe.db.get_value(
        "Employee",
        employee,
        ["company", "branch", "department"],
        as_dict=True,
    )

    if not employee_data:
        frappe.throw(f"Employee {employee} does not exist.")

    # Backward-compatible individual overrides.
    if company is not None:
        employee_data.company = company

    if branch is not None:
        employee_data.branch = branch

    if department is not None:
        employee_data.department = department

    # Proposed values take precedence.
    # Explicit blank values can clear existing values.
    if proposed_values is not None:
        for field in ("company", "branch", "department"):
            if field in proposed_values:
                employee_data[field] = proposed_values[field] or None

    if not employee_data.company:
        frappe.throw("Employee Company is mandatory.")

    rules = frappe.get_all(
        "Holiday Calendar Rule",
        filters={
            "company": employee_data.company,
            "enabled": 1,
            "effective_from": ["<=", assignment_date],
        },
        fields=[
            "name",
            "company",
            "branch",
            "department",
            "holiday_list",
            "priority",
            "effective_from",
            "effective_to",
        ],
    )

    rules = [
        rule for rule in rules
        if not rule.effective_to
        or frappe.utils.getdate(rule.effective_to) >= assignment_date
    ]

    return select_matching_holiday_rule(employee_data, rules)


def validate_employee_for_assignment(employee):
    """
    Check whether an employee is eligible for holiday assignment.
    """

    employee_data = frappe.db.get_value(
        "Employee",
        employee,
        ["company", "status", "date_of_joining", "relieving_date"],
        as_dict=True,
    )

    if not employee_data:
        frappe.throw(f"Employee {employee} does not exist.")

    if employee_data.status != "Active":
        frappe.throw(
            f"Employee {employee} is not Active. Assignment is not allowed."
        )

    return employee_data


def validate_assignment_date(employee_data, assignment_date):
    """
    Validate assignment date against joining and relieving dates.
    """

    if (
        employee_data.date_of_joining
        and assignment_date < frappe.utils.getdate(
            employee_data.date_of_joining
        )
    ):
        frappe.throw("Assignment date cannot be before employee joining date.")

    if (
        employee_data.relieving_date
        and assignment_date > frappe.utils.getdate(
            employee_data.relieving_date
        )
    ):
        frappe.throw("Assignment date cannot be after employee relieving date.")

    return True


def preview_holiday_assignment(
    employee,
    assignment_date,
    proposed_values=None,
):
    """
    Preview the Holiday List using proposed employee details.
    Does not create or submit an assignment.
    """

    employee_data = validate_employee_for_assignment(employee)

    assignment_date = frappe.utils.getdate(assignment_date)

    validate_assignment_date(employee_data, assignment_date)

    rule = get_matching_holiday_rule(
        employee=employee,
        assignment_date=assignment_date,
        proposed_values=proposed_values,
    )

    if not rule:
        frappe.throw("No matching Holiday Calendar Rule found.")

    holiday_dates = frappe.db.get_value(
        "Holiday List",
        rule["holiday_list"],
        ["from_date", "to_date"],
        as_dict=True,
    )

    if not holiday_dates:
        frappe.throw("Selected Holiday List does not exist.")

    if not holiday_dates.from_date or not holiday_dates.to_date:
        frappe.throw(
            "Selected Holiday List must have both start and end dates."
        )

    holiday_from = frappe.utils.getdate(holiday_dates.from_date)
    holiday_to = frappe.utils.getdate(holiday_dates.to_date)

    if assignment_date < holiday_from:
        frappe.throw("Assignment date is before the Holiday List start date.")

    if assignment_date > holiday_to:
        frappe.throw("Assignment date is after the Holiday List end date.")

    return {
        "employee": employee,
        "assignment_date": assignment_date,
        "holiday_list": rule["holiday_list"],
        "rule": rule["name"],
        "status": "Preview only - not assigned",
    }




def create_holiday_list_assignment(
    employee,
    assignment_date,
    proposed_values=None,
):
    """
    Create a draft Employee Holiday List Assignment
    using the proposed employee details and automatic rules.

    Submission will be handled by the processing workflow.
    """

    preview = preview_holiday_assignment(
        employee=employee,
        assignment_date=assignment_date,
        proposed_values=proposed_values,
    )

    existing = frappe.db.exists(
        "Holiday List Assignment",
        {
            "assigned_to": employee,
            "from_date": preview["assignment_date"],
            "docstatus": ["!=", 2],
        },
    )

    if existing:
        frappe.throw(
            f"An assignment already exists for employee {employee} "
            f"on {preview['assignment_date']}."
        )

    assignment = frappe.get_doc({
        "doctype": "Holiday List Assignment",
        "applicable_for": "Employee",
        "assigned_to": employee,
        "holiday_list": preview["holiday_list"],
        "from_date": preview["assignment_date"],
    })

    assignment.insert()

    return {
        "assignment": assignment.name,
        "employee": employee,
        "holiday_list": preview["holiday_list"],
        "rule": preview["rule"],
        "status": "Created - not submitted",
    }



def validate_holiday_rule_dates(
    effective_from,
    effective_to=None,
    company=None,
    branch=None,
    department=None,
    priority=0,
    holiday_list=None,
    rule_name=None,
):
    """
    Validate effective dates, Holiday List coverage,
    and conflicting overlapping rules.
    """

    if not effective_from:
        frappe.throw("Effective From date is mandatory.")

    if not company:
        frappe.throw("Company is mandatory.")

    if not holiday_list:
        frappe.throw("Holiday List is mandatory.")

    effective_from = frappe.utils.getdate(effective_from)

    if effective_to:
        effective_to = frappe.utils.getdate(effective_to)

        if effective_to < effective_from:
            frappe.throw(
                "Effective To date cannot be earlier than Effective From date."
            )

    # Validate Holiday List date range.

    holiday_dates = frappe.db.get_value(
        "Holiday List",
        holiday_list,
        ["from_date", "to_date"],
        as_dict=True,
    )

    if not holiday_dates:
        frappe.throw("Selected Holiday List does not exist.")

    if not holiday_dates.from_date or not holiday_dates.to_date:
        frappe.throw(
            "Selected Holiday List must have both start and end dates."
        )

    holiday_from = frappe.utils.getdate(holiday_dates.from_date)
    holiday_to = frappe.utils.getdate(holiday_dates.to_date)

    if effective_from < holiday_from or effective_from > holiday_to:
        frappe.throw(
            "Effective From must be within the Holiday List date range."
        )

    if effective_to and effective_to > holiday_to:
        frappe.throw(
            "Effective To cannot be after Holiday List end date."
        )

    # Get existing enabled rules for this company.

    existing_rules = frappe.get_all(
        "Holiday Calendar Rule",
        filters={
            "company": company,
            "enabled": 1,
        },
        fields=[
            "name",
            "branch",
            "department",
            "priority",
            "holiday_list",
            "effective_from",
            "effective_to",
        ],
    )

    # Check overlapping rules.

    for rule in existing_rules:

        if rule.name == rule_name:
            continue

        if not rule.effective_from:
            continue

        same_priority = (rule.priority or 0) == (priority or 0)

        branch_overlaps = (
            not branch
            or not rule.branch
            or branch == rule.branch
        )

        department_overlaps = (
            not department
            or not rule.department
            or department == rule.department
        )

        if not (
            same_priority
            and branch_overlaps
            and department_overlaps
        ):
            continue

        existing_from = frappe.utils.getdate(rule.effective_from)

        existing_to = (
            frappe.utils.getdate(rule.effective_to)
            if rule.effective_to
            else None
        )

        dates_overlap = (
            (not effective_to or existing_from <= effective_to)
            and (not existing_to or existing_to >= effective_from)
        )

        if dates_overlap and rule.holiday_list != holiday_list:
            frappe.throw(
                f"Conflicting overlapping rule found: {rule.name}"
            )

    return True
