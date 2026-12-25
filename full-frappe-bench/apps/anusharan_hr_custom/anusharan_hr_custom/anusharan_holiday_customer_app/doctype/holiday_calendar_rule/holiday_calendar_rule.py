# Copyright (c) 2026, Anusharan Group and contributors
# For license information, please see license.txt

from frappe.model.document import Document

from anusharan_hr_custom.holiday_rule_resolver import validate_holiday_calendar_rule
from anusharan_hr_custom.services.audit_service import log_holiday_audit


class HolidayCalendarRule(Document):
	def validate(self):
		if not self.rule_name:
			parts = [self.company or "Rule"]
			if self.branch:
				parts.append(self.branch)
			if self.department:
				parts.append(self.department)
			self.rule_name = " / ".join(parts)

		validate_holiday_calendar_rule(
			effective_from=self.effective_from,
			effective_to=self.effective_to,
			company=self.company,
			branch=self.branch,
			department=self.department,
			priority=self.priority,
			holiday_list=self.holiday_list,
			rule_name=self.name,
			enabled=self.enabled,
		)

	def on_update(self):
		prev = self.get_doc_before_save()
		action = "Rule Created" if not prev else "Rule Updated"
		if prev and prev.enabled and not self.enabled:
			action = "Rule Deactivated"
		elif prev and not prev.enabled and self.enabled:
			action = "Rule Activated"

		log_holiday_audit(
			action=action,
			holiday_list=self.holiday_list,
			reference_doctype=self.doctype,
			reference_name=self.name,
			company_impact=self.company,
			branch_impact=self.branch or "All Branches",
			previous_properties=self._snapshot(prev) if prev else None,
			new_properties=self._snapshot(self),
			notification_status="Not Required",
			result="Success",
		)

	def on_trash(self):
		log_holiday_audit(
			action="Rule Deleted",
			holiday_list=self.holiday_list,
			reference_doctype=self.doctype,
			reference_name=self.name,
			company_impact=self.company,
			branch_impact=self.branch or "All Branches",
			previous_properties=self._snapshot(self),
			notification_status="Not Required",
			result="Success",
		)

	@staticmethod
	def _snapshot(doc):
		return {
			"rule_name": doc.rule_name,
			"company": doc.company,
			"branch": doc.branch,
			"department": doc.department,
			"holiday_list": doc.holiday_list,
			"priority": doc.priority,
			"enabled": doc.enabled,
			"effective_from": str(doc.effective_from) if doc.effective_from else None,
			"effective_to": str(doc.effective_to) if doc.effective_to else None,
		}
