// Copyright (c) 2026, Anusharan Group and contributors
// Enterprise Holiday Management Page for Frappe HRMS v16.

const safe = (value) => frappe.utils.escape_html(String(value == null ? "" : value));

function display_text(value) {
	const raw = String(value == null ? "" : value);
	const parsed = new DOMParser().parseFromString(raw, "text/html");
	const readable = (parsed.body.textContent || "").replace(/\s+/g, " ").trim();
	return safe(readable);
}

// Consistent inline Lucide-style stroke icons (no external dependencies)
const HM_ICONS = {
	calendar: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
	rules: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/></svg>`,
	users: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
	checkUser: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>`,
	alertUser: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
	shield: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`,
	bell: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
	report: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
	refresh: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`,
	plus: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
	eye: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
	edit: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
	clock: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
	trash: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
	x: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
	search: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
	inbox: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>`,
	external: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
	chevLeft: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>`,
	chevRight: `<svg class="hm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>`,
};

// Unified semantic status badge helper (always pairs text + dot, never color alone)
function hm_badge(label, tone) {
	const t = tone || "neutral";
	return `<span class="hm-badge hm-badge--${safe(t)}"><span class="hm-badge-dot" aria-hidden="true"></span>${safe(label)}</span>`;
}

function hm_empty_state(title, subtitle, icon) {
	return `
		<div class="hm-empty">
			<div class="hm-empty-icon">${icon || HM_ICONS.inbox}</div>
			<div class="hm-empty-title">${safe(title)}</div>
			${subtitle ? `<div class="hm-empty-sub">${safe(subtitle)}</div>` : ""}
		</div>
	`;
}

function hm_loading_state(message) {
	return `
		<div class="hm-loading" role="status" aria-live="polite">
			<span class="hm-spinner" aria-hidden="true"></span>
			<span>${safe(message || __("Loading..."))}</span>
		</div>
	`;
}

function hm_status_tone(status) {
	const s = String(status || "").trim().toLowerCase();
	if (["active", "yes", "sent", "success", "completed", "approved"].includes(s)) return "success";
	if (["failed", "no", "error", "rejected", "cancelled"].includes(s)) return "danger";
	if (["pending", "queued", "partial", "scheduled", "processing", "warning"].includes(s)) return "warning";
	if (["inactive", "no email", "not applicable", "not required", "draft", "skipped", "no linked users"].includes(s)) return "neutral";
	return "accent";
}

function hm_style_dialog(d) {
	if (d && d.$wrapper) {
		d.$wrapper.addClass("hm-dialog");
	}
}

