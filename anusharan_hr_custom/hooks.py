app_name = "anusharan_hr_custom"
app_title = "Anusharan Holiday Customer App"
app_publisher = "Anusharan Group"
app_description = (
	"Custom HR application for Anusharan Group: Employee DOB/DOJ lock, "
	"integrated Holiday Management page, rule resolver, audit history, impact preview, "
	"notifications, and Holiday Assignment Details report."
)
app_email = "irannakumbar.dev@gmail.com"
app_license = "mit"
app_home = "/desk/holiday-management"

add_to_apps_screen = [
	{
		"name": app_name,
		"logo": "/assets/anusharan_hr_custom/images/holiday-management-logo.svg",
		"title": "Holiday Management",
		"route": app_home,
		"has_permission": "anusharan_hr_custom.permissions.check_app_permission",
		"sequence_id": 3,
	}
]


doctype_js = {
	"Employee": "public/js/employee.js",
}


doc_events = {
	"Employee": {
		"validate": "anusharan_hr_custom.events.validate_employee_immutable_dates",
	},
}
