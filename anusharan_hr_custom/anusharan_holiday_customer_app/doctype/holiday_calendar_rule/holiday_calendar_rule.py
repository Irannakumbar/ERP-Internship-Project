# Copyright (c) 2026, Anusharan Group and contributors
# For license information, please see license.txt

from frappe.model.document import Document

from anusharan_hr_custom.services.holiday_rule_service import (
    validate_holiday_rule_dates,
)


class HolidayCalendarRule(Document):

    def validate(self):
        validate_holiday_rule_dates(
            effective_from=self.effective_from,
            effective_to=self.effective_to,
            company=self.company,
            branch=self.branch,
            department=self.department,
            priority=self.priority,
            holiday_list=self.holiday_list,
            rule_name=self.name,
        )
