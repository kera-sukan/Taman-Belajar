/* =====================================
   THOLABUL ILMI V2
   MODUL NAVIGASI UTAMA
   BOTTOM SHEET AKSI CEPAT
   NAVIGASI BERDASARKAN PERAN
===================================== */

window.Navigasi = {
  activeTab: "beranda",
  sheetOpen: false,
  eventsBound: false,
  closeTimer: null,

  menus: [],

  getRole() {
    return window.App?.currentUser?.role || "";
  },

  getMenus() {
    const role = this.getRole();

    if (role === "wali") {
      return [
        { id: "beranda", label: "Beranda", icon: "house" },
        { id: "laporan", label: "Laporan", icon: "file-chart-column" },
        { id: "santri", label: "Santri", icon: "users-round" },
        { id: "pengaturan", label: "Pengaturan", icon: "settings" }
      ];
    }

    return [
      { id: "beranda", label: "Beranda", icon: "house" },
      { id: "absensi", label: "Absensi", icon: "calendar-check" },
      { id: "menu", label: "Aksi cepat", icon: "plus", center: true },
      { id: "santri", label: "Santri", icon: "users-round" },
      { id: "pengaturan", label: "Pengaturan", icon: "settings" }
    ];
  },

  init() {
    this.menus = this.getMenus();
    this.render();
    this.ensureSheet();
    this.bindEvents();
    this.applyRoleAccess();
  },

  render() {
    const dock = document.getElementById("bottom-dock");
    if (!dock) return;

    this.menus = this.getMenus();

    dock.innerHTML = this.menus.map(item => {
      if (item.center) {
        return `
          <div class="dock-main">
            <button
              type="button"
              class="${this.sheetOpen ? "is-open" : ""}"
              data-sheet-toggle
              aria-label="${this.sheetOpen ? "Tutup aksi cepat" : "Buka aksi cepat"}"
              aria-expanded="${this.sheetOpen}"
              aria-controls="ti-sheet"
              title="Aksi cepat"
            >
              <i data-lucide="${this.sheetOpen ? "x" : "plus"}"></i>
            </button>
          </div>
        `;
      }

      return `
        <button
          type="button"
          class="dock-item ${this.activeTab === item.id ? "active" : ""}"
          data-tab="${item.id}"
          aria-current="${this.activeTab === item.id ? "page" : "false"}"
        >
          <i data-lucide="${item.icon}"></i>
          <span>${item.label}</span>
        </button>
      `;
    }).join("");

    this.refreshIcons();
  },

  ensureSheet() {
    let root = document.getElementById("ti-sheet");

    if (root) return;

    root = document.createElement("div");
    root.className = "ti-sheet-root";
    root.id = "ti-sheet";
    root.hidden = true;

    root.innerHTML = `
      <button
        type="button"
        class="ti-sheet-overlay"
        data-sheet-close
        tabindex="-1"
        aria-label="Tutup panel"
      ></button>

      <section
        class="ti-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ti-sheet-title"
      >
        <header class="ti-sheet-head">
          <h2 id="ti-sheet-title">Aksi cepat</h2>

          <button
            type="button"
            class="ti-sheet-close"
            data-sheet-close
            aria-label="Tutup panel"
          >
            <i data-lucide="x"></i>
          </button>
        </header>

        <div class="ti-sheet-grid ti-sheet-primary">
          <button
            type="button"
            class="ti-sheet-item"
            data-page="absensi"
            data-roles="admin guru"
          >
            <i data-lucide="calendar-check"></i>
            <span>Absen</span>
          </button>

          <button
            type="button"
            class="ti-sheet-item"
            data-toggle="ti-sub-nilai"
            aria-expanded="false"
            data-roles="admin guru"
          >
            <i data-lucide="star"></i>
            <span>Nilai</span>
          </button>

          <button
            type="button"
            class="ti-sheet-item"
            data-toggle="ti-sub-posisi"
            aria-expanded="false"
            data-roles="admin guru"
          >
            <i data-lucide="bookmark"></i>
            <span>Posisi Awal</span>
          </button>
        </div>

        <div class="ti-sheet-grid ti-sheet-sub" id="ti-sub-nilai" hidden>
          <button type="button" class="ti-sheet-item" data-page="penilaian-iqro" data-roles="admin guru">
            <i data-lucide="book-open"></i>
            <span>Iqro</span>
          </button>

          <button type="button" class="ti-sheet-item" data-page="penilaian-tilawati" data-roles="admin guru">
            <i data-lucide="book-open"></i>
            <span>Tilawati</span>
          </button>

          <button type="button" class="ti-sheet-item" data-page="penilaian-quran" data-roles="admin guru">
            <i data-lucide="book-open"></i>
            <span>Al-Qur'an</span>
          </button>

          <button type="button" class="ti-sheet-item" data-page="penilaian-membaca" data-roles="admin guru">
            <i data-lucide="book-open"></i>
            <span>Membaca</span>
          </button>
        </div>

        <div class="ti-sheet-grid ti-sheet-sub" id="ti-sub-posisi" hidden>
          <button type="button" class="ti-sheet-item" data-page="posisi-iqro" data-roles="admin guru">
            <i data-lucide="book-open"></i>
            <span>Iqro</span>
          </button>

          <button type="button" class="ti-sheet-item" data-page="posisi-tilawati" data-roles="admin guru">
            <i data-lucide="book-open"></i>
            <span>Tilawati</span>
          </button>

          <button type="button" class="ti-sheet-item" data-page="posisi-quran" data-roles="admin guru">
            <i data-lucide="book-open"></i>
            <span>Al-Qur'an</span>
          </button>
        </div>

        <h3>Menu lain</h3>

        <div class="ti-sheet-grid">
          <button type="button" class="ti-sheet-item" data-page="jadwal" data-roles="admin guru">
            <i data-lucide="calendar-days"></i>
            <span>Jadwal</span>
          </button>

          <button type="button" class="ti-sheet-item" data-page="kalender-akademik" data-roles="admin guru">
            <i data-lucide="calendar-range"></i>
            <span>Kalender</span>
          </button>

          <button type="button" class="ti-sheet-item" data-page="laporan" data-roles="admin guru">
            <i data-lucide="file-chart-column"></i>
            <span>Laporan</span>
          </button>

          <button type="button" class="ti-sheet-item" data-page="kelompok" data-roles="admin">
            <i data-lucide="users"></i>
            <span>Kelompok</span>
          </button>

          <button type="button" class="ti-sheet-item" data-page="kelola-konten" data-roles="admin">
            <i data-lucide="megaphone"></i>
            <span>Konten</span>
          </button>
        </div>
      </section>
    `;

    document.body.appendChild(root);
    this.refreshIcons();
  },

  bindEvents() {
    if (this.eventsBound) return;

    this.eventsBound = true;

    document.addEventListener("click", event => {
      const toggleButton = event.target.closest("[data-sheet-toggle]");

      if (toggleButton) {
        event.preventDefault();
        this.toggleSheet();
        return;
      }

      const closeButton = event.target.closest("[data-sheet-close]");

      if (closeButton) {
        event.preventDefault();
        this.closeSheet();
        return;
      }

      const tabButton = event.target.closest("[data-tab]");

      if (tabButton) {
        event.preventDefault();
        this.go(tabButton.dataset.tab);
        return;
      }

      const submenuButton = event.target.closest("[data-toggle]");

      if (submenuButton) {
        event.preventDefault();
        this.toggleSubmenu(submenuButton);
        return;
      }

      const pageButton = event.target.closest("[data-page]");

      if (pageButton) {
        event.preventDefault();

        const page = pageButton.dataset.page;
        const roles = (pageButton.dataset.roles || "")
          .split(/\s+/)
          .filter(Boolean);

        if (roles.length && !roles.includes(this.getRole())) {
          return;
        }

        this.openPage(page);
      }
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && this.sheetOpen) {
        this.closeSheet();
      }
    });
  },

  applyRoleAccess() {
    const role = this.getRole();
    const root = document.getElementById("ti-sheet");

    if (!root) return;

    root.querySelectorAll("[data-roles]").forEach(item => {
      const roles = item.dataset.roles
        .split(/\s+/)
        .filter(Boolean);

      item.hidden = !roles.includes(role);
    });
  },

  toggleSheet() {
    if (this.sheetOpen) {
      this.closeSheet();
    } else {
      this.openSheet();
    }
  },

  openSheet() {
    const root = document.getElementById("ti-sheet");
    if (!root) return;

    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }

    this.resetSubmenus();
    this.applyRoleAccess();

    root.hidden = false;

    document.body.classList.add("ti-sheet-lock");

    this.sheetOpen = true;
    this.render();

    requestAnimationFrame(() => {
      root.classList.add("is-open");

      const closeButton = root.querySelector(".ti-sheet-close");
      if (closeButton) closeButton.focus();
    });

    this.refreshIcons();
  },

  closeSheet() {
    const root = document.getElementById("ti-sheet");
    if (!root || !this.sheetOpen) return;

    root.classList.remove("is-open");
    document.body.classList.remove("ti-sheet-lock");

    this.sheetOpen = false;
    this.render();

    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
    }

    this.closeTimer = setTimeout(() => {
      if (!this.sheetOpen) {
        root.hidden = true;
      }

      this.closeTimer = null;
    }, 280);
  },

  toggleSubmenu(button) {
    const targetId = button.dataset.toggle;
    const target = document.getElementById(targetId);

    if (!target) return;

    const willOpen = target.hidden;

    this.resetSubmenus();

    target.hidden = !willOpen;
    button.setAttribute("aria-expanded", String(willOpen));

    this.refreshIcons();
  },

  resetSubmenus() {
    const root = document.getElementById("ti-sheet");
    if (!root) return;

    root.querySelectorAll(".ti-sheet-sub").forEach(submenu => {
      submenu.hidden = true;
    });

    root.querySelectorAll("[data-toggle]").forEach(button => {
      button.setAttribute("aria-expanded", "false");
    });
  },

  openPage(page) {
    this.closeSheet();

    if (!window.App) return;

    if (
      page === "kalender-akademik" ||
      page === "kelola-konten" ||
      page === "tes-notifikasi" ||
      page === "kelola-akun"
    ) {
      window.App.openMenu(page);
      return;
    }

    window.App.navigate(page);
  },

  go(tab) {
    if (tab === "menu") {
      this.toggleSheet();
      return;
    }

    this.activeTab = tab;
    this.closeSheet();
    this.render();

    if (window.App) {
      window.App.navigate(tab);
    }
  },

  refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
  }
};
