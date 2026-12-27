/* =========================================
   THOLABUL ILMI V2
   MODUL ABSENSI
   SUPABASE CRUD
   ADMIN + GURU + ORANG TUA
========================================= */

window.Absensi = {

  schedules: [],
  groups: [],
  students: [],
  records: [],
  selectedSchedule: null,
  selectedGroupId: null,
  selectedDate: "",
  manualEnabled: false,
  manualMode: false,
  loading: false,
  saving: false,
  summaryPeriod: "30",
  summaryGroupId: "all",
  summaryRows: [],
  recordedScheduleIds: new Set(),

  statuses: [
    { value: "hadir", label: "Hadir", color: "#dcfce7", text: "#15803d" },
    { value: "izin", label: "Izin", color: "#dbeafe", text: "#1d4ed8" },
    { value: "sakit", label: "Sakit", color: "#fef3c7", text: "#b45309" },
    { value: "alpa", label: "Alpa", color: "#fee2e2", text: "#b91c1c" }
  ],

  today() {
    const d = new Date();
    const offset = d.getTimezoneOffset();
    return new Date(d.getTime() - offset * 60000)
      .toISOString().slice(0, 10);
  },

  formatLongDate(dateStr) {
    const d = new Date((dateStr || this.today()) + "T12:00:00");
    if (Number.isNaN(d.getTime())) return dateStr || "";
    return new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(d);
  },

  formatTimeShort(timeStr) {
    if (!timeStr) return "--.--";
    const parts = String(timeStr).split(":");
    if (parts.length < 2) return String(timeStr);
    return `${parts[0].padStart(2, "0")}.${parts[1].padStart(2, "0")}`;
  },

  timeToMinutes(timeStr) {
    if (!timeStr) return null;
    const parts = String(timeStr).split(":");
    if (parts.length < 2) return null;
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
  },

  getWeekDates(centerDate) {
    const base = new Date((centerDate || this.today()) + "T12:00:00");
    if (Number.isNaN(base.getTime())) return [];
    const daysShort = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
    const result = [];
    for (let offset = -3; offset <= 3; offset++) {
      const d = new Date(base);
      d.setDate(base.getDate() + offset);
      const iso = [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0")
      ].join("-");
      result.push({
        iso,
        dayName: daysShort[d.getDay()],
        dayNum: d.getDate()
      });
    }
    return result;
  },

  getOverlappingScheduleIds() {
    const ids = new Set();
    const list = this.schedules || [];
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const aStart = this.timeToMinutes(a.start_time);
      const aEnd = this.timeToMinutes(a.end_time);
      if (aStart === null || aEnd === null || aEnd <= aStart) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const bStart = this.timeToMinutes(b.start_time);
        const bEnd = this.timeToMinutes(b.end_time);
        if (bStart === null || bEnd === null || bEnd <= bStart) continue;
        if (aStart < bEnd && bStart < aEnd) {
          ids.add(a.id);
          ids.add(b.id);
        }
      }
    }
    return ids;
  },

  getScheduleStatus(schedule) {
    if (this.recordedScheduleIds.has(schedule.id)) {
      return { label: "Sudah diabsen", cls: "done" };
    }
    const todayStr = this.today();
    if (this.selectedDate < todayStr) {
      return { label: "Selesai", cls: "neutral" };
    }
    if (this.selectedDate > todayStr) {
      return { label: "Belum mulai", cls: "neutral" };
    }
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const startMin = this.timeToMinutes(schedule.start_time);
    const endMin = this.timeToMinutes(schedule.end_time);
    if (startMin !== null && nowMin < startMin) {
      return { label: "Belum mulai", cls: "neutral" };
    }
    if (endMin !== null && nowMin > endMin) {
      return { label: "Selesai", cls: "neutral" };
    }
    return { label: "Berlangsung", cls: "live" };
  },

  openDatePicker() {
    const input = document.getElementById("ti-att-date-picker");
    if (!input) return;
    if (typeof input.showPicker === "function") {
      try {
        input.showPicker();
        return;
      } catch (_) {
        // Fallback click
      }
    }
    input.click();
  },

  updateHeaderMeta() {
    const sub = document.getElementById("ti-attendance-subtitle");
    if (sub && !this.isParent()) {
      sub.textContent = this.formatLongDate(this.selectedDate);
    }
    const picker = document.getElementById("ti-att-date-picker");
    if (picker && picker.value !== this.selectedDate) {
      picker.value = this.selectedDate;
    }
  },

  escape(value) {
    return App.escapeHTML(value);
  },

  isAdmin() {
    return App.currentUser?.role === "admin";
  },

  isTeacher() {
    return ["teacher", "guru"].includes(App.currentUser?.role);
  },

  isParent() {
    return ["parent", "wali"].includes(App.currentUser?.role);
  },

  async render() {
    const container = document.getElementById("app-content");
    if (!container) return;

    this.selectedDate = this.selectedDate || this.today();
    this.selectedSchedule = null;
    this.selectedGroupId = null;
    this.manualMode = false;
    this.students = [];
    this.records = [];
    this.recordedScheduleIds = new Set();

    const isWali = this.isParent();

    container.innerHTML = `
      <div class="ti-attendance">
        <div class="ti-attendance-heading">
          <div class="ti-att-title-wrap">
            <h2>Absensi</h2>
            <p id="ti-attendance-subtitle">${
              isWali
                ? "Pantau riwayat kehadiran anak Anda."
                : this.escape(this.formatLongDate(this.selectedDate))
            }</p>
          </div>
          ${
            isWali
              ? `<div class="ti-attendance-heading-icon">
                  <i data-lucide="calendar-check"></i>
                </div>`
              : `<div class="ti-att-picker-wrap">
                  <button type="button" class="ti-att-date-btn" onclick="Absensi.openDatePicker()">
                    Pilih tanggal
                  </button>
                  <input
                    id="ti-att-date-picker"
                    class="ti-att-date-hidden"
                    type="date"
                    aria-label="Pilih tanggal absensi"
                    value="${this.escape(this.selectedDate)}"
                    onchange="Absensi.changeDate(this.value)">
                </div>`
          }
        </div>
        <div id="ti-attendance-content">
          <div class="ti-attendance-loading">
            <i data-lucide="loader-circle"></i>
            Memuat data absensi...
          </div>
        </div>
      </div>
    `;

    this.ensureStyles();
    App.refreshIcons();

    if (!window.db) {
      this.showError("Koneksi database tidak tersedia.");
      return;
    }

    if (isWali) {
      await this.loadParentHistory();
      return;
    }

    if (!this.isAdmin() && !this.isTeacher()) {
      this.showError("Akun Anda tidak memiliki akses ke fitur Absensi.");
      return;
    }

    await this.loadSettings();
    await this.loadGroups();
    await this.loadSchedules();
    this.renderMain();
  },

  ensureStyles() {
    if (document.getElementById("ti-attendance-styles")) return;

    const style = document.createElement("style");
    style.id = "ti-attendance-styles";

    style.textContent = `
      .ti-attendance {
        max-width:760px;
        margin:0 auto;
        padding:8px 0 35px;
        color:var(--ti-ink);
      }

      .ti-attendance-heading {
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:12px;
        margin-bottom:14px;
      }

      .ti-att-title-wrap {
        min-width:0;
      }

      .ti-attendance-heading h2 {
        margin:0;
        font-size:26px;
        font-weight:800;
        letter-spacing:-.6px;
        line-height:1.15;
        color:var(--ti-ink);
      }

      .ti-attendance-heading p {
        margin:4px 0 0;
        color:var(--ti-sub);
        font-size:12.5px;
        font-weight:500;
        white-space:nowrap;
        overflow:hidden;
        text-overflow:ellipsis;
      }

      .ti-att-picker-wrap {
        position:relative;
        flex-shrink:0;
      }

      .ti-att-date-btn {
        min-height:38px;
        padding:0 14px;
        border:1px solid var(--ti-line);
        border-radius:12px;
        background:var(--ti-surface);
        color:var(--ti-blue);
        font-family:inherit;
        font-size:12.5px;
        font-weight:700;
        box-shadow:var(--ti-card-shadow);
        cursor:pointer;
        white-space:nowrap;
      }

      .ti-att-date-hidden {
        position:absolute;
        inset:0;
        width:100%;
        height:100%;
        opacity:0;
        pointer-events:none;
        border:0;
      }

      .ti-attendance-heading-icon {
        width:44px;
        height:44px;
        flex-shrink:0;
        display:grid;
        place-items:center;
        border-radius:14px;
        background:var(--ti-blue-soft);
        color:var(--ti-blue);
      }

      /* 7-DAY HORIZONTAL STRIP */
      .ti-att-week {
        display:grid;
        grid-template-columns:repeat(7, minmax(0, 1fr));
        gap:7px;
        margin:12px 0 18px;
      }

      .ti-att-day {
        position:relative;
        display:flex;
        flex-direction:column;
        align-items:center;
        justify-content:center;
        gap:3px;
        min-height:60px;
        padding:8px 2px;
        border:1px solid var(--ti-line);
        border-radius:14px;
        background:var(--ti-surface);
        color:var(--ti-ink);
        font-family:inherit;
        box-shadow:0 3px 10px rgba(23,39,68,.035);
        cursor:pointer;
      }

      .ti-att-day span {
        font-size:10.5px;
        font-weight:600;
        color:var(--ti-muted);
      }

      .ti-att-day strong {
        font-size:16px;
        font-weight:800;
        line-height:1.1;
        color:var(--ti-ink);
      }

      .ti-att-day.is-today:not(.active)::after {
        content:"";
        position:absolute;
        bottom:5px;
        width:4px;
        height:4px;
        border-radius:50%;
        background:var(--ti-blue);
      }

      .ti-att-day.active {
        border-color:var(--ti-blue);
        background:var(--ti-blue);
        color:#fff;
        box-shadow:0 6px 16px rgba(29,99,237,.28);
      }

      .ti-att-day.active span,
      .ti-att-day.active strong {
        color:#fff;
      }

      /* SECTION SUMMARY ROW */
      .ti-att-section-row {
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:10px;
        margin:0 2px 10px;
      }

      .ti-att-section-row strong {
        font-size:13.5px;
        font-weight:800;
        color:var(--ti-ink);
      }

      .ti-att-section-row span {
        font-size:12px;
        font-weight:500;
        color:var(--ti-sub);
      }

      /* MINIMALIST SESSION LIST (FLAT ON CANVAS) */
      .ti-att-session-list {
        display:flex;
        flex-direction:column;
        gap:11px;
        margin-bottom:14px;
      }

      .ti-att-session-card {
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:12px;
        padding:15px 15px 15px 16px;
        border:1px solid var(--ti-line);
        border-radius:var(--ti-radius-card);
        background:var(--ti-surface);
        box-shadow:var(--ti-card-shadow);
      }

      .ti-att-session-info {
        min-width:0;
        flex:1;
      }

      .ti-att-session-info strong {
        display:block;
        font-size:15px;
        font-weight:800;
        letter-spacing:-.2px;
        color:var(--ti-ink);
        overflow-wrap:anywhere;
      }

      .ti-att-session-meta {
        margin-top:3px;
        font-size:12.5px;
        font-weight:500;
        color:var(--ti-sub);
      }

      .ti-att-chips {
        display:flex;
        flex-wrap:wrap;
        gap:6px;
        margin-top:8px;
      }

      .ti-att-chip {
        display:inline-flex;
        align-items:center;
        padding:3px 9px;
        border-radius:var(--ti-radius-pill);
        font-size:10.5px;
        font-weight:700;
        line-height:1.35;
      }

      .ti-att-chip.neutral {
        background:var(--ti-line-soft);
        color:var(--ti-sub);
      }

      .ti-att-chip.live {
        background:var(--ti-blue-soft);
        color:var(--ti-blue);
      }

      .ti-att-chip.done {
        background:var(--ti-success-soft);
        color:var(--ti-success);
      }

      .ti-att-chip.warn {
        background:var(--ti-warning-soft);
        color:var(--ti-warning);
      }

      .ti-att-action-btn {
        min-width:82px;
        min-height:42px;
        flex-shrink:0;
        padding:0 16px;
        border:0;
        border-radius:12px;
        background:var(--ti-blue);
        color:#fff;
        font-family:inherit;
        font-size:13px;
        font-weight:700;
        box-shadow:var(--ti-btn-shadow);
        cursor:pointer;
      }

      .ti-att-action-btn.is-done {
        background:var(--ti-blue-soft);
        color:var(--ti-blue);
        box-shadow:none;
      }

      /* DASHED MANUAL BUTTON */
      .ti-att-manual-btn {
        display:flex;
        align-items:center;
        justify-content:center;
        gap:7px;
        width:100%;
        min-height:48px;
        padding:12px 16px;
        border:1.5px dashed #B9C8DF;
        border-radius:15px;
        background:rgba(255,255,255,.55);
        color:var(--ti-ink);
        font-family:inherit;
        font-size:13px;
        font-weight:700;
        cursor:pointer;
      }

      /* COMPACT ADMIN SWITCH BAR */
      .ti-att-admin-bar {
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:12px;
        margin-top:12px;
        padding:11px 14px;
        border:1px solid var(--ti-line);
        border-radius:14px;
        background:rgba(255,255,255,.78);
      }

      .ti-att-admin-bar strong {
        display:block;
        font-size:12px;
        font-weight:700;
        color:var(--ti-ink);
      }

      .ti-att-admin-bar small {
        display:block;
        margin-top:2px;
        font-size:10.5px;
        color:var(--ti-muted);
      }

      .ti-attendance-card {
        margin-bottom:14px;
        padding:17px;
        border:1px solid var(--ti-line);
        border-radius:var(--ti-radius-card);
        background:var(--ti-surface);
        box-shadow:var(--ti-card-shadow);
      }

      .ti-attendance-card h3 {
        margin:0 0 12px;
        font-size:14px;
        font-weight:800;
      }

      .ti-attendance-muted {
        color:var(--ti-muted);
        font-size:11.5px;
        line-height:1.65;
      }

      .ti-attendance-label {
        display:block;
        margin:0 0 7px;
        color:var(--ti-sub);
        font-size:11px;
        font-weight:700;
      }

      .ti-attendance-input {
        width:100%;
        min-height:44px;
        box-sizing:border-box;
        padding:10px 12px;
        border:1px solid var(--ti-line);
        border-radius:var(--ti-radius-input);
        background:var(--ti-surface);
        color:var(--ti-ink);
        font-family:inherit;
        font-size:12.5px;
        outline:none;
      }

      .ti-attendance-input:focus {
        border-color:var(--ti-blue);
        box-shadow:0 0 0 3px rgba(29,99,237,.12);
      }

      .ti-attendance-field {
        margin-bottom:14px;
      }

      .ti-attendance-schedule {
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:12px;
        width:100%;
        margin-top:9px;
        padding:13px;
        border:1px solid var(--ti-line);
        border-radius:12px;
        background:#fff;
        color:var(--ti-ink);
        text-align:left;
        font-family:inherit;
        cursor:pointer;
      }

      .ti-attendance-schedule.active {
        border-color:var(--ti-blue);
        background:var(--ti-bg);
      }

      .ti-attendance-schedule strong {
        display:block;
        font-size:12px;
      }

      .ti-attendance-schedule small {
        display:block;
        margin-top:5px;
        color:var(--ti-muted);
        font-size:10px;
      }

      .ti-attendance-button {
        display:flex;
        align-items:center;
        justify-content:center;
        gap:8px;
        width:100%;
        min-height:45px;
        padding:11px 15px;
        border:0;
        border-radius:var(--ti-radius-button);
        background:var(--ti-blue);
        color:#fff;
        font-family:inherit;
        font-size:12.5px;
        font-weight:700;
        box-shadow:var(--ti-btn-shadow);
        cursor:pointer;
      }

      .ti-attendance-button:disabled {
        opacity:.55;
        cursor:not-allowed;
      }

      .ti-attendance-button.secondary {
        margin-top:10px;
        border:1px solid var(--ti-line);
        background:var(--ti-surface-soft);
        color:var(--ti-sub);
        box-shadow:none;
      }

      .ti-attendance-student {
        padding:13px 0;
        border-bottom:1px solid var(--ti-line-soft);
      }

      .ti-attendance-student:last-child {
        border-bottom:0;
      }

      .ti-attendance-student-top {
        display:flex;
        align-items:center;
        gap:10px;
        margin-bottom:11px;
      }

      .ti-attendance-avatar {
        width:35px;
        height:35px;
        flex-shrink:0;
        display:grid;
        place-items:center;
        border-radius:11px;
        background:var(--ti-blue-soft);
        color:var(--ti-blue);
        font-size:12px;
        font-weight:800;
      }

      .ti-attendance-student-info {
        min-width:0;
        flex:1;
      }

      .ti-attendance-student-info strong {
        display:block;
        font-size:12.5px;
        overflow-wrap:anywhere;
      }

      .ti-attendance-student-info small {
        display:block;
        margin-top:4px;
        color:var(--ti-muted);
        font-size:10.5px;
      }

      .ti-attendance-statuses {
        display:grid;
        grid-template-columns:repeat(4,minmax(0,1fr));
        gap:6px;
      }

      .ti-attendance-status {
        min-height:36px;
        padding:7px 3px;
        border:1px solid var(--ti-line);
        border-radius:10px;
        background:#fff;
        color:var(--ti-sub);
        font-family:inherit;
        font-size:11px;
        font-weight:700;
        cursor:pointer;
      }

      .ti-attendance-status.selected {
        border-color:var(--ti-blue);
        background:var(--ti-blue-soft);
        color:var(--ti-blue);
      }

      .ti-attendance-note {
        width:100%;
        box-sizing:border-box;
        margin-top:9px;
        padding:9px 11px;
        border:1px solid var(--ti-line);
        border-radius:10px;
        font-family:inherit;
        font-size:11.5px;
        outline:none;
      }

      .ti-attendance-note:focus {
        border-color:var(--ti-blue);
      }

      .ti-attendance-empty {
        padding:24px 14px;
        text-align:center;
        color:var(--ti-muted);
        font-size:12px;
        line-height:1.7;
        border:1px dashed var(--ti-line);
        border-radius:var(--ti-radius-card);
        background:rgba(255,255,255,.55);
      }

      .ti-attendance-switch {
        width:44px;
        height:25px;
        flex-shrink:0;
        position:relative;
        border:0;
        border-radius:20px;
        background:#cbd3df;
        cursor:pointer;
      }

      .ti-attendance-switch::after {
        content:"";
        position:absolute;
        top:3px;
        left:3px;
        width:19px;
        height:19px;
        border-radius:50%;
        background:#fff;
        transition:transform .2s;
      }

      .ti-attendance-switch.on {
        background:var(--ti-blue);
      }

      .ti-attendance-switch.on::after {
        transform:translateX(19px);
      }

      .ti-attendance-badge {
        display:inline-block;
        padding:4px 8px;
        border-radius:7px;
        background:var(--ti-blue-soft);
        color:var(--ti-blue);
        font-size:10px;
        font-weight:700;
      }

      .ti-attendance-history-row {
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:10px;
        padding:12px 0;
        border-bottom:1px solid var(--ti-line-soft);
      }

      .ti-attendance-history-row:last-child {
        border-bottom:0;
      }

      .ti-attendance-loading {
        display:flex;
        align-items:center;
        justify-content:center;
        gap:9px;
        padding:30px 10px;
        color:var(--ti-muted);
        font-size:12px;
      }

      /* UNIFIED SEGMENTED CONTROL TABS */
      .ti-attendance-tabs {
        display:grid;
        grid-template-columns:1fr 1fr;
        gap:4px;
        padding:4px;
        margin-bottom:14px;
        border-radius:14px;
        background:rgba(216,227,246,.72);
      }

      .ti-attendance-tab {
        min-height:38px;
        padding:8px 10px;
        border:0;
        border-radius:11px;
        background:transparent;
        color:var(--ti-sub);
        font-family:inherit;
        font-size:12.5px;
        font-weight:700;
        cursor:pointer;
      }

      .ti-attendance-tab.active {
        background:var(--ti-surface);
        color:var(--ti-blue);
        box-shadow:0 2px 8px rgba(23,39,68,.08);
      }

      .ti-summary-overview {
        margin-bottom:12px;
        padding:14px;
        border-radius:13px;
        background:var(--ti-bg);
      }
      .ti-summary-overview strong {
        display:block;
        color:var(--ti-blue-dark);
        font-size:20px;
        font-weight:800;
      }
      .ti-summary-overview small {
        display:block;
        margin-top:4px;
        color:var(--ti-sub);
        font-size:10.5px;
      }
      .ti-summary-table-wrap {
        width:100%;
        border:1px solid var(--ti-line);
        border-radius:14px;
        overflow:hidden;
        background:var(--ti-surface);
      }
      .ti-summary-table {
        width:100%;
        table-layout:fixed;
        border-collapse:collapse;
        font-size:11.5px;
        text-align:center;
      }
      .ti-summary-table th {
        padding:10px 3px;
        background:#edf3ff;
        color:var(--ti-sub);
        font-size:10.5px;
        font-weight:800;
        border-bottom:1px solid var(--ti-line);
      }
      .ti-summary-table th.is-h { color:#15803d; }
      .ti-summary-table th.is-i { color:#1d4ed8; }
      .ti-summary-table th.is-s { color:#b45309; }
      .ti-summary-table th.is-a { color:#b91c1c; }

      .ti-summary-table tbody tr {
        background:#ffffff;
      }
      .ti-summary-table tbody tr:nth-child(even) {
        background:#f4f8ff;
      }
      .ti-summary-table td {
        padding:10px 3px;
        border-bottom:1px solid var(--ti-line-soft);
        color:var(--ti-sub);
        vertical-align:middle;
      }
      .ti-summary-table tbody tr:last-child td {
        border-bottom:0;
      }
      .ti-summary-table th:first-child,
      .ti-summary-table td:first-child {
        width:auto;
        text-align:left;
        padding:10px 6px 10px 10px;
        white-space:normal;
        word-break:break-word;
        line-height:1.35;
      }
      .ti-summary-table th:nth-child(2),
      .ti-summary-table td:nth-child(2),
      .ti-summary-table th:nth-child(3),
      .ti-summary-table td:nth-child(3),
      .ti-summary-table th:nth-child(4),
      .ti-summary-table td:nth-child(4),
      .ti-summary-table th:nth-child(5),
      .ti-summary-table td:nth-child(5) {
        width:29px;
      }
      .ti-summary-table th:nth-child(6),
      .ti-summary-table td:nth-child(6) {
        width:44px;
        padding-right:10px;
        text-align:right;
      }
      .ti-summary-table td:first-child strong {
        display:block;
        color:var(--ti-ink);
        font-size:11.5px;
        font-weight:700;
      }
      .ti-sum-badge {
        display:inline-flex;
        align-items:center;
        justify-content:center;
        min-width:22px;
        height:22px;
        padding:0 4px;
        border-radius:7px;
        font-size:11px;
        font-weight:800;
      }
      .ti-sum-badge.hadir { background:#dcfce7; color:#15803d; }
      .ti-sum-badge.izin  { background:#dbeafe; color:#1d4ed8; }
      .ti-sum-badge.sakit { background:#fef3c7; color:#b45309; }
      .ti-sum-badge.alpa  { background:#fee2e2; color:#b91c1c; }
      .ti-sum-zero {
        color:#cbd5e1;
        font-size:11px;
        font-weight:600;
      }
      .ti-summary-percent {
        font-weight:800;
        font-size:11.5px;
      }
      .ti-summary-percent.high { color:#15803d; }
      .ti-summary-percent.mid  { color:#1d4ed8; }
      .ti-summary-percent.low  { color:#b91c1c; }

      .ti-summary-legend {
        display:flex;
        flex-wrap:wrap;
        gap:8px 12px;
        margin-top:11px;
        font-size:10.5px;
        color:var(--ti-sub);
        font-weight:600;
      }
      .ti-summary-legend-item {
        display:inline-flex;
        align-items:center;
        gap:5px;
      }
      .ti-summary-dot {
        width:9px;
        height:9px;
        border-radius:3px;
        display:inline-block;
      }

      /* ATTENDANCE POPUP MODAL */
      .ti-att-modal-backdrop {
        position:fixed;
        inset:0;
        z-index:1300;
        display:flex;
        align-items:center;
        justify-content:center;
        padding:14px;
        background:rgba(15,32,65,.46);
        backdrop-filter:blur(3px);
        animation:tiAttFadeIn .18s ease-out;
      }
      .ti-att-modal-dialog {
        width:min(520px, 100%);
        max-height:88vh;
        max-height:88dvh;
        display:flex;
        flex-direction:column;
        border:1px solid var(--ti-line);
        border-radius:22px;
        background:var(--ti-surface);
        box-shadow:0 22px 50px rgba(15,32,65,.26);
        overflow:hidden;
        animation:tiAttSlideUp .22s cubic-bezier(.2,.8,.2,1);
      }
      .ti-att-modal-head {
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:12px;
        padding:16px 16px 14px;
        border-bottom:1px solid var(--ti-line-soft);
        background:var(--ti-surface);
        flex-shrink:0;
      }
      .ti-att-modal-head h3 {
        margin:0;
        font-size:16px;
        font-weight:800;
        color:var(--ti-ink);
        line-height:1.25;
      }
      .ti-att-modal-head p {
        margin:4px 0 0;
        font-size:11.5px;
        color:var(--ti-sub);
        font-weight:500;
      }
      .ti-att-modal-close {
        width:34px;
        height:34px;
        flex-shrink:0;
        display:grid;
        place-items:center;
        border:1px solid var(--ti-line);
        border-radius:10px;
        background:var(--ti-surface-soft);
        color:var(--ti-sub);
        cursor:pointer;
      }
      .ti-att-modal-body {
        flex:1;
        overflow-y:auto;
        overscroll-behavior:contain;
        padding:14px 16px;
      }
      .ti-att-modal-foot {
        padding:12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
        border-top:1px solid var(--ti-line-soft);
        background:var(--ti-surface);
        flex-shrink:0;
      }

      .ti-attendance-status.selected[data-status="hadir"] {
        border-color:#86efac;
        background:#dcfce7;
        color:#15803d;
      }
      .ti-attendance-status.selected[data-status="izin"] {
        border-color:#93c5fd;
        background:#dbeafe;
        color:#1d4ed8;
      }
      .ti-attendance-status.selected[data-status="sakit"] {
        border-color:#fcd34d;
        background:#fef3c7;
        color:#b45309;
      }
      .ti-attendance-status.selected[data-status="alpa"] {
        border-color:#fca5a5;
        background:#fee2e2;
        color:#b91c1c;
      }

      @keyframes tiAttFadeIn {
        from { opacity:0; }
        to { opacity:1; }
      }
      @keyframes tiAttSlideUp {
        from { opacity:0; transform:translateY(16px) scale(.98); }
        to { opacity:1; transform:translateY(0) scale(1); }
      }

      @media(max-width:380px) {
        .ti-att-week {
          gap:5px;
        }
        .ti-att-day {
          min-height:54px;
          border-radius:12px;
        }
        .ti-att-day strong {
          font-size:14.5px;
        }
        .ti-att-session-card {
          padding:13px 12px;
        }
        .ti-att-action-btn {
          min-width:74px;
          min-height:38px;
          padding:0 12px;
          font-size:12px;
        }
        .ti-attendance-card {
          padding:14px;
        }
        .ti-attendance-statuses {
          gap:4px;
        }
        .ti-attendance-status {
          font-size:10px;
        }
        .ti-summary-table th:nth-child(2),
        .ti-summary-table td:nth-child(2),
        .ti-summary-table th:nth-child(3),
        .ti-summary-table td:nth-child(3),
        .ti-summary-table th:nth-child(4),
        .ti-summary-table td:nth-child(4),
        .ti-summary-table th:nth-child(5),
        .ti-summary-table td:nth-child(5) {
          width:25px;
        }
        .ti-summary-table th:nth-child(6),
        .ti-summary-table td:nth-child(6) {
          width:40px;
          padding-right:8px;
        }
        .ti-summary-table th:first-child,
        .ti-summary-table td:first-child {
          padding-left:8px;
        }
      }
    `;

    document.head.appendChild(style);
  },

  content() {
    return document.getElementById("ti-attendance-content");
  },

  showError(message) {
    const el = this.content();
    if (!el) return;

    el.innerHTML = `
      <div class="ti-attendance-card">
        <div class="ti-attendance-empty">
          <i data-lucide="alert-circle"></i>
          <p>${this.escape(message)}</p>
        </div>
      </div>
    `;

    App.refreshIcons();
  },

  async loadSettings() {
    this.manualEnabled = false;

    const { data, error } = await window.db
      .from("app_settings")
      .select("setting_value")
      .eq("setting_key", "attendance_without_schedule")
      .maybeSingle();

    if (error) {
      console.error("Pengaturan absensi:", error);
      return;
    }

    this.manualEnabled = data?.setting_value?.enabled === true;
  },

  async loadGroups() {
    const { data, error } = await window.db
      .from("learning_groups")
      .select("id, group_name, is_active")
      .eq("is_active", true)
      .order("group_name");

    if (error) {
      console.error("Gagal memuat kelompok:", error);
      this.groups = [];
      return;
    }

    this.groups = data || [];
  },

  async loadSchedules() {
    const { data, error } = await window.db
      .from("learning_schedules")
      .select(`
        id,
        title,
        activity_type,
        schedule_type,
        participant_mode,
        group_id,
        teacher_id,
        day_of_week,
        session_date,
        start_date,
        end_date,
        start_time,
        end_time,
        is_active,
        notes,
        schedule_series_id,
        learning_groups(id, group_name, is_active)
      `)
      .eq("is_active", true)
      .order("start_time");

    if (error) {
      console.error("Gagal memuat jadwal:", error);
      this.schedules = [];
      return;
    }

    // Jadwal dari kelompok nonaktif tidak boleh dipakai untuk absensi.
    this.schedules = (data || []).filter(schedule =>
      schedule.group_id &&
      schedule.learning_groups?.is_active === true &&
      this.isScheduleOnDate(schedule, this.selectedDate)
    );

    await this.loadRecordedSchedules();
  },

  async loadRecordedSchedules() {
    this.recordedScheduleIds = new Set();
    const ids = (this.schedules || []).map(item => item.id).filter(Boolean);
    if (!ids.length || !window.db) return;

    const { data, error } = await window.db
      .from("attendance_records")
      .select("schedule_id")
      .eq("attendance_date", this.selectedDate)
      .in("schedule_id", ids);

    if (error) {
      console.error("Gagal memeriksa sesi yang sudah diabsen:", error);
      return;
    }

    (data || []).forEach(row => {
      if (row.schedule_id) this.recordedScheduleIds.add(row.schedule_id);
    });
  },

  async checkGroupActive(groupId) {
    if (!groupId) {
      return { active: false, error: null };
    }

    const { data, error } = await window.db
      .from("learning_groups")
      .select("id, group_name, is_active")
      .eq("id", groupId)
      .maybeSingle();

    if (error) {
      console.error("Gagal memeriksa status kelompok:", error);
      return { active: false, error };
    }

    return {
      active: data?.is_active === true,
      error: null,
      group: data || null
    };
  },

  normalizeDay(value) {
    const map = {
      "0": "minggu",
      "1": "senin",
      "2": "selasa",
      "3": "rabu",
      "4": "kamis",
      "5": "jumat",
      "6": "sabtu",
      "sunday": "minggu",
      "monday": "senin",
      "tuesday": "selasa",
      "wednesday": "rabu",
      "thursday": "kamis",
      "friday": "jumat",
      "saturday": "sabtu"
    };

    const key = String(value ?? "").trim().toLowerCase();
    return map[key] || key;
  },

  isScheduleOnDate(schedule, dateValue) {
    const date = new Date(dateValue + "T12:00:00");
    if (Number.isNaN(date.getTime())) return false;

    if (schedule.schedule_type === "one_time") {
      return schedule.session_date === dateValue;
    }

    if (schedule.start_date && dateValue < schedule.start_date) return false;
    if (schedule.end_date && dateValue > schedule.end_date) return false;

    const dayNames = [
      "minggu", "senin", "selasa", "rabu",
      "kamis", "jumat", "sabtu"
    ];

    const currentDay = dayNames[date.getDay()];
    return this.normalizeDay(schedule.day_of_week) === currentDay;
  },

  async changeDate(value) {
    if (!value) return;

    this.closeModal();
    this.selectedDate = value;
    this.selectedSchedule = null;
    this.selectedGroupId = null;
    this.manualMode = false;
    this.students = [];
    this.records = [];
    this.updateHeaderMeta();

    await this.loadSchedules();
    this.renderMain();
  },

  renderMain() {
    const el = this.content();
    if (!el) return;

    this.updateHeaderMeta();

    const todayStr = this.today();
    const weekDays = this.getWeekDates(this.selectedDate);
    const weekStrip = weekDays.map(day => {
      const classes = ["ti-att-day"];
      if (day.iso === this.selectedDate) classes.push("active");
      if (day.iso === todayStr) classes.push("is-today");
      return `
        <button type="button"
          class="${classes.join(" ")}"
          aria-label="${this.escape(this.formatLongDate(day.iso))}"
          aria-pressed="${day.iso === this.selectedDate}"
          onclick="Absensi.changeDate('${day.iso}')">
          <span>${day.dayName}</span>
          <strong>${day.dayNum}</strong>
        </button>
      `;
    }).join("");

    const overlaps = this.getOverlappingScheduleIds();
    const totalSessions = this.schedules.length;
    const doneSessions = this.schedules.filter(s =>
      this.recordedScheduleIds.has(s.id)
    ).length;

    const scheduleCards = this.schedules.map(schedule => {
      const title = schedule.title || "Jadwal Kegiatan";
      const groupName = schedule.learning_groups?.group_name || "";
      const showGroup =
        groupName &&
        groupName.trim().toLowerCase() !== title.trim().toLowerCase();

      const timeRange = `${this.formatTimeShort(schedule.start_time)}${
        schedule.end_time ? " – " + this.formatTimeShort(schedule.end_time) : ""
      }`;

      const status = this.getScheduleStatus(schedule);
      const isDone = status.cls === "done";
      const isOverlap = overlaps.has(schedule.id);

      return `
        <div class="ti-att-session-card">
          <div class="ti-att-session-info">
            <strong>${this.escape(title)}</strong>
            <div class="ti-att-session-meta">
              ${this.escape(timeRange)}${
                showGroup ? " · " + this.escape(groupName) : ""
              }
            </div>
            <div class="ti-att-chips">
              <span class="ti-att-chip ${status.cls}">${status.label}</span>
              ${
                isOverlap
                  ? `<span class="ti-att-chip warn">Jam bentrok</span>`
                  : ""
              }
            </div>
          </div>
          <button type="button"
            class="ti-att-action-btn ${isDone ? "is-done" : ""}"
            onclick="Absensi.openSchedule('${schedule.id}')">
            ${isDone ? "Ubah" : "Absen"}
          </button>
        </div>
      `;
    }).join("");

    const manualAllowed = this.isAdmin() || this.manualEnabled;
    const isToday = this.selectedDate === todayStr;

    el.innerHTML = `
      <div class="ti-attendance-tabs">
        <button type="button" class="ti-attendance-tab active"
          onclick="Absensi.renderMainFromTab()">Absensi</button>
        <button type="button" class="ti-attendance-tab"
          onclick="Absensi.openSummary()">Ringkasan</button>
      </div>

      <div class="ti-att-week" role="group" aria-label="Pilih hari">
        ${weekStrip}
      </div>

      <div class="ti-att-section-row">
        <strong>${totalSessions} sesi${isToday ? " hari ini" : ""}</strong>
        <span>${doneSessions} dari ${totalSessions} sudah diabsen</span>
      </div>

      <div class="ti-att-session-list">
        ${
          scheduleCards ||
          `<div class="ti-attendance-empty">
            Belum ada jadwal aktif pada tanggal ini.
          </div>`
        }
      </div>

      ${
        manualAllowed
          ? `<button type="button" class="ti-att-manual-btn"
              onclick="Absensi.openManual()">
              + Absensi tanpa jadwal
            </button>`
          : `<p class="ti-attendance-muted" style="text-align:center;margin-top:8px;">
              Absensi tanpa jadwal belum diizinkan oleh Admin.
            </p>`
      }

      ${this.isAdmin() ? this.renderAdminSetting() : ""}
    `;

    App.refreshIcons();
  },

  async openSummary() {
    this.summaryGroupId = this.summaryGroupId || "all";
    await this.renderSummary();
    window.App?.scrollToTabStart("#ti-attendance-content .ti-attendance-tabs");
  },

  renderMainFromTab() {
    this.renderMain();
    window.App?.scrollToTabStart("#ti-attendance-content .ti-attendance-tabs");
  },

  async renderSummary() {
    const el = this.content();
    if (!el) return;

    el.innerHTML = `
      <div class="ti-attendance-tabs">
        <button type="button" class="ti-attendance-tab"
          onclick="Absensi.backFromSummary()">
          ${this.isParent() ? "Riwayat Anak" : "Absensi"}
        </button>
        <button type="button" class="ti-attendance-tab active">
          Ringkasan
        </button>
      </div>
      <div class="ti-attendance-card">
        <h3>Ringkasan Kehadiran</h3>
        <div class="ti-attendance-loading">
          <i data-lucide="loader-circle"></i>
          Menghitung kehadiran...
        </div>
      </div>
    `;
    App.refreshIcons();

    const { data, error } = await this.loadSummaryRecords();
    if (error) {
      console.error("Ringkasan kehadiran:", error);
      el.innerHTML = `
        <div class="ti-attendance-card">
          <p class="ti-attendance-muted">
            Ringkasan belum dapat dimuat: ${this.escape(error.message || "Terjadi kesalahan.")}
          </p>
          <button type="button" class="ti-attendance-button secondary"
            onclick="Absensi.renderSummary()">Coba Lagi</button>
        </div>
      `;
      return;
    }

    this.summaryRows = data || [];
    const groupMap = new Map();
    this.summaryRows.forEach(row => {
      if (row.group_id && row.learning_groups?.group_name) {
        groupMap.set(row.group_id, row.learning_groups.group_name);
      }
    });

    const groupOptions = Array.from(groupMap.entries())
      .sort((a, b) => String(a[1]).localeCompare(String(b[1])))
      .map(([id, name]) => `
        <option value="${this.escape(id)}"
          ${this.summaryGroupId === id ? "selected" : ""}>
          ${this.escape(name)}
        </option>
      `).join("");

    const periodLabel = this.summaryPeriod === "all"
      ? "Semua waktu"
      : `${this.summaryPeriod} hari terakhir`;

    const filtered = this.summaryRows.filter(row =>
      this.summaryGroupId === "all" || row.group_id === this.summaryGroupId
    );

    const students = new Map();
    filtered.forEach(row => {
      const student = row.students;
      if (!student?.id) return;

      if (!students.has(student.id)) {
        students.set(student.id, {
          id: student.id,
          name: student.full_name || "Santri",
          hadir: 0, izin: 0, sakit: 0, alpa: 0
        });
      }
      const item = students.get(student.id);
      if (Object.prototype.hasOwnProperty.call(item, row.status)) {
        item[row.status]++;
      }
    });

    const summaries = Array.from(students.values())
      .map(item => {
        const total = item.hadir + item.izin + item.sakit + item.alpa;
        return {
          ...item,
          total,
          percent: total ? Math.round(item.hadir / total * 100) : 0
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    const average = summaries.length
      ? Math.round(summaries.reduce((sum, item) => sum + item.percent, 0) / summaries.length)
      : 0;

    const formatCount = (count, cls) => count > 0
      ? `<span class="ti-sum-badge ${cls}">${count}</span>`
      : `<span class="ti-sum-zero">0</span>`;

    const tableRows = summaries.map(item => {
      const pctCls = item.percent >= 80
        ? "high"
        : item.percent >= 60
          ? "mid"
          : "low";
      return `
        <tr>
          <td><strong>${this.escape(item.name)}</strong></td>
          <td>${formatCount(item.hadir, "hadir")}</td>
          <td>${formatCount(item.izin, "izin")}</td>
          <td>${formatCount(item.sakit, "sakit")}</td>
          <td>${formatCount(item.alpa, "alpa")}</td>
          <td class="ti-summary-percent ${pctCls}">${item.percent}%</td>
        </tr>
      `;
    }).join("");

    el.innerHTML = `
      <div class="ti-attendance-tabs">
        <button type="button" class="ti-attendance-tab"
          onclick="Absensi.backFromSummary()">
          ${this.isParent() ? "Riwayat Anak" : "Absensi"}
        </button>
        <button type="button" class="ti-attendance-tab active">
          Ringkasan
        </button>
      </div>

      <div class="ti-attendance-card">
        <h3>Ringkasan Kehadiran</h3>

        <div class="ti-attendance-field">
          <label class="ti-attendance-label">Periode</label>
          <select class="ti-attendance-input"
            onchange="Absensi.changeSummaryPeriod(this.value)">
            <option value="7" ${this.summaryPeriod === "7" ? "selected" : ""}>7 hari terakhir</option>
            <option value="30" ${this.summaryPeriod === "30" ? "selected" : ""}>30 hari terakhir</option>
            <option value="90" ${this.summaryPeriod === "90" ? "selected" : ""}>90 hari terakhir</option>
            <option value="all" ${this.summaryPeriod === "all" ? "selected" : ""}>Semua waktu</option>
          </select>
        </div>

        <div class="ti-attendance-field">
          <label class="ti-attendance-label">Kelompok</label>
          <select class="ti-attendance-input"
            onchange="Absensi.changeSummaryGroup(this.value)">
            <option value="all">Semua kelompok</option>
            ${groupOptions}
          </select>
        </div>

        <div class="ti-summary-overview">
          <strong>${average}%</strong>
          <small>Rata-rata kehadiran · ${summaries.length} santri · ${this.escape(periodLabel)}</small>
        </div>

        <div class="ti-summary-table-wrap">
          <table class="ti-summary-table">
            <thead>
              <tr>
                <th>Nama</th>
                <th class="is-h" title="Hadir">H</th>
                <th class="is-i" title="Izin">I</th>
                <th class="is-s" title="Sakit">S</th>
                <th class="is-a" title="Alpa">A</th>
                <th>%</th>
              </tr>
            </thead>
            <tbody>
              ${
                tableRows ||
                `<tr><td colspan="6" style="text-align:center;padding:20px;">
                  Belum ada data kehadiran pada periode ini.
                </td></tr>`
              }
            </tbody>
          </table>
        </div>
        <div class="ti-summary-legend">
          <span class="ti-summary-legend-item"><span class="ti-summary-dot" style="background:#15803d;"></span>H = Hadir</span>
          <span class="ti-summary-legend-item"><span class="ti-summary-dot" style="background:#1d4ed8;"></span>I = Izin</span>
          <span class="ti-summary-legend-item"><span class="ti-summary-dot" style="background:#b45309;"></span>S = Sakit</span>
          <span class="ti-summary-legend-item"><span class="ti-summary-dot" style="background:#b91c1c;"></span>A = Alpa</span>
        </div>
      </div>
    `;

    App.refreshIcons();
  },

  async loadSummaryRecords() {
    let query = window.db
      .from("attendance_records")
      .select(`
        student_id,
        attendance_date,
        status,
        group_id,
        students(id, full_name, student_number),
        learning_groups(id, group_name)
      `)
      .order("attendance_date", { ascending: false })
      .limit(5000);

    if (this.summaryPeriod !== "all") {
      const start = new Date();
      start.setHours(12, 0, 0, 0);
      start.setDate(start.getDate() - Number(this.summaryPeriod) + 1);
      const startDate = [
        start.getFullYear(),
        String(start.getMonth() + 1).padStart(2, "0"),
        String(start.getDate()).padStart(2, "0")
      ].join("-");
      query = query.gte("attendance_date", startDate);
    }

    const { data, error } = await query;
    return { data: data || [], error };
  },

  async changeSummaryPeriod(value) {
    this.summaryPeriod = value;
    await this.renderSummary();
  },

  async changeSummaryGroup(value) {
    this.summaryGroupId = value || "all";
    await this.renderSummary();
  },

  async backFromSummary() {
    if (this.isParent()) {
      await this.loadParentHistory();
      window.App?.scrollToTabStart("#ti-attendance-content .ti-attendance-tabs");
      return;
    }
    this.renderMain();
    window.App?.scrollToTabStart("#ti-attendance-content .ti-attendance-tabs");
  },

  renderAdminSetting() {
    return `
      <div class="ti-att-admin-bar">
        <div>
          <strong>Izin Absensi Manual</strong>
          <small>Guru ${this.manualEnabled ? "diizinkan" : "tidak diizinkan"} membuat tanpa jadwal</small>
        </div>

        <button
          type="button"
          class="ti-attendance-switch ${this.manualEnabled ? "on" : ""}"
          aria-label="Ubah izin absensi manual"
          aria-pressed="${this.manualEnabled}"
          onclick="Absensi.toggleManualSetting()">
        </button>
      </div>
    `;
  },

  async toggleManualSetting() {
    if (!this.isAdmin()) return;

    const nextValue = !this.manualEnabled;

    const { error } = await window.db
      .from("app_settings")
      .upsert({
        setting_key: "attendance_without_schedule",
        setting_value: { enabled: nextValue },
        updated_at: new Date().toISOString()
      }, {
        onConflict: "setting_key"
      });

    if (error) {
      console.error("Gagal mengubah pengaturan:", error);
      window.App.showNotice("Pengaturan belum berhasil diubah.\n" + error.message);
      return;
    }

    this.manualEnabled = nextValue;
    this.renderMain();
  },

  async openSchedule(scheduleId) {
    const schedule = this.schedules.find(item => item.id === scheduleId);
    if (!schedule) return;

    // Periksa ulang status kelompok sebelum membuka absensi.
    const check = await this.checkGroupActive(schedule.group_id);

    if (check.error) {
      window.App.showNotice(
        "Status kelompok belum dapat diperiksa. Absensi dibatalkan."
      );
      return;
    }

    if (!check.active) {
      window.App.showNotice(
        "Kelompok ini sudah nonaktif. Absensi tidak dapat dilakukan."
      );
      await this.loadGroups();
      await this.loadSchedules();
      this.renderMain();
      return;
    }

    this.selectedSchedule = schedule;
    this.selectedGroupId = schedule.group_id;
    this.manualMode = false;

    await this.loadScheduleStudents(schedule);
  },

  openModal({ title, subtitle, bodyHtml, footHtml = "" }) {
    let backdrop = document.getElementById("ti-attendance-modal");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "ti-attendance-modal";
      backdrop.className = "ti-att-modal-backdrop";
      backdrop.setAttribute("role", "dialog");
      backdrop.setAttribute("aria-modal", "true");
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) this.closeModal();
      });
      document.body.appendChild(backdrop);
    }

    if (!this._escHandler) {
      this._escHandler = (e) => {
        if (e.key === "Escape") this.closeModal();
      };
      document.addEventListener("keydown", this._escHandler);
    }

    document.body.style.overflow = "hidden";

    backdrop.innerHTML = `
      <div class="ti-att-modal-dialog">
        <div class="ti-att-modal-head">
          <div>
            <h3>${this.escape(title)}</h3>
            ${subtitle ? `<p>${this.escape(subtitle)}</p>` : ""}
          </div>
          <button type="button"
            class="ti-att-modal-close"
            aria-label="Tutup absensi"
            onclick="Absensi.closeModal()">
            <i data-lucide="x" size="18"></i>
          </button>
        </div>
        <div class="ti-att-modal-body" id="ti-attendance-modal-body">
          ${bodyHtml}
        </div>
        ${footHtml ? `<div class="ti-att-modal-foot">${footHtml}</div>` : ""}
      </div>
    `;

    App.refreshIcons();
  },

  closeModal() {
    if (this.saving) return;
    const backdrop = document.getElementById("ti-attendance-modal");
    if (backdrop) {
      backdrop.remove();
    }
    document.body.style.overflow = "";
    if (this._escHandler) {
      document.removeEventListener("keydown", this._escHandler);
      this._escHandler = null;
    }
  },

  async loadScheduleStudents(schedule) {
    const groupName = schedule?.learning_groups?.group_name || "Kelompok";
    const title = schedule?.title || "Absensi Jadwal";

    this.openModal({
      title,
      subtitle: `${groupName} · ${this.formatLongDate(this.selectedDate)}`,
      bodyHtml: `
        <div class="ti-attendance-loading">
          <i data-lucide="loader-circle"></i>
          Memuat daftar santri...
        </div>
      `
    });

    let studentRows = [];

    if (schedule.participant_mode === "selected") {
      const { data, error } = await window.db
        .from("schedule_students")
        .select("student_id, students(id, full_name, student_number, status)")
        .eq("schedule_id", schedule.id);

      if (error) {
        console.error("Peserta jadwal:", error);
        this.showEditorError(error.message);
        return;
      }

      studentRows = (data || [])
        .map(row => row.students)
        .filter(Boolean);

    } else {
      const { data, error } = await window.db
        .from("student_group_history")
        .select("student_id, students(id, full_name, student_number, status)")
        .eq("group_id", schedule.group_id)
        .is("ended_at", null);

      if (error) {
        console.error("Santri kelompok:", error);
        this.showEditorError(error.message);
        return;
      }

      studentRows = (data || [])
        .map(row => row.students)
        .filter(Boolean);
    }

    this.students = this.uniqueStudents(studentRows);

    await this.loadRecords();
    this.renderEditor();
  },

  uniqueStudents(rows) {
    const seen = new Set();

    return rows.filter(student => {
      // Hanya santri dengan profil aktif yang boleh masuk daftar absensi baru.
      const isActive = String(student?.status || "").trim().toLowerCase() === "aktif";

      if (!student?.id || !isActive || seen.has(student.id)) return false;

      seen.add(student.id);
      return true;
    }).sort((a, b) =>
      String(a.full_name || "").localeCompare(String(b.full_name || ""))
    );
  },

  async loadRecords() {
    const scheduleId = this.selectedSchedule?.id;

    let query = window.db
      .from("attendance_records")
      .select("id, student_id, status, notes")
      .eq("attendance_date", this.selectedDate);

    if (scheduleId) {
      query = query.eq("schedule_id", scheduleId);
    } else {
      query = query
        .is("schedule_id", null)
        .eq("group_id", this.selectedGroupId);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Riwayat absensi:", error);
      this.records = [];
      return;
    }

    this.records = data || [];
  },

  showEditorError(message) {
    this.openModal({
      title: "Gagal Memuat",
      subtitle: this.formatLongDate(this.selectedDate),
      bodyHtml: `
        <div class="ti-attendance-empty">
          Gagal memuat daftar santri: ${this.escape(message)}
        </div>
      `,
      footHtml: `
        <button type="button" class="ti-attendance-button secondary" style="margin-top:0;"
          onclick="Absensi.closeModal()">
          Tutup
        </button>
      `
    });
  },

  async openManual() {
    this.selectedSchedule = null;
    this.selectedGroupId = null;
    this.manualMode = true;
    this.students = [];
    this.records = [];

    this.renderManualEditor();
  },

  getManualGroupSelectHtml() {
    const options = this.groups.map(group => `
      <option value="${group.id}"
        ${this.selectedGroupId === group.id ? "selected" : ""}>
        ${this.escape(group.group_name)}
      </option>
    `).join("");

    return `
      <div class="ti-attendance-field">
        <label class="ti-attendance-label">Kelompok</label>
        <select class="ti-attendance-input"
          onchange="Absensi.selectManualGroup(this.value)">
          <option value="">Pilih kelompok</option>
          ${options}
        </select>
      </div>
    `;
  },

  async selectManualGroup(groupId) {
    if (!groupId) {
      this.selectedGroupId = null;
      this.students = [];
      this.records = [];
      this.renderManualEditor();
      return;
    }

    // Periksa status kelompok langsung ke database.
    const check = await this.checkGroupActive(groupId);

    if (check.error) {
      window.App.showNotice(
        "Status kelompok belum dapat diperiksa. Absensi dibatalkan."
      );
      return;
    }

    if (!check.active) {
      this.selectedGroupId = null;
      this.students = [];
      this.records = [];

      window.App.showNotice(
        "Kelompok ini sudah nonaktif dan tidak dapat diabsen."
      );

      await this.loadGroups();
      this.renderManualEditor();
      return;
    }

    this.selectedGroupId = groupId;

    this.openModal({
      title: "Absensi Tanpa Jadwal",
      subtitle: this.formatLongDate(this.selectedDate),
      bodyHtml: `
        ${this.getManualGroupSelectHtml()}
        <div class="ti-attendance-loading">
          <i data-lucide="loader-circle"></i>
          Memuat santri...
        </div>
      `
    });

    const { data, error } = await window.db
      .from("student_group_history")
      .select("student_id, students(id, full_name, student_number, status)")
      .eq("group_id", groupId)
      .is("ended_at", null);

    if (error) {
      this.showEditorError(error.message);
      return;
    }

    this.students = this.uniqueStudents(
      (data || []).map(row => row.students).filter(Boolean)
    );

    await this.loadRecords();
    this.renderEditor();
  },

  renderManualEditor() {
    if (this.selectedGroupId) {
      this.renderEditor();
      return;
    }

    this.openModal({
      title: "Absensi Tanpa Jadwal",
      subtitle: this.formatLongDate(this.selectedDate),
      bodyHtml: `
        <p class="ti-attendance-muted" style="margin-bottom:12px;">
          Pilih kelompok untuk menampilkan daftar santri.
        </p>
        ${this.getManualGroupSelectHtml()}
      `
    });
  },

  renderEditor() {
    const groupName = this.manualMode
      ? this.groups.find(g => g.id === this.selectedGroupId)?.group_name
      : this.selectedSchedule?.learning_groups?.group_name;

    const title = this.manualMode
      ? "Absensi Tanpa Jadwal"
      : this.selectedSchedule?.title || "Absensi Jadwal";

    const studentCards = this.students.map(student => {
      const record = this.records.find(r => r.student_id === student.id);
      const status = record?.status || "";

      return `
        <div class="ti-attendance-student" data-student="${student.id}">

          <div class="ti-attendance-student-top">
            <div class="ti-attendance-avatar">
              ${this.escape(App.getInitials(student.full_name))}
            </div>

            <div class="ti-attendance-student-info">
              <strong>${this.escape(student.full_name)}</strong>
              <small>
                No. Induk: ${this.escape(student.student_number || "-")}
              </small>
            </div>
          </div>

          <div class="ti-attendance-statuses">
            ${this.statuses.map(item => `
              <button type="button"
                class="ti-attendance-status ${status === item.value ? "selected" : ""}"
                data-status="${item.value}"
                onclick="Absensi.chooseStatus('${student.id}','${item.value}')">
                ${item.label}
              </button>
            `).join("")}
          </div>

          <input
            type="text"
            class="ti-attendance-note"
            data-note="${student.id}"
            maxlength="250"
            placeholder="Catatan (opsional)"
            value="${this.escape(record?.notes || "")}">
        </div>
      `;
    }).join("");

    const bodyHtml = `
      ${this.manualMode ? this.getManualGroupSelectHtml() : ""}
      <div>
        ${
          studentCards ||
          `<div class="ti-attendance-empty">
            Belum ada santri dalam kelompok ini.
          </div>`
        }
      </div>
    `;

    const footHtml = this.students.length
      ? `<button type="button"
          class="ti-attendance-button"
          onclick="Absensi.saveAttendance()">
          <i data-lucide="save" size="16"></i>
          Simpan Absensi
        </button>`
      : "";

    this.openModal({
      title,
      subtitle: `${groupName || "Kelompok"} · ${this.formatLongDate(this.selectedDate)}`,
      bodyHtml,
      footHtml
    });
  },

  chooseStatus(studentId, status) {
    const modal = document.getElementById("ti-attendance-modal") || document;
    const studentEl = modal.querySelector(
      '.ti-attendance-student[data-student="' + studentId + '"]'
    );

    if (!studentEl) return;

    studentEl.querySelectorAll(".ti-attendance-status")
      .forEach(button => {
        button.classList.toggle(
          "selected",
          button.dataset.status === status
        );
      });
  },

  async saveAttendance() {
    if (this.saving) return;

    if (!this.selectedGroupId) {
      window.App.showNotice("Kelompok belum dipilih.");
      return;
    }

    // Pemeriksaan terakhir sebelum menyimpan absensi.
    const groupCheck = await this.checkGroupActive(this.selectedGroupId);

    if (groupCheck.error) {
      window.App.showNotice(
        "Status kelompok belum dapat diperiksa. Absensi tidak disimpan."
      );
      return;
    }

    if (!groupCheck.active) {
      window.App.showNotice(
        "Kelompok ini sudah nonaktif. Absensi tidak dapat disimpan."
      );

      this.selectedGroupId = null;
      this.students = [];
      this.records = [];

      this.closeModal();
      await this.loadGroups();
      await this.loadSchedules();
      this.renderMain();
      return;
    }

    if (!this.students.length) {
      window.App.showNotice("Tidak ada santri aktif untuk disimpan.");
      return;
    }

    // Periksa ulang status profil langsung dari database sebelum menyimpan.
    const studentIds = this.students.map(student => student.id);

    const { data: activeStudents, error: activeStudentsError } = await window.db
      .from("students")
      .select("id")
      .in("id", studentIds)
      .eq("status", "aktif");

    if (activeStudentsError) {
      console.error("Gagal memeriksa status santri:", activeStudentsError);
      window.App.showNotice(
        "Status santri belum dapat diperiksa. Absensi tidak disimpan."
      );
      return;
    }

    const activeStudentIds = new Set(
      (activeStudents || []).map(student => student.id)
    );

    const inactiveNames = this.students
      .filter(student => !activeStudentIds.has(student.id))
      .map(student => student.full_name);

    if (inactiveNames.length) {
      this.students = this.students.filter(student =>
        activeStudentIds.has(student.id)
      );

      await this.loadRecords();
      this.renderEditor();

      window.App.showNotice(
        "Absensi dibatalkan untuk santri yang sudah nonaktif: " +
        inactiveNames.join(", ") +
        ". Daftar santri telah diperbarui."
      );
      return;
    }

    const editor = document.getElementById("ti-attendance-modal");
    if (!editor) return;

    const payload = [];

    for (const student of this.students) {
      const studentEl = editor.querySelector(
        '.ti-attendance-student[data-student="' + student.id + '"]'
      );

      if (!studentEl) continue;

      const selected = studentEl.querySelector(
        ".ti-attendance-status.selected"
      );

      if (!selected) {
        window.App.showNotice("Pilih status kehadiran untuk semua santri terlebih dahulu.");
        return;
      }

      const noteInput = studentEl.querySelector(
        '[data-note="' + student.id + '"]'
      );

      payload.push({
        student_id: student.id,
        group_id: this.selectedGroupId,
        schedule_id: this.selectedSchedule?.id || null,
        attendance_date: this.selectedDate,
        status: selected.dataset.status,
        notes: noteInput?.value.trim() || "",
        recorded_by: App.currentUser.id
      });
    }

    if (!payload.length) {
      window.App.showNotice("Tidak ada data absensi untuk disimpan.");
      return;
    }

    this.saving = true;

    const button = editor.querySelector(".ti-att-modal-foot .ti-attendance-button");
    if (button) {
      button.disabled = true;
      button.textContent = "Menyimpan...";
    }

    try {
      for (const row of payload) {
        let existingQuery = window.db
          .from("attendance_records")
          .select("id")
          .eq("student_id", row.student_id)
          .eq("attendance_date", row.attendance_date);

        if (row.schedule_id) {
          existingQuery = existingQuery.eq("schedule_id", row.schedule_id);
        } else {
          existingQuery = existingQuery
            .is("schedule_id", null)
            .eq("group_id", row.group_id);
        }

        const { data: existing, error: findError } = await existingQuery
          .maybeSingle();

        if (findError) throw findError;

        if (existing?.id) {
          const { error } = await window.db
            .from("attendance_records")
            .update({
              status: row.status,
              notes: row.notes,
              updated_at: new Date().toISOString()
            })
            .eq("id", existing.id);

          if (error) throw error;

        } else {
          const { error } = await window.db
            .from("attendance_records")
            .insert(row);

          if (error) throw error;
        }
      }

      if (this.selectedSchedule?.id) {
        this.recordedScheduleIds.add(this.selectedSchedule.id);
      }

      this.saving = false;
      this.closeModal();
      this.renderMain();
      window.App.showNotice("Absensi berhasil disimpan.");

    } catch (error) {
      console.error("Gagal menyimpan absensi:", error);

      if (button) {
        button.disabled = false;
        button.innerHTML = `<i data-lucide="save" size="16"></i> Simpan Absensi`;
        App.refreshIcons();
      }

      window.App.showNotice(
        "Absensi belum berhasil disimpan.\n\n" +
        (error.message || "Terjadi kesalahan.")
      );

    } finally {
      this.saving = false;
    }
  },

  async loadParentHistory() {
    const el = this.content();
    if (!el) return;

    const { data, error } = await window.db
      .from("attendance_records")
      .select(`
        id,
        attendance_date,
        status,
        notes,
        students(full_name, student_number),
        learning_groups(group_name),
        learning_schedules(title)
      `)
      .order("attendance_date", { ascending: false })
      .limit(100);

    if (error) {
      console.error("Riwayat absensi wali:", error);
      this.showError("Riwayat absensi belum dapat dimuat.");
      return;
    }

    const rows = data || [];

    el.innerHTML = `
      <div class="ti-attendance-tabs">
        <button type="button" class="ti-attendance-tab active">Riwayat Anak</button>
        <button type="button" class="ti-attendance-tab"
          onclick="Absensi.openSummary()">Ringkasan</button>
      </div>
      <div class="ti-attendance-card">
        <h3>Riwayat Kehadiran Anak</h3>
        <p class="ti-attendance-muted">
          Daftar kehadiran santri yang terhubung dengan akun Anda.
        </p>

        ${
          rows.length
            ? rows.map(row => `
                <div class="ti-attendance-history-row">
                  <div>
                    <strong style="font-size:12px;">
                      ${this.escape(row.students?.full_name || "Santri")}
                    </strong>
                    <p class="ti-attendance-muted" style="margin:4px 0 0;">
                      ${this.escape(row.attendance_date)}
                      · ${this.escape(row.learning_groups?.group_name || "-")}
                    </p>
                    <p class="ti-attendance-muted" style="margin:3px 0 0;">
                      ${this.escape(row.learning_schedules?.title || "Tanpa jadwal")}
                    </p>
                  </div>

                  ${this.statusBadge(row.status)}
                </div>
                ${
                  row.notes
                    ? `<p class="ti-attendance-muted" style="margin:0 0 10px;">
                        Catatan: ${this.escape(row.notes)}
                      </p>`
                    : ""
                }
              `).join("")
            : `<div class="ti-attendance-empty">
                Belum ada riwayat absensi.
              </div>`
        }
      </div>
    `;

    App.refreshIcons();
  },

  statusBadge(status) {
    const item = this.statuses.find(s => s.value === status);

    if (!item) {
      return `<span class="ti-attendance-badge">${this.escape(status || "-")}</span>`;
    }

    return `
      <span style="
        display:inline-block;
        padding:6px 9px;
        border-radius:7px;
        background:${item.color};
        color:${item.text};
        font-size:10px;
        font-weight:800;
      ">
        ${item.label}
      </span>
    `;
  }

};

console.log("MODUL ABSENSI BERHASIL DIMUAT");