const HM_SCOPED_CSS = `
	/* Scoped strictly to .hm-wrap and .hm-dialog — zero leakage into other ERPNext pages */
	.hm-wrap, .hm-dialog {
		--hm-font: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, "Helvetica Neue", Arial, sans-serif;
		--hm-bg: #f6f7f9;
		--hm-surface: #ffffff;
		--hm-surface-alt: #f9fafb;
		--hm-header-bg: #f3f4f6;
		--hm-border: #dfe3e8;
		--hm-border-strong: #c9cfd8;
		--hm-text: #1c222b;
		--hm-text-secondary: #4c5563;
		--hm-text-muted: #68707d;
		--hm-accent: #6b2d5c;
		--hm-accent-hover: #532147;
		--hm-accent-soft: #f6eff4;
		--hm-accent-border: #dec6d8;
		--hm-danger: #8f2634;
		--hm-danger-hover: #701d28;
		--hm-danger-soft: #fbf1f2;
		--hm-danger-border: #e7c2c7;
		--hm-success: #206346;
		--hm-success-soft: #edf6f1;
		--hm-success-border: #bedccb;
		--hm-warning: #87550e;
		--hm-warning-soft: #fcf4e6;
		--hm-warning-border: #ead0a1;
		--hm-neutral-bg: #f1f3f5;
		--hm-neutral-text: #495057;
		--hm-radius: 10px;
		--hm-radius-sm: 8px;
		--hm-shadow-sm: 0 1px 2px rgba(16, 24, 40, 0.04);
		--hm-shadow: 0 2px 8px rgba(16, 24, 40, 0.06);
		font-family: var(--hm-font);
		color: var(--hm-text);
	}

	.hm-wrap {
		padding: 18px 8px 28px;
		background: transparent;
		font-size: 14px;
		line-height: 1.5;
	}

	.hm-wrap *, .hm-dialog * {
		box-sizing: border-box;
	}

	.hm-wrap .hm-ico {
		width: 18px;
		height: 18px;
		flex-shrink: 0;
		display: inline-block;
		vertical-align: middle;
	}

	/* ---- Hero Header ---- */
	.hm-wrap .hm-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		flex-wrap: wrap;
		background: var(--hm-surface);
		border: 1px solid var(--hm-border);
		border-radius: var(--hm-radius);
		padding: 20px 24px;
		margin-bottom: 18px;
		box-shadow: var(--hm-shadow-sm);
	}
	.hm-wrap .hm-header-left {
		display: flex;
		align-items: center;
		gap: 14px;
		min-width: 0;
	}
	.hm-wrap .hm-header-icon {
		width: 48px;
		height: 48px;
		border-radius: 10px;
		background: var(--hm-accent-soft);
		color: var(--hm-accent);
		border: 1px solid var(--hm-accent-border);
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}
	.hm-wrap .hm-header-icon .hm-ico {
		width: 24px;
		height: 24px;
	}
	.hm-wrap .hm-title {
		margin: 0;
		font-size: 27px;
		font-weight: 700;
		line-height: 1.2;
		color: var(--hm-text);
		letter-spacing: -0.015em;
	}
	.hm-wrap .hm-subtitle {
		margin: 4px 0 0 0;
		font-size: 13.5px;
		color: var(--hm-text-muted);
	}
	.hm-wrap .hm-header-actions {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}

	/* ---- KPI Summary Cards ---- */
	.hm-wrap .hm-kpi-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
		gap: 14px;
		margin-bottom: 18px;
	}
	.hm-wrap .hm-kpi-card {
		background: var(--hm-surface);
		border: 1px solid var(--hm-border);
		border-radius: var(--hm-radius);
		padding: 16px 18px;
		box-shadow: var(--hm-shadow-sm);
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		min-height: 98px;
		transition: border-color 0.15s ease, box-shadow 0.15s ease;
	}
	.hm-wrap .hm-kpi-card:hover {
		border-color: var(--hm-accent-border);
		box-shadow: var(--hm-shadow);
	}
	.hm-wrap .hm-kpi-label {
		font-size: 13px;
		font-weight: 500;
		color: var(--hm-text-secondary);
		margin-bottom: 6px;
		line-height: 1.3;
	}
	.hm-wrap .hm-kpi-value {
		font-size: 28px;
		font-weight: 700;
		line-height: 1.1;
		color: var(--hm-text);
		letter-spacing: -0.02em;
	}
	.hm-wrap .hm-kpi-meta {
		margin-top: 6px;
		font-size: 12.5px;
		color: var(--hm-text-muted);
	}
	.hm-wrap .hm-kpi-icon {
		width: 42px;
		height: 42px;
		border-radius: 9px;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		background: var(--hm-accent-soft);
		color: var(--hm-accent);
	}
	.hm-wrap .hm-kpi-icon--success {
		background: var(--hm-success-soft);
		color: var(--hm-success);
	}
	.hm-wrap .hm-kpi-icon--danger {
		background: var(--hm-danger-soft);
		color: var(--hm-danger);
	}
	.hm-wrap .hm-kpi-icon--neutral {
		background: var(--hm-neutral-bg);
		color: var(--hm-text-secondary);
	}
	.hm-wrap .hm-kpi-icon .hm-ico {
		width: 22px;
		height: 22px;
	}

	/* ---- Navigation Tabs ---- */
	.hm-wrap .hm-tabs {
		display: flex;
		align-items: stretch;
		gap: 6px;
		flex-wrap: wrap;
		background: var(--hm-surface);
		border: 1px solid var(--hm-border);
		border-radius: var(--hm-radius);
		padding: 6px 10px 0 10px;
		margin-bottom: 18px;
		box-shadow: var(--hm-shadow-sm);
	}
	.hm-wrap .hm-tab {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 12px 16px;
		min-height: 46px;
		font-size: 14px;
		font-weight: 500;
		color: var(--hm-text-secondary);
		background: transparent;
		border: none;
		border-bottom: 3px solid transparent;
		border-radius: 6px 6px 0 0;
		cursor: pointer;
		transition: color 0.15s ease, background 0.15s ease, border-color 0.15s ease;
		white-space: nowrap;
	}
	.hm-wrap .hm-tab:hover {
		color: var(--hm-accent);
		background: var(--hm-surface-alt);
	}
	.hm-wrap .hm-tab.is-active {
		color: var(--hm-accent);
		font-weight: 600;
		border-bottom-color: var(--hm-accent);
		background: var(--hm-accent-soft);
	}
	.hm-wrap .hm-tab:focus-visible,
	.hm-wrap .hm-btn:focus-visible,
	.hm-wrap .hm-input:focus-visible,
	.hm-wrap .hm-select:focus-visible {
		outline: 2px solid var(--hm-accent);
		outline-offset: 2px;
	}
	.hm-wrap .hm-tab .hm-ico {
		width: 19px;
		height: 19px;
	}

	/* ---- Buttons ---- */
	.hm-wrap .hm-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 7px;
		font-family: var(--hm-font);
		font-size: 14px;
		font-weight: 500;
		line-height: 1.2;
		border-radius: var(--hm-radius-sm);
		padding: 0 16px;
		height: 40px;
		border: 1px solid var(--hm-border-strong);
		background: var(--hm-surface);
		color: var(--hm-text);
		cursor: pointer;
		text-decoration: none;
		white-space: nowrap;
		transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
	}
	.hm-wrap .hm-btn:hover:not(:disabled) {
		background: var(--hm-surface-alt);
		border-color: var(--hm-text-muted);
		text-decoration: none;
		color: var(--hm-text);
	}
	.hm-wrap .hm-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.hm-wrap .hm-btn--primary {
		height: 44px;
		padding: 0 20px;
		font-size: 14.5px;
		font-weight: 600;
		background: var(--hm-accent);
		border-color: var(--hm-accent);
		color: #ffffff;
	}
	.hm-wrap .hm-btn--primary:hover:not(:disabled) {
		background: var(--hm-accent-hover);
		border-color: var(--hm-accent-hover);
		color: #ffffff;
	}
	.hm-wrap .hm-btn--danger {
		background: var(--hm-danger);
		border-color: var(--hm-danger);
		color: #ffffff;
	}
	.hm-wrap .hm-btn--danger:hover:not(:disabled) {
		background: var(--hm-danger-hover);
		border-color: var(--hm-danger-hover);
		color: #ffffff;
	}
	.hm-wrap .hm-btn--danger-outline {
		background: var(--hm-danger-soft);
		border-color: var(--hm-danger-border);
		color: var(--hm-danger);
	}
	.hm-wrap .hm-btn--danger-outline:hover:not(:disabled) {
		background: var(--hm-danger);
		border-color: var(--hm-danger);
		color: #ffffff;
	}
	.hm-wrap .hm-btn--warning {
		background: var(--hm-warning-soft);
		border-color: var(--hm-warning-border);
		color: var(--hm-warning);
	}
	.hm-wrap .hm-btn--warning:hover:not(:disabled) {
		background: #f5e6c8;
		border-color: var(--hm-warning);
		color: var(--hm-warning);
	}
	.hm-wrap .hm-btn--sm {
		height: 36px;
		padding: 0 12px;
		font-size: 13.5px;
		gap: 6px;
	}
	.hm-wrap .hm-btn--sm .hm-ico {
		width: 17px;
		height: 17px;
	}
	.hm-wrap .hm-btn--icon {
		width: 38px;
		height: 38px;
		padding: 0;
	}

	/* ---- Panel & Section Header ---- */
	.hm-wrap .hm-panel {
		background: var(--hm-surface);
		border: 1px solid var(--hm-border);
		border-radius: var(--hm-radius);
		padding: 20px;
		box-shadow: var(--hm-shadow-sm);
	}
	.hm-wrap .hm-section-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 12px;
		margin-bottom: 16px;
	}
	.hm-wrap .hm-section-title {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		margin: 0;
		font-size: 20px;
		font-weight: 700;
		color: var(--hm-text);
		line-height: 1.25;
	}
	.hm-wrap .hm-section-title .hm-ico {
		width: 21px;
		height: 21px;
		color: var(--hm-accent);
	}
	.hm-wrap .hm-section-count {
		display: inline-flex;
		align-items: center;
		padding: 2px 10px;
		font-size: 13px;
		font-weight: 600;
		border-radius: 999px;
		background: var(--hm-accent-soft);
		color: var(--hm-accent);
		border: 1px solid var(--hm-accent-border);
	}
	.hm-wrap .hm-section-actions {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.hm-wrap .hm-helper-note {
		font-size: 13px;
		color: var(--hm-text-muted);
		background: var(--hm-surface-alt);
		border: 1px solid var(--hm-border);
		border-radius: var(--hm-radius-sm);
		padding: 10px 14px;
		margin-bottom: 14px;
	}

	/* ---- Filters & Search ---- */
	.hm-wrap .hm-filter-bar {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
		gap: 10px;
		align-items: center;
		background: var(--hm-surface-alt);
		border: 1px solid var(--hm-border);
		border-radius: var(--hm-radius-sm);
		padding: 12px;
		margin-bottom: 14px;
	}
	.hm-wrap .hm-search-wrap {
		position: relative;
		width: 100%;
		max-width: 380px;
	}
	.hm-wrap .hm-search-wrap .hm-ico {
		position: absolute;
		left: 12px;
		top: 50%;
		transform: translateY(-50%);
		color: var(--hm-text-muted);
		pointer-events: none;
	}
	.hm-wrap .hm-input,
	.hm-wrap .hm-select {
		width: 100%;
		height: 40px;
		padding: 0 12px;
		font-family: var(--hm-font);
		font-size: 14px;
		color: var(--hm-text);
		background: var(--hm-surface);
		border: 1px solid var(--hm-border-strong);
		border-radius: var(--hm-radius-sm);
		transition: border-color 0.15s ease, box-shadow 0.15s ease;
	}
	.hm-wrap .hm-search-wrap .hm-input {
		padding-left: 38px;
	}
	.hm-wrap .hm-input:hover,
	.hm-wrap .hm-select:hover {
		border-color: var(--hm-text-muted);
	}
	.hm-wrap .hm-filter-meta {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
		font-size: 14px;
		color: var(--hm-text-secondary);
	}
	.hm-wrap .hm-stat-pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 12px;
		border-radius: var(--hm-radius-sm);
		border: 1px solid var(--hm-border);
		background: var(--hm-surface-alt);
		font-size: 13.5px;
	}

	/* ---- Tables ---- */
	.hm-wrap .hm-table-card {
		border: 1px solid var(--hm-border);
		border-radius: var(--hm-radius-sm);
		background: var(--hm-surface);
		overflow-x: auto;
		overflow-y: auto;
		-webkit-overflow-scrolling: touch;
	}
	.hm-wrap .hm-table-card--scroll {
		max-height: 540px;
	}
	.hm-wrap table.hm-table {
		width: 100%;
		min-width: 780px;
		margin: 0;
		border-collapse: separate;
		border-spacing: 0;
		font-size: 14px;
		line-height: 1.45;
		color: var(--hm-text);
		table-layout: fixed;
	}
	.hm-wrap table.hm-table--wide {
		min-width: 1120px;
	}
	.hm-wrap table.hm-table--rules {
		min-width: 1140px;
	}
	.hm-wrap table.hm-table--rules tbody td {
		overflow: hidden;
	}
	.hm-wrap .hm-date-range {
		display: flex;
		flex-direction: column;
		gap: 2px;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
		line-height: 1.3;
	}
	.hm-wrap .hm-date-range .hm-date-end {
		font-size: 12.5px;
		color: var(--hm-text-muted);
	}
	.hm-wrap table.hm-table--audit {
		min-width: 1240px;
	}
	.hm-wrap table.hm-table--notif {
		min-width: 2105px;
	}
	.hm-wrap table.hm-table--notif tbody td {
		overflow: hidden;
	}
	.hm-wrap table.hm-table--notif .hm-col-emp-id {
		white-space: nowrap;
		overflow-wrap: normal;
		word-break: keep-all;
	}
	.hm-wrap table.hm-table--notif .hm-col-emp-name {
		white-space: normal;
		overflow-wrap: anywhere;
		line-height: 1.45;
	}
	.hm-wrap table.hm-table thead th {
		position: sticky;
		top: 0;
		z-index: 2;
		background: var(--hm-header-bg);
		color: var(--hm-text);
		font-weight: 600;
		font-size: 13.5px;
		padding: 13px 14px;
		text-align: left;
		border-bottom: 1.5px solid var(--hm-border-strong);
		border-right: 1px solid #e7eaef;
		white-space: nowrap;
		vertical-align: middle;
	}
	.hm-wrap table.hm-table thead th:last-child {
		border-right: none;
	}
	.hm-wrap table.hm-table tbody td {
		padding: 12px 14px;
		border-bottom: 1px solid #eaedf2;
		border-right: 1px solid #f0f2f5;
		vertical-align: middle;
		word-wrap: break-word;
		overflow-wrap: anywhere;
	}
	.hm-wrap table.hm-table tbody td:last-child {
		border-right: none;
	}
	.hm-wrap table.hm-table tbody tr:last-child td {
		border-bottom: none;
	}
	.hm-wrap table.hm-table tbody tr:nth-child(even) {
		background: #fcfcfd;
	}
	.hm-wrap table.hm-table tbody tr:hover {
		background: var(--hm-accent-soft);
	}
	.hm-wrap table.hm-table a {
		color: var(--hm-accent);
		font-weight: 600;
		text-decoration: none;
	}
	.hm-wrap table.hm-table a:hover {
		text-decoration: underline;
	}
	.hm-wrap table.hm-table .hm-col-center {
		text-align: center;
	}
	.hm-wrap table.hm-table .hm-col-right {
		text-align: right;
	}
	.hm-wrap table.hm-table .hm-col-nowrap {
		white-space: nowrap;
		overflow-wrap: normal;
	}
	.hm-wrap table.hm-table .hm-actions {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		flex-wrap: nowrap;
	}
	.hm-wrap .hm-cell-wrap {
		white-space: normal;
		line-height: 1.45;
		font-size: 13.5px;
	}
	.hm-wrap .hm-cell-error {
		color: var(--hm-danger);
		font-size: 13px;
		line-height: 1.4;
	}
	.hm-wrap .hm-cell-muted {
		color: var(--hm-text-muted);
		font-size: 13px;
	}

	/* ---- Detail Drawer Card (View Dates) ---- */
	.hm-wrap .hm-detail-card {
		margin-top: 20px;
		border: 1.5px solid var(--hm-accent);
		border-radius: var(--hm-radius);
		background: var(--hm-surface);
		padding: 18px 20px;
		box-shadow: var(--hm-shadow);
	}
	.hm-wrap .hm-detail-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: 10px;
		margin-bottom: 14px;
		padding-bottom: 12px;
		border-bottom: 1px solid var(--hm-border);
	}
	.hm-wrap .hm-detail-title {
		margin: 0;
		font-size: 16.5px;
		font-weight: 700;
		color: var(--hm-text);
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.hm-wrap .hm-detail-title .hm-ico {
		color: var(--hm-accent);
		width: 20px;
		height: 20px;
	}
	.hm-wrap .hm-subhead {
		margin: 0 0 10px 0;
		font-size: 15px;
		font-weight: 600;
		color: var(--hm-text);
	}

	/* ---- Status Badges ---- */
	.hm-wrap .hm-badge {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 11px;
		border-radius: 999px;
		font-size: 12.5px;
		font-weight: 600;
		line-height: 1.3;
		white-space: nowrap;
		border: 1px solid transparent;
	}
	.hm-wrap .hm-badge-dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		flex-shrink: 0;
		background: currentColor;
	}
	.hm-wrap .hm-badge--success {
		background: var(--hm-success-soft);
		color: var(--hm-success);
		border-color: var(--hm-success-border);
	}
	.hm-wrap .hm-badge--danger {
		background: var(--hm-danger-soft);
		color: var(--hm-danger);
		border-color: var(--hm-danger-border);
	}
	.hm-wrap .hm-badge--warning {
		background: var(--hm-warning-soft);
		color: var(--hm-warning);
		border-color: var(--hm-warning-border);
	}
	.hm-wrap .hm-badge--accent {
		background: var(--hm-accent-soft);
		color: var(--hm-accent);
		border-color: var(--hm-accent-border);
	}
	.hm-wrap .hm-badge--neutral {
		background: var(--hm-neutral-bg);
		color: var(--hm-neutral-text);
		border-color: var(--hm-border);
	}

	/* ---- Priority Tag ---- */
	.hm-wrap .hm-priority {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 40px;
		padding: 3px 9px;
		border-radius: 6px;
		font-size: 12.5px;
		font-weight: 700;
		background: var(--hm-accent-soft);
		color: var(--hm-accent);
		border: 1px solid var(--hm-accent-border);
	}

	/* ---- Pagination ---- */
	.hm-wrap .hm-pagination {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 14px;
		padding-top: 12px;
		border-top: 1px solid var(--hm-border);
		font-size: 13.5px;
		color: var(--hm-text-secondary);
	}

	/* ---- Empty & Loading States ---- */
	.hm-wrap .hm-empty {
		padding: 36px 20px;
		text-align: center;
		color: var(--hm-text-muted);
	}
	.hm-wrap .hm-empty-icon {
		width: 48px;
		height: 48px;
		margin: 0 auto 10px;
		border-radius: 50%;
		background: var(--hm-neutral-bg);
		color: var(--hm-text-muted);
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.hm-wrap .hm-empty-icon .hm-ico {
		width: 24px;
		height: 24px;
	}
	.hm-wrap .hm-empty-title {
		font-size: 15px;
		font-weight: 600;
		color: var(--hm-text);
	}
	.hm-wrap .hm-empty-sub {
		margin-top: 4px;
		font-size: 13.5px;
		color: var(--hm-text-muted);
	}
	.hm-wrap .hm-loading {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		padding: 36px 20px;
		color: var(--hm-text-secondary);
		font-size: 14px;
	}
	.hm-wrap .hm-spinner {
		width: 18px;
		height: 18px;
		border-radius: 50%;
		border: 2.5px solid var(--hm-border);
		border-top-color: var(--hm-accent);
		animation: hm-spin 0.7s linear infinite;
	}
	@keyframes hm-spin {
		to { transform: rotate(360deg); }
	}

	/* ---- Dialogs (scoped with .hm-dialog) ---- */
	.hm-dialog .modal-header {
		padding: 18px 22px;
		border-bottom: 1px solid var(--hm-border);
	}
	.hm-dialog .modal-title {
		font-size: 19px;
		font-weight: 700;
		color: var(--hm-text);
	}
	.hm-dialog .modal-body {
		padding: 20px 22px;
		font-size: 14px;
	}
	.hm-dialog .control-label {
		font-size: 13.5px;
		font-weight: 600;
		color: var(--hm-text-secondary);
		margin-bottom: 6px;
	}
	.hm-dialog .form-control {
		min-height: 40px;
		font-size: 14px;
		border-radius: var(--hm-radius-sm);
		border-color: var(--hm-border-strong);
	}
	.hm-dialog textarea.form-control {
		min-height: 84px;
	}
	.hm-dialog .modal-footer {
		padding: 14px 22px;
		border-top: 1px solid var(--hm-border);
		gap: 8px;
	}
	.hm-dialog .modal-footer .btn {
		min-height: 40px;
		padding: 0 18px;
		font-size: 14px;
		font-weight: 600;
		border-radius: var(--hm-radius-sm);
	}
	.hm-dialog .modal-footer .btn-primary {
		background: var(--hm-accent);
		border-color: var(--hm-accent);
		color: #fff;
	}
	.hm-dialog .modal-footer .btn-primary:hover {
		background: var(--hm-accent-hover);
		border-color: var(--hm-accent-hover);
	}
	.hm-dialog .hm-impact-banner {
		margin-top: 10px;
		padding: 12px 14px;
		border-radius: var(--hm-radius-sm);
		border: 1px solid var(--hm-warning-border);
		background: var(--hm-warning-soft);
		color: var(--hm-warning);
		font-size: 13.5px;
		line-height: 1.5;
	}
	.hm-dialog .hm-impact-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13px;
		margin-top: 10px;
	}
	.hm-dialog .hm-impact-table th,
	.hm-dialog .hm-impact-table td {
		padding: 8px 10px;
		border: 1px solid var(--hm-border);
		text-align: left;
	}
	.hm-dialog .hm-impact-table thead th {
		background: var(--hm-header-bg);
		font-weight: 600;
		color: var(--hm-text);
	}

	/* ---- Responsive ---- */
	@media (max-width: 992px) {
		.hm-wrap .hm-header {
			padding: 16px 18px;
		}
		.hm-wrap .hm-title {
			font-size: 23px;
		}
		.hm-wrap .hm-panel {
			padding: 16px;
		}
		.hm-wrap .hm-rule-split {
			display: flex;
			flex-direction: column;
			gap: 16px;
		}
	}
	@media (max-width: 640px) {
		.hm-wrap {
			padding: 12px 4px 20px;
		}
		.hm-wrap .hm-title {
			font-size: 21px;
		}
		.hm-wrap .hm-header-actions {
			width: 100%;
		}
		.hm-wrap .hm-header-actions .hm-btn {
			flex: 1;
		}
		.hm-wrap .hm-kpi-grid {
			grid-template-columns: repeat(2, 1fr);
		}
		.hm-wrap .hm-tabs {
			overflow-x: auto;
			flex-wrap: nowrap;
			padding-bottom: 0;
		}
		.hm-wrap .hm-search-wrap {
			max-width: none;
		}
	}
`;

