import frappe


def on_employee_update(doc, method=None):
    """
    Detect changes to employee details that affect
    Holiday Calendar Rule matching.
    """

    previous_doc = doc.get_doc_before_save()

    if not previous_doc:
        return

    fields_to_check = ["company", "branch", "department"]

    changed_fields = [
        field
        for field in fields_to_check
        if previous_doc.get(field) != doc.get(field)
    ]

    if not changed_fields:
        return

    frappe.logger().info(
        f"Holiday rule matching fields changed for employee "
        f"{doc.name}: {', '.join(changed_fields)}"
    )
