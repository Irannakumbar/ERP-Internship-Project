
import frappe


def capture_transaction_state():
    """
    Capture Frappe transaction callback positions and realtime queue state.

    This allows callbacks registered during one isolated operation
    to be discarded without removing callbacks registered earlier.
    """

    db = frappe.db._get_current_object()

    callback_counts = {
        "before_commit": len(db.before_commit._functions),
        "after_commit": len(db.after_commit._functions),
        "before_rollback": len(db.before_rollback._functions),
        "after_rollback": len(db.after_rollback._functions),
    }

    realtime_exists = hasattr(frappe.local, "_realtime_log")

    realtime_log = (
        list(frappe.local._realtime_log)
        if realtime_exists
        else None
    )

    return {
        "callback_counts": callback_counts,
        "realtime_exists": realtime_exists,
        "realtime_log": realtime_log,
    }


def restore_transaction_state(snapshot):
    """
    Remove callbacks and realtime notifications added after a snapshot.

    Call this only after the corresponding database savepoint
    has been rolled back.
    """

    db = frappe.db._get_current_object()

    callback_managers = {
        "before_commit": db.before_commit,
        "after_commit": db.after_commit,
        "before_rollback": db.before_rollback,
        "after_rollback": db.after_rollback,
    }

    for name, manager in callback_managers.items():
        starting_count = snapshot["callback_counts"][name]
        manager.truncate(starting_count)

    if snapshot["realtime_exists"]:
        frappe.local._realtime_log = list(
            snapshot["realtime_log"]
        )
    elif hasattr(frappe.local, "_realtime_log"):
        del frappe.local._realtime_log