frappe.pages["holiday-management"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: __("Holiday Management"),
		single_column: true,
	});

	// Hide duplicate Frappe page-head title text so our richer header card owns the hierarchy
	$(wrapper).find(".page-head .title-text").addClass("sr-only");

	wrapper._hm_state = {
		page,
		data: null,
		active_tab: "calendars",
		selected_calendar: null,
		selected_rule: null,
		audit_search: "",
	};

	const $body = $(`
		<div class="hm-wrap">
			<style>${HM_SCOPED_CSS}</style>
			<div class="hm-header">
				<div class="hm-header-left">
					<div class="hm-header-icon">${HM_ICONS.calendar}</div>
					<div>
						<h1 class="hm-title">${__("Holiday Management")}</h1>
						<p class="hm-subtitle">${__("Anusharan HRMS — Calendars, scope-based rules, employee assignments & audit history")}</p>
					</div>
				</div>
				<div class="hm-header-actions">
					<button type="button" class="hm-btn hm-open-report">${HM_ICONS.report}<span>${__("Assignment Report")}</span></button>
					<button type="button" class="hm-btn hm-refresh" title="${__("Refresh all data")}">${HM_ICONS.refresh}<span>${__("Refresh")}</span></button>
				</div>
			</div>

			<div class="hm-kpi-area"></div>

			<div class="hm-tabs" role="tablist" aria-label="${__("Holiday Management sections")}">
				<button type="button" role="tab" aria-selected="true" class="hm-tab is-active" data-tab="calendars">${HM_ICONS.calendar}<span>${__("Holiday Calendars & Dates")}</span></button>
				<button type="button" role="tab" aria-selected="false" class="hm-tab" data-tab="rules">${HM_ICONS.rules}<span>${__("Holiday Calendar Rules")}</span></button>
				<button type="button" role="tab" aria-selected="false" class="hm-tab" data-tab="employees">${HM_ICONS.users}<span>${__("Employee Assignment Summary")}</span></button>
				<button type="button" role="tab" aria-selected="false" class="hm-tab" data-tab="audit">${HM_ICONS.shield}<span>${__("Holiday Audit History")}</span></button>
			</div>

			<div class="hm-content"></div>
		</div>
	`).appendTo(page.main);

	$body.on("click", ".hm-tab", function () {
		const tab = $(this).data("tab");
		wrapper._hm_state.active_tab = tab;
		$body.find(".hm-tab").removeClass("is-active").attr("aria-selected", "false");
		$(this).addClass("is-active").attr("aria-selected", "true");
		render_active_tab(wrapper);
	});

	$body.on("click", ".hm-open-report", () => {
		frappe.set_route("query-report", "Holiday Assignment Details");
	});

	$body.on("click", ".hm-refresh", () => {
		load_dashboard(wrapper);
	});

	load_dashboard(wrapper);
};

