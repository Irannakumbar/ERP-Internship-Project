
frappe.ui.form.on("Holiday Calendar Change Request", {
    employee: function(frm) {
        if (!frm.doc.employee) {
            frm.set_value("previous_company", "");
            frm.set_value("previous_branch", "");
            frm.set_value("previous_department", "");
            frm.set_value("previous_holiday_list", "");
            return;
        }

        frappe.db.get_value(
            "Employee",
            frm.doc.employee,
            ["company", "branch", "department"]
        ).then(r => {
            if (!r.message) {
                frappe.msgprint("Employee details could not be loaded.");
                return;
            }

            frm.set_value("previous_company", r.message.company || "");
            frm.set_value("previous_branch", r.message.branch || "");
            frm.set_value("previous_department", r.message.department || "");
        });
    },

    effective_date: function(frm) {
        if (!frm.doc.employee || !frm.doc.effective_date) {
            return;
        }

        frappe.call({
            method: "hrms.utils.holiday_list.get_holiday_list_for_employee",
            args: {
                employee: frm.doc.employee,
                as_on: frm.doc.effective_date,
                raise_exception: false
            },
            callback: function(r) {
                frm.set_value(
                    "previous_holiday_list",
                    r.message || ""
                );
            }
        });
    }
});
