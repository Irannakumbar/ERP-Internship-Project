
app_name = "anusharan_hr_custom"
app_title = "Anusharan Holiday Customer App"
app_publisher = "Anusharan Group"
app_description = "Custom HR application for Anusharan Group to manage company-specific holiday calendars, employee holiday assignments, automated synchronization, and HR reporting."
app_email = "irannakumbar.dev@gmail.com"
app_license = "mit"


doc_events = {
    "Employee": {
        "on_update": "anusharan_hr_custom.events.on_employee_update"
    }
}


scheduler_events = {
    "daily": [
        "anusharan_hr_custom.tasks.process_effective_holiday_change_requests"
    ]
}