function render_kpi_cards(wrapper) {
	const data = wrapper._hm_state.data || {};
	const lists = data.holiday_lists || [];
	const rules = data.rules || [];
	const activeRules = rules.filter((r) => cint(r.enabled)).length;
	const counts = data.counts || { assigned: 0, unassigned: 0, total: 0 };

	const $kpi = $(wrapper).find(".hm-kpi-area");
	$kpi.html(`
		<div class="hm-kpi-grid">
			<div class="hm-kpi-card">
				<div>
					<div class="hm-kpi-label">${__("Holiday Lists")}</div>
					<div class="hm-kpi-value">${lists.length}</div>
					<div class="hm-kpi-meta">${__("Active calendar masters")}</div>
				</div>
				<div class="hm-kpi-icon">${HM_ICONS.calendar}</div>
			</div>
			<div class="hm-kpi-card">
				<div>
					<div class="hm-kpi-label">${__("Calendar Rules")}</div>
					<div class="hm-kpi-value">${rules.length}</div>
					<div class="hm-kpi-meta">${activeRules} ${__("active")} &middot; ${rules.length - activeRules} ${__("inactive")}</div>
				</div>
				<div class="hm-kpi-icon">${HM_ICONS.rules}</div>
			</div>
			<div class="hm-kpi-card">
				<div>
					<div class="hm-kpi-label">${__("Assigned Employees")}</div>
					<div class="hm-kpi-value">${counts.assigned}</div>
					<div class="hm-kpi-meta">${__("Covered by active rules")}</div>
				</div>
				<div class="hm-kpi-icon hm-kpi-icon--success">${HM_ICONS.checkUser}</div>
			</div>
			<div class="hm-kpi-card">
				<div>
					<div class="hm-kpi-label">${__("Unassigned Employees")}</div>
					<div class="hm-kpi-value">${counts.unassigned}</div>
					<div class="hm-kpi-meta">${__("Missing active rule")}</div>
				</div>
				<div class="hm-kpi-icon ${counts.unassigned > 0 ? "hm-kpi-icon--danger" : "hm-kpi-icon--neutral"}">${HM_ICONS.alertUser}</div>
			</div>
			<div class="hm-kpi-card">
				<div>
					<div class="hm-kpi-label">${__("Total Active Staff")}</div>
					<div class="hm-kpi-value">${counts.total}</div>
					<div class="hm-kpi-meta">${__("Across all companies")}</div>
				</div>
				<div class="hm-kpi-icon hm-kpi-icon--neutral">${HM_ICONS.users}</div>
			</div>
		</div>
	`);
}

function load_dashboard(wrapper) {
	const $content = $(wrapper).find(".hm-content");
	$content.html(`<div class="hm-panel">${hm_loading_state(__("Loading Holiday Management data..."))}</div>`);
	frappe.call({
		method: "anusharan_hr_custom.holiday_management_api.get_dashboard_data",
		callback(r) {
			if (r.exc) {
				$content.html(`<div class="hm-panel">${hm_empty_state(__("Could not load Holiday Management data"), __("Please check your permissions or try refreshing."), HM_ICONS.alertUser)}</div>`);
				return;
			}
			wrapper._hm_state.data = r.message || {};
			render_kpi_cards(wrapper);
			render_active_tab(wrapper);
		},
	});
}

function render_active_tab(wrapper) {
	const tab = wrapper._hm_state.active_tab;
	if (tab === "calendars") render_calendars_tab(wrapper);
	else if (tab === "rules") render_rules_tab(wrapper);
	else if (tab === "employees") render_employees_tab(wrapper);
	else if (tab === "audit") render_audit_tab(wrapper);
}

// =========================================================================
// TAB 1: HOLIDAY CALENDARS & DATES
// =========================================================================
function render_calendars_tab(wrapper) {
	const state = wrapper._hm_state;
	const data = state.data || {};
	const lists = data.holiday_lists || [];
	const $content = $(wrapper).find(".hm-content");

	const rows = lists
		.map(
			(hl) => `<tr>
				<td class="hm-cell-wrap"><a href="/desk/holiday-list/${encodeURIComponent(hl.name)}">${safe(hl.name)}</a></td>
				<td class="hm-cell-wrap">${safe(hl.company || hl.custom_company || "—")}</td>
				<td class="hm-col-nowrap">${safe(hl.from_date)}</td>
				<td class="hm-col-nowrap">${safe(hl.to_date)}</td>
				<td class="hm-col-center">${safe(hl.weekly_off || "—")}</td>
				<td class="hm-col-right hm-col-nowrap"><b>${safe(hl.total_holidays || 0)}</b></td>
				<td class="hm-col-center hm-col-nowrap">
					<span class="hm-actions">
						<button type="button" class="hm-btn hm-btn--sm hm-view-cal-dates" data-hl="${safe(hl.name)}">${HM_ICONS.eye}<span>${__("View Dates")}</span></button>
						${
							data.can_write_holiday_list
								? `<button type="button" class="hm-btn hm-btn--sm hm-add-holiday" data-hl="${safe(hl.name)}">${HM_ICONS.plus}<span>${__("Add Holiday")}</span></button>`
								: ""
						}
					</span>
				</td>
			</tr>`
		)
		.join("");

	$content.html(`
		<div class="hm-panel">
			<div class="hm-section-bar">
				<h2 class="hm-section-title">${HM_ICONS.calendar}<span>${__("Holiday Lists")}</span><span class="hm-section-count">${lists.length}</span></h2>
				<div class="hm-section-actions">
					${data.can_write_holiday_list ? `<button type="button" class="hm-btn hm-add-holiday-pick">${HM_ICONS.plus}<span>${__("Add Holiday")}</span></button>` : ""}
					${data.can_create_holiday_list ? `<button type="button" class="hm-btn hm-btn--primary hm-new-cal">${HM_ICONS.plus}<span>${__("Create Holiday Calendar")}</span></button>` : ""}
				</div>
			</div>
			<div class="hm-table-card hm-table-card--scroll">
				<table class="hm-table">
					<colgroup>
						<col style="width:20%;">
						<col style="width:19%;">
						<col style="width:11%;">
						<col style="width:11%;">
						<col style="width:10%;">
						<col style="width:7%;">
						<col style="width:22%;">
					</colgroup>
					<thead><tr>
						<th>${__("Holiday List")}</th>
						<th>${__("Company")}</th>
						<th>${__("From Date")}</th>
						<th>${__("To Date")}</th>
						<th class="hm-col-center">${__("Weekly Off")}</th>
						<th class="hm-col-right">${__("Entries")}</th>
						<th class="hm-col-center">${__("Actions")}</th>
					</tr></thead>
					<tbody>${rows || `<tr><td colspan="7">${hm_empty_state(__("No Holiday Lists found"), __("Create your first Holiday Calendar to get started."), HM_ICONS.calendar)}</td></tr>`}</tbody>
				</table>
			</div>
			<div class="hm-cal-dates-area"></div>
		</div>
	`);

	$content.find(".hm-new-cal").on("click", () => open_create_calendar_dialog(wrapper));
	$content.find(".hm-add-holiday-pick").on("click", () => open_add_holiday_dialog(wrapper, null));
	$content.find(".hm-add-holiday").on("click", function () {
		open_add_holiday_dialog(wrapper, $(this).attr("data-hl"));
	});
	$content.find(".hm-view-cal-dates").on("click", function () {
		load_calendar_dates(wrapper, $(this).attr("data-hl"));
	});

	if (state.selected_calendar) {
		load_calendar_dates(wrapper, state.selected_calendar);
	}
}

function load_calendar_dates(wrapper, holiday_list) {
	wrapper._hm_state.selected_calendar = holiday_list;
	const $area = $(wrapper).find(".hm-cal-dates-area");
	const canWrite = Boolean((wrapper._hm_state.data || {}).can_write_holiday_list);
	$area.html(`<div class="hm-detail-card">${hm_loading_state(__("Loading holiday dates..."))}</div>`);
	if ($area[0]) $area[0].scrollIntoView({ behavior: "smooth", block: "nearest" });

	frappe.call({
		method: "anusharan_hr_custom.holiday_management_api.get_calendar_dates",
		args: { holiday_list },
		callback(r) {
			if (r.exc) return;
			const res = r.message || {};
			const rows = (res.dates || [])
				.map(
					(row) => `<tr>
						<td class="hm-col-nowrap"><b>${safe(row.holiday_date)}</b></td>
						<td class="hm-cell-wrap">${display_text(row.description)}</td>
						<td class="hm-col-center">${row.weekly_off ? hm_badge(__("Yes"), "accent") : hm_badge(__("No"), "neutral")}</td>
						<td class="hm-col-center">${row.is_half_day ? hm_badge(__("Half Day"), "warning") : hm_badge(__("Full Day"), "neutral")}</td>
						${
							canWrite
								? `<td class="hm-col-center hm-col-nowrap">
									<span class="hm-actions">
										<button type="button" class="hm-btn hm-btn--sm hm-edit-hol" data-date="${safe(row.holiday_date)}" data-desc="${display_text(row.description)}" data-wo="${row.weekly_off}" data-hd="${row.is_half_day}">${HM_ICONS.edit}<span>${__("Edit")}</span></button>
										<button type="button" class="hm-btn hm-btn--sm hm-resched-hol" data-date="${safe(row.holiday_date)}" data-desc="${display_text(row.description)}">${HM_ICONS.clock}<span>${__("Reschedule")}</span></button>
										<button type="button" class="hm-btn hm-btn--sm hm-btn--danger-outline hm-cancel-hol" data-date="${safe(row.holiday_date)}" data-desc="${display_text(row.description)}">${HM_ICONS.trash}<span>${__("Cancel")}</span></button>
									</span>
								</td>`
								: ""
						}
					</tr>`
				)
				.join("");

			$area.html(`
				<div class="hm-detail-card">
					<div class="hm-detail-header">
						<h3 class="hm-detail-title">${HM_ICONS.calendar}<span>${safe(res.holiday_list)}${res.company ? ` (${safe(res.company)})` : ""} &mdash; ${safe(res.from_date)} to ${safe(res.to_date)}</span><span class="hm-section-count">${res.total_holidays || 0}</span></h3>
						<button type="button" class="hm-btn hm-btn--sm hm-close-cal-dates">${HM_ICONS.x}<span>${__("Close")}</span></button>
					</div>
					<div class="hm-table-card" style="max-height:420px;">
						<table class="hm-table">
							<colgroup>
								<col style="width:14%;">
								<col style="width:${canWrite ? "32%" : "58%"};">
								<col style="width:12%;">
								<col style="width:13%;">
								${canWrite ? `<col style="width:29%;">` : ""}
							</colgroup>
							<thead><tr>
								<th>${__("Date")}</th>
								<th>${__("Description")}</th>
								<th class="hm-col-center">${__("Weekly Off")}</th>
								<th class="hm-col-center">${__("Day Type")}</th>
								${canWrite ? `<th class="hm-col-center">${__("Manage Holiday")}</th>` : ""}
							</tr></thead>
							<tbody>${rows || `<tr><td colspan="${canWrite ? 5 : 4}">${hm_empty_state(__("No holiday dates yet"), __("Use Add Holiday to populate dates for this calendar."), HM_ICONS.calendar)}</td></tr>`}</tbody>
						</table>
					</div>
				</div>
			`);

			$area.find(".hm-edit-hol").on("click", function () {
				open_holiday_change_dialog(wrapper, holiday_list, "Edit", {
					holiday_date: $(this).attr("data-date"),
					description: $(this).attr("data-desc"),
					weekly_off: cint($(this).attr("data-wo")),
					is_half_day: cint($(this).attr("data-hd")),
				});
			});
			$area.find(".hm-resched-hol").on("click", function () {
				open_holiday_change_dialog(wrapper, holiday_list, "Reschedule", {
					holiday_date: $(this).attr("data-date"),
					description: $(this).attr("data-desc"),
				});
			});
			$area.find(".hm-close-cal-dates").on("click", function () {
				wrapper._hm_state.selected_calendar = null;
				$area.empty();
			});
			$area.find(".hm-cancel-hol").on("click", function () {
				open_holiday_change_dialog(wrapper, holiday_list, "Cancel", {
					holiday_date: $(this).attr("data-date"),
					description: $(this).attr("data-desc"),
				});
			});
			if ($area[0]) $area[0].scrollIntoView({ behavior: "smooth", block: "start" });
		},
	});
}

// =========================================================================
// TAB 2: HOLIDAY CALENDAR RULES
// =========================================================================
function render_rules_tab(wrapper) {
	const data = wrapper._hm_state.data || {};
	const rules = data.rules || [];
	const $content = $(wrapper).find(".hm-content");

	const rows = rules
		.map(
			(r) => `<tr>
				<td class="hm-col-nowrap"><a href="/desk/holiday-calendar-rule/${encodeURIComponent(r.name)}">${safe(r.name)}</a></td>
				<td class="hm-cell-wrap">${safe(r.rule_name || "—")}</td>
				<td class="hm-cell-wrap">${safe(r.company)}</td>
				<td class="hm-cell-wrap">${safe(r.branch || "All Branches")}</td>
				<td class="hm-cell-wrap">${safe(r.department || "All Departments")}</td>
				<td class="hm-cell-wrap">${safe(r.holiday_list)}</td>
				<td class="hm-col-nowrap">
					<div class="hm-date-range">
						<span>${safe(r.effective_from)}</span>
						<span class="hm-date-end">to ${safe(r.effective_to || "Open")}</span>
					</div>
				</td>
				<td class="hm-col-center"><span class="hm-priority" title="${__("Rule specificity priority")}">P${safe(r.scope_priority)}</span></td>
				<td class="hm-col-center">${r.enabled ? hm_badge(__("Active"), "success") : hm_badge(__("Inactive"), "neutral")}</td>
				<td class="hm-col-center hm-col-nowrap">
					<button type="button" class="hm-btn hm-btn--sm hm-view-rule-dates" data-rule="${safe(r.name)}">${HM_ICONS.eye}<span>${__("View Dates")}</span></button>
				</td>
			</tr>`
		)
		.join("");

	$content.html(`
		<div class="hm-panel">
			<div class="hm-section-bar">
				<h2 class="hm-section-title">${HM_ICONS.rules}<span>${__("Holiday Calendar Rules")}</span><span class="hm-section-count">${rules.length}</span></h2>
				<div class="hm-section-actions">
					${data.can_write_rule ? `<button type="button" class="hm-btn hm-btn--primary hm-new-rule">${HM_ICONS.plus}<span>${__("Create Rule")}</span></button>` : ""}
				</div>
			</div>
			<div class="hm-helper-note">
				<b>${__("Priority Hierarchy:")}</b> P4 (${__("Company + Branch + Department")}) &gt; P3 (${__("Company + Branch")}) &gt; P2 (${__("Company + Department")}) &gt; P1 (${__("Company only")})
			</div>
			<div class="hm-table-card hm-table-card--scroll">
				<table class="hm-table hm-table--rules">
					<colgroup>
						<col style="width:105px;">
						<col style="width:120px;">
						<col style="width:125px;">
						<col style="width:115px;">
						<col style="width:110px;">
						<col style="width:120px;">
						<col style="width:125px;">
						<col style="width:74px;">
						<col style="width:104px;">
						<col style="width:142px;">
					</colgroup>
					<thead><tr>
						<th>${__("Rule ID")}</th>
						<th>${__("Rule Name")}</th>
						<th>${__("Company")}</th>
						<th>${__("Branch")}</th>
						<th>${__("Department")}</th>
						<th>${__("Holiday List")}</th>
						<th>${__("Effective Period")}</th>
						<th class="hm-col-center">${__("Priority")}</th>
						<th class="hm-col-center">${__("Status")}</th>
						<th class="hm-col-center">${__("Action")}</th>
					</tr></thead>
					<tbody>${rows || `<tr><td colspan="10">${hm_empty_state(__("No Holiday Calendar Rules found"), __("Create a rule to map a Holiday List to a Company, Branch, or Department."), HM_ICONS.rules)}</td></tr>`}</tbody>
				</table>
			</div>
			<div class="hm-rule-dates-area"></div>
		</div>
	`);

	$content.find(".hm-new-rule").on("click", () => open_create_rule_dialog(wrapper));
	$content.find(".hm-view-rule-dates").on("click", function () {
		load_rule_dates(wrapper, $(this).attr("data-rule"));
	});
}

function load_rule_dates(wrapper, rule_name) {
	const $area = $(wrapper).find(".hm-rule-dates-area");
	$area.html(`<div class="hm-detail-card">${hm_loading_state(__("Resolving rule dates and employees..."))}</div>`);
	if ($area[0]) $area[0].scrollIntoView({ behavior: "smooth", block: "nearest" });

	frappe.call({
		method: "anusharan_hr_custom.holiday_management_api.get_rule_dates",
		args: { rule_name },
		callback(r) {
			if (r.exc) return;
			const res = r.message || {};
			const rule = res.rule || {};
			const dateRows = (res.dates || [])
				.map(
					(d) => `<tr>
						<td class="hm-col-nowrap"><b>${safe(d.holiday_date)}</b></td>
						<td class="hm-cell-wrap">${display_text(d.description)}</td>
						<td class="hm-col-center">${d.weekly_off ? __("Yes") : __("No")}</td>
						<td class="hm-col-center">${d.is_half_day ? __("Half") : __("Full")}</td>
					</tr>`
				)
				.join("");

			const empRows = (res.employees || [])
				.map(
					(e) => `<tr data-assigned="${safe(e.holiday_assigned)}">
						<td class="hm-col-nowrap">${safe(e.employee)}</td>
						<td class="hm-cell-wrap">${safe(e.employee_name)}</td>
						<td class="hm-cell-wrap">${safe(e.branch || "—")}</td>
						<td class="hm-cell-wrap">${safe(e.department || "—")}</td>
						<td class="hm-col-center">${e.holiday_assigned === "YES" ? hm_badge(__("YES"), "success") : hm_badge(__("NO"), "danger")}</td>
					</tr>`
				)
				.join("");

			$area.html(`
				<div class="hm-detail-card">
					<div class="hm-detail-header">
						<h3 class="hm-detail-title">
							${HM_ICONS.rules}
							<span>${safe(rule.name)} &mdash; ${safe(rule.company)} / ${safe(rule.branch)} / ${safe(rule.department)}</span>
							<span class="hm-priority">P${safe(rule.scope_priority)}</span>
						</h3>
						<button type="button" class="hm-btn hm-btn--sm hm-close-rule-dates">${HM_ICONS.x}<span>${__("Close")}</span></button>
					</div>
					<div class="hm-helper-note">${__("Effective Period:")} <b>${safe(rule.effective_from)}</b> &rarr; <b>${safe(rule.effective_to || "Open")}</b> &middot; ${__("Holiday List:")} <b>${safe(rule.holiday_list)}</b></div>
					<div class="row hm-rule-split">
						<div class="col-md-5">
							<h4 class="hm-subhead">${__("Dates in Rule Effective Period")} (${(res.dates || []).length})</h4>
							<div class="hm-table-card" style="max-height:340px;">
								<table class="hm-table" style="min-width:360px;">
									<colgroup>
										<col style="width:28%;">
										<col style="width:42%;">
										<col style="width:15%;">
										<col style="width:15%;">
									</colgroup>
									<thead><tr><th>${__("Date")}</th><th>${__("Description")}</th><th class="hm-col-center">${__("WO")}</th><th class="hm-col-center">${__("Type")}</th></tr></thead>
									<tbody>${dateRows || `<tr><td colspan="4">${hm_empty_state(__("No dates in period"), "", HM_ICONS.calendar)}</td></tr>`}</tbody>
								</table>
							</div>
						</div>
						<div class="col-md-7">
							<h4 class="hm-subhead">
								${__("Resolver-Based Employee Result")} &mdash;
								<span style="color:var(--hm-success);">${__("Assigned")}: ${res.counts.assigned}</span> &middot;
								<span style="color:var(--hm-danger);">${__("Not Assigned")}: ${res.counts.unassigned}</span> &middot;
								${__("Total")}: ${res.counts.total}
							</h4>
							<div class="hm-table-card" style="max-height:340px;">
								<table class="hm-table" style="min-width:520px;">
									<colgroup>
										<col style="width:20%;">
										<col style="width:24%;">
										<col style="width:19%;">
										<col style="width:19%;">
										<col style="width:18%;">
									</colgroup>
									<thead><tr><th>${__("ID")}</th><th>${__("Name")}</th><th>${__("Branch")}</th><th>${__("Department")}</th><th class="hm-col-center">${__("Assigned?")}</th></tr></thead>
									<tbody>${empRows || `<tr><td colspan="5">${hm_empty_state(__("No active employees in this company"), "", HM_ICONS.users)}</td></tr>`}</tbody>
								</table>
							</div>
						</div>
					</div>
				</div>
			`);

			$area.find(".hm-close-rule-dates").on("click", () => $area.empty());
			if ($area[0]) $area[0].scrollIntoView({ behavior: "smooth", block: "start" });
		},
	});
}

// =========================================================================
// TAB 3: EMPLOYEE ASSIGNMENT SUMMARY
// =========================================================================
function render_employees_tab(wrapper) {
	const data = wrapper._hm_state.data || {};
	const employees = data.employees || [];
	const counts = data.counts || { assigned: 0, unassigned: 0, total: 0 };
	const $content = $(wrapper).find(".hm-content");

	const rows = employees
		.map((e) => {
			const searchText = [e.employee, e.employee_name, e.company, e.branch, e.department, e.holiday_list, e.rule]
				.join(" ")
				.toLowerCase();
			return `<tr class="hm-emp-row" data-assigned="${safe(e.holiday_assigned)}" data-search="${safe(searchText)}">
				<td class="hm-col-nowrap"><a href="/desk/employee/${encodeURIComponent(e.employee)}">${safe(e.employee)}</a></td>
				<td class="hm-cell-wrap"><b>${safe(e.employee_name)}</b></td>
				<td class="hm-cell-wrap">${safe(e.company)}</td>
				<td class="hm-cell-wrap">${safe(e.branch || "—")}</td>
				<td class="hm-cell-wrap">${safe(e.department || "—")}</td>
				<td class="hm-col-center">${e.holiday_assigned === "YES" ? hm_badge(__("YES"), "success") : hm_badge(__("NO"), "danger")}</td>
				<td class="hm-cell-wrap">${safe(e.holiday_list || "—")}</td>
				<td class="hm-col-nowrap">${safe(e.rule || "—")}</td>
			</tr>`;
		})
		.join("");

	$content.html(`
		<div class="hm-panel">
			<div class="hm-section-bar">
				<h2 class="hm-section-title">${HM_ICONS.users}<span>${__("Employee Assignment Summary")}</span><span class="hm-section-count hm-count-total">${counts.total}</span></h2>
				<div class="hm-search-wrap">
					${HM_ICONS.search}
					<input type="text" class="hm-input hm-emp-search" aria-label="${__("Search employees")}" placeholder="${__("Search Name, ID, Company, Branch or Dept...")}">
				</div>
			</div>
			<div class="hm-filter-meta" style="margin-bottom:14px;">
				<span class="hm-stat-pill">${__("Assigned")}: <b class="hm-count-assigned" style="color:var(--hm-success);">${counts.assigned}</b></span>
				<span class="hm-stat-pill">${__("Not Assigned")}: <b class="hm-count-unassigned" style="color:var(--hm-danger);">${counts.unassigned}</b></span>
				<span class="hm-stat-pill">${__("Showing")}: <b class="hm-count-showing">${counts.total}</b></span>
			</div>
			<div class="hm-table-card hm-table-card--scroll">
				<table class="hm-table hm-table--wide">
					<colgroup>
						<col style="width:12%;">
						<col style="width:15%;">
						<col style="width:15%;">
						<col style="width:12%;">
						<col style="width:12%;">
						<col style="width:10%;">
						<col style="width:14%;">
						<col style="width:10%;">
					</colgroup>
					<thead><tr>
						<th>${__("Employee ID")}</th>
						<th>${__("Employee Name")}</th>
						<th>${__("Company")}</th>
						<th>${__("Branch")}</th>
						<th>${__("Department")}</th>
						<th class="hm-col-center">${__("Assigned?")}</th>
						<th>${__("Holiday List")}</th>
						<th>${__("Rule")}</th>
					</tr></thead>
					<tbody>${rows || `<tr><td colspan="8">${hm_empty_state(__("No active employees found"), "", HM_ICONS.users)}</td></tr>`}</tbody>
				</table>
			</div>
		</div>
	`);

	$content.find(".hm-emp-search").on("input", function () {
		const q = ($(this).val() || "").trim().toLowerCase();
		let assigned = 0;
		let unassigned = 0;
		let total = 0;

		$content.find(".hm-emp-row").each(function () {
			const hay = ($(this).attr("data-search") || "").toLowerCase();
			const match = !q || hay.includes(q);
			$(this).toggle(match);
			if (match) {
				total += 1;
				if ($(this).attr("data-assigned") === "YES") assigned += 1;
				else unassigned += 1;
			}
		});

		$content.find(".hm-count-assigned").text(q ? assigned : counts.assigned);
		$content.find(".hm-count-unassigned").text(q ? unassigned : counts.unassigned);
		$content.find(".hm-count-showing").text(total);
	});
}

// =========================================================================
// TAB 4: HOLIDAY AUDIT HISTORY
// =========================================================================
function render_audit_tab(wrapper) {
	const $content = $(wrapper).find(".hm-content");
	$content.html(`<div class="hm-panel">${hm_loading_state(__("Loading audit history..."))}</div>`);

	frappe.call({
		method: "anusharan_hr_custom.holiday_management_api.get_holiday_audit_history",
		args: { limit: 100 },
		callback(r) {
			if (r.exc) {
				$content.html(`<div class="hm-panel">${hm_empty_state(__("Unable to load audit history"), "", HM_ICONS.alertUser)}</div>`);
				return;
			}
			const logs = r.message || [];
			const rows = logs
				.map((l) => {
					const searchHay = [l.action, l.user, l.holiday_list, l.company_impact, l.branch_impact, l.reason]
						.join(" ")
						.toLowerCase();
					const notifStatus = l.notification_status || "Not Required";
					return `<tr class="hm-audit-row" data-search="${safe(searchHay)}">
						<td class="hm-col-nowrap hm-cell-muted">${safe(String(l.timestamp || ""))}</td>
						<td class="hm-cell-wrap">${safe(l.user || "—")}</td>
						<td class="hm-cell-wrap"><b>${safe(l.action)}</b></td>
						<td class="hm-cell-wrap">${safe(l.holiday_list || "—")}</td>
						<td class="hm-col-nowrap">${safe(l.previous_date || "—")} &rarr; ${safe(l.new_date || "—")}</td>
						<td class="hm-cell-wrap">${display_text(l.previous_description || "—")} &rarr; ${display_text(l.new_description || "—")}</td>
						<td class="hm-cell-wrap">${safe(l.company_impact || "—")} / ${safe(l.branch_impact || "—")}</td>
						<td class="hm-col-right hm-col-nowrap"><b>${safe(l.affected_employees_count || 0)}</b></td>
						<td class="hm-col-center">${hm_badge(notifStatus, hm_status_tone(notifStatus))}</td>
						<td class="hm-cell-wrap">${safe(l.reason || "—")}</td>
					</tr>`;
				})
				.join("");

			$content.html(`
				<div class="hm-panel">
					<div class="hm-section-bar">
						<h2 class="hm-section-title">${HM_ICONS.shield}<span>${__("Holiday Audit History")}</span><span class="hm-section-count">${logs.length}</span></h2>
						<div class="hm-section-actions">
							<div class="hm-search-wrap" style="max-width:280px;">
								${HM_ICONS.search}
								<input type="text" class="hm-input hm-audit-search" aria-label="${__("Filter audit history")}" placeholder="${__("Search action, user, list...")}">
							</div>
							<a class="hm-btn" href="/desk/holiday-audit-log">${HM_ICONS.external}<span>${__("Full Audit Log")}</span></a>
						</div>
					</div>
					<div class="hm-table-card hm-table-card--scroll">
						<table class="hm-table hm-table--audit">
							<colgroup>
								<col style="width:12%;">
								<col style="width:10%;">
								<col style="width:10%;">
								<col style="width:9%;">
								<col style="width:11%;">
								<col style="width:13%;">
								<col style="width:10%;">
								<col style="width:6%;">
								<col style="width:9%;">
								<col style="width:10%;">
							</colgroup>
							<thead><tr>
								<th>${__("Changed On")}</th>
								<th>${__("Changed By")}</th>
								<th>${__("Action")}</th>
								<th>${__("Holiday List")}</th>
								<th>${__("Date Change")}</th>
								<th>${__("Description Change")}</th>
								<th>${__("Company / Branch")}</th>
								<th class="hm-col-right">${__("Affected")}</th>
								<th class="hm-col-center">${__("Notification")}</th>
								<th>${__("Reason")}</th>
							</tr></thead>
							<tbody>${rows || `<tr><td colspan="10">${hm_empty_state(__("No audit logs yet"), __("Changes to Holiday Lists and Rules will appear here."), HM_ICONS.shield)}</td></tr>`}</tbody>
						</table>
					</div>
				</div>
			`);

			$content.find(".hm-audit-search").on("input", function () {
				const q = ($(this).val() || "").trim().toLowerCase();
				$content.find(".hm-audit-row").each(function () {
					const match = !q || ($(this).attr("data-search") || "").includes(q);
					$(this).toggle(match);
				});
			});
		},
	});
}

// =========================================================================
// DIALOGS (Styled with .hm-dialog scope — zero core CSS leakage)
// =========================================================================
function open_create_calendar_dialog(wrapper) {
	const d = new frappe.ui.Dialog({
		title: __("Create Holiday Calendar"),
		fields: [
			{ fieldname: "calendar_name", fieldtype: "Data", label: __("Calendar Name"), reqd: 1 },
			{
				fieldname: "company",
				fieldtype: "Link",
				label: __("Company"),
				options: "Company",
				reqd: 1,
				get_query: () => ({ filters: { is_group: 0 } }),
			},
			{ fieldname: "cb_dates", fieldtype: "Section Break", label: __("Calendar Period") },
			{ fieldname: "from_date", fieldtype: "Date", label: __("From Date"), reqd: 1 },
			{ fieldname: "cb_1", fieldtype: "Column Break" },
			{ fieldname: "to_date", fieldtype: "Date", label: __("To Date"), reqd: 1 },
			{ fieldname: "sb_wo", fieldtype: "Section Break", label: __("Weekly Off Options") },
			{
				fieldname: "weekly_off",
				fieldtype: "Select",
				label: __("Weekly Off"),
				options: "\nSunday\nMonday\nTuesday\nWednesday\nThursday\nFriday\nSaturday",
				default: "Sunday",
			},
			{ fieldname: "generate_weekly_offs", fieldtype: "Check", label: __("Generate Weekly Off Dates"), default: 1 },
		],
		primary_action_label: __("Create Calendar"),
		primary_action(vals) {
			frappe.call({
				method: "anusharan_hr_custom.holiday_management_api.create_holiday_calendar",
				args: vals,
				freeze: true,
				callback(r) {
					if (!r.exc) {
						d.hide();
						frappe.show_alert({ message: __("Created Holiday List {0}.", [r.message.name]), indicator: "green" });
						load_dashboard(wrapper);
					}
				},
			});
		},
	});
	hm_style_dialog(d);
	d.show();
}

function open_add_holiday_dialog(wrapper, preselected_hl) {
	const lists = ((wrapper._hm_state.data || {}).holiday_lists || []).map((x) => x.name);
	const d = new frappe.ui.Dialog({
		title: __("Add Holiday"),
		fields: [
			{ fieldname: "holiday_list", fieldtype: "Select", label: __("Holiday List"), options: lists.join("\n"), default: preselected_hl || lists[0], reqd: 1 },
			{ fieldname: "sb_dates", fieldtype: "Section Break", label: __("Holiday Date") },
			{ fieldname: "from_date", fieldtype: "Date", label: __("From Date"), reqd: 1 },
			{ fieldname: "cb_1", fieldtype: "Column Break" },
			{ fieldname: "to_date", fieldtype: "Date", label: __("To Date (Optional Range End)") },
			{ fieldname: "sb_details", fieldtype: "Section Break", label: __("Details") },
			{ fieldname: "description", fieldtype: "Small Text", label: __("Description"), reqd: 1 },
			{ fieldname: "weekly_off", fieldtype: "Check", label: __("Weekly Off"), default: 0 },
			{ fieldname: "is_half_day", fieldtype: "Check", label: __("Half Day"), default: 0 },
		],
		primary_action_label: __("Add Holiday"),
		primary_action(vals) {
			frappe.call({
				method: "anusharan_hr_custom.holiday_management_api.add_holiday",
				args: vals,
				freeze: true,
				callback(r) {
					if (!r.exc) {
						d.hide();
						wrapper._hm_state.selected_calendar = vals.holiday_list;
						frappe.show_alert({ message: __("Added {0} holiday row(s).", [r.message.count]), indicator: "green" });
						load_dashboard(wrapper);
					}
				},
			});
		},
	});
	hm_style_dialog(d);
	d.show();
}

function open_create_rule_dialog(wrapper) {
	const d = new frappe.ui.Dialog({
		title: __("Create Holiday Calendar Rule"),
		size: "large",
		fields: [
			{ fieldname: "sb_scope", fieldtype: "Section Break", label: __("Organizational Scope") },
			{ fieldname: "rule_name", fieldtype: "Data", label: __("Rule Name") },
			{ fieldname: "company", fieldtype: "Link", label: __("Company"), options: "Company", reqd: 1 },
			{ fieldname: "cb_1", fieldtype: "Column Break" },
			{
				fieldname: "branch_applicability",
				fieldtype: "Select",
				label: __("Branch Applicability"),
				options: "All Branches\nSpecific Branch",
				default: "All Branches",
				reqd: 1,
			},
			{
				fieldname: "branch",
				fieldtype: "Link",
				label: __("Branch"),
				options: "Branch",
				depends_on: "eval:doc.branch_applicability == 'Specific Branch'",
			},
			{ fieldname: "department", fieldtype: "Link", label: __("Department (Optional)"), options: "Department" },
			{ fieldname: "sb_cal", fieldtype: "Section Break", label: __("Calendar & Validity Period") },
			{ fieldname: "holiday_list", fieldtype: "Link", label: __("Holiday Calendar to Assign"), options: "Holiday List", reqd: 1 },
			{ fieldname: "effective_from", fieldtype: "Date", label: __("Effective From"), reqd: 1 },
			{ fieldname: "cb_2", fieldtype: "Column Break" },
			{ fieldname: "effective_to", fieldtype: "Date", label: __("Effective To") },
			{ fieldname: "enabled", fieldtype: "Check", label: __("Active"), default: 1 },
			{ fieldname: "sb_notes", fieldtype: "Section Break", label: __("Notes") },
			{ fieldname: "notes", fieldtype: "Small Text", label: __("Notes") },
		],
		primary_action_label: __("Create Rule"),
		primary_action(vals) {
			frappe.call({
				method: "anusharan_hr_custom.holiday_management_api.create_holiday_rule",
				args: vals,
				freeze: true,
				callback(r) {
					if (!r.exc) {
						d.hide();
						frappe.show_alert({ message: __("Created rule {0}.", [r.message.name]), indicator: "green" });
						load_dashboard(wrapper);
					}
				},
			});
		},
	});
	hm_style_dialog(d);
	d.show();
}

function open_holiday_change_dialog(wrapper, holiday_list, action, row) {
	const fields = [
		{ fieldname: "info", fieldtype: "HTML", options: `<div class="text-muted" style="margin-bottom:10px;font-size:14px;"><b>${safe(holiday_list)}</b> &mdash; ${safe(action)} holiday on <b>${safe(row.holiday_date)}</b> (${safe(row.description)})</div>` },
	];
	if (action === "Reschedule") {
		fields.push({ fieldname: "new_date", fieldtype: "Date", label: __("New Holiday Date"), reqd: 1 });
		fields.push({ fieldname: "new_description", fieldtype: "Small Text", label: __("Description"), default: row.description });
	} else if (action === "Edit") {
		fields.push({ fieldname: "new_description", fieldtype: "Small Text", label: __("Updated Description"), default: row.description, reqd: 1 });
		fields.push({ fieldname: "new_weekly_off", fieldtype: "Check", label: __("Weekly Off"), default: row.weekly_off || 0 });
		fields.push({ fieldname: "new_is_half_day", fieldtype: "Check", label: __("Half Day"), default: row.is_half_day || 0 });
	}
	fields.push(
		{ fieldname: "reason", fieldtype: "Small Text", label: __("Reason for Change"), reqd: 1 },
		{ fieldname: "impact_html", fieldtype: "HTML" }
	);

	const d = new frappe.ui.Dialog({
		title: __("{0} Holiday", [action]),
		size: "large",
		fields,
		secondary_action_label: __("Preview Impact"),
		secondary_action() {
			const vals = d.get_values(true);
			frappe.call({
				method: "anusharan_hr_custom.holiday_management_api.preview_holiday_change_impact",
				args: {
					holiday_list,
					action,
					holiday_date: row.holiday_date,
					new_date: vals.new_date,
					new_description: vals.new_description,
					new_weekly_off: vals.new_weekly_off,
					new_is_half_day: vals.new_is_half_day,
				},
				callback(r) {
					if (!r.message) return;
					const im = r.message;
					const empRows = (im.affected_employees || [])
						.map(
							(e) => `<tr>
								<td>${safe(e.employee)}</td>
								<td>${safe(e.employee_name)}</td>
								<td>${safe(e.company)}</td>
								<td>${safe(e.branch || "—")}</td>
								<td>${safe(e.rule)}</td>
								<td>${safe(e.notification_channel)}</td>
							</tr>`
						)
						.join("");
					d.fields_dict.impact_html.$wrapper.html(`
						<div class="hm-impact-banner">
							<b>Affected Employees:</b> ${im.affected_employees_count}
							(${im.without_user_account_count} without ERPNext User account — still listed below)<br>
							<b>Companies:</b> ${safe((im.companies || []).join(", ") || "None")} |
							<b>Branches:</b> ${safe((im.branches || []).join(", ") || "None")}<br>
							<b>Submitted Attendance Overlaps:</b> ${im.overlaps.attendance} |
							<b>Submitted Leave Overlaps:</b> ${im.overlaps.leave_application}
							${action === "Cancel" ? `<br><b>Note:</b> Cancelling turns ${safe(row.holiday_date)} into a normal working day. Historical Attendance/Leave records are preserved and overtime is handled separately.` : ""}
						</div>
						<div style="max-height:240px;overflow:auto;">
							<table class="hm-impact-table">
								<thead><tr><th>ID</th><th>Name</th><th>Company</th><th>Branch</th><th>Rule</th><th>Notification Channel</th></tr></thead>
								<tbody>${empRows || `<tr><td colspan="6" class="text-muted text-center">No active employees affected.</td></tr>`}</tbody>
							</table>
						</div>
					`);
				},
			});
		},
		primary_action_label: __("Confirm & {0}", [action]),
		primary_action(vals) {
			const methodMap = {
				Edit: "anusharan_hr_custom.holiday_management_api.edit_holiday",
				Reschedule: "anusharan_hr_custom.holiday_management_api.reschedule_holiday",
				Cancel: "anusharan_hr_custom.holiday_management_api.cancel_holiday",
			};
			frappe.call({
				method: methodMap[action],
				args: Object.assign({ holiday_list, holiday_date: row.holiday_date }, vals),
				freeze: true,
				callback(r) {
					if (!r.exc && r.message) {
						d.hide();
						frappe.show_alert({
							message: __("{0} complete. Affected employees: {1}", [
								action,
								r.message.affected_employees_count,
							]),
							indicator: "green",
						});
						load_calendar_dates(wrapper, holiday_list);
					}
				},
			});
		},
	});
	hm_style_dialog(d);
	if (action === "Cancel" && d.$wrapper) {
		d.$wrapper.find(".modal-footer .btn-primary").css({
			background: "#8f2634",
			"border-color": "#8f2634",
		});
	}
	d.show();
}
