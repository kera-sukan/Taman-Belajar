
/* =========================================
   THOLABUL ILMI V2
   APPLICATION CONTROLLER
   MODERN MINIMALIST PROFILE
   + KELOLA KELOMPOK
   + TES NOTIFIKASI DI PENGATURAN
   + TIUI NOTIFICATION
   + POSISI AWAL IQRO
   + POSISI AWAL TILAWATI
   + PENILAIAN IQRO
   + PENILAIAN TILAWATI
   + PENILAIAN MEMBACA
   + PENILAIAN AL-QUR'AN
   + LAPORAN
   + KELOLA KONTEN
   + KALENDER AKADEMIK
========================================= */

window.App = {
  currentPage: "beranda",
  currentUser: null,
  profileEditMode: false,
  savingProfile: false,

  showNotice(message, options = {}) {
    if (window.TIUI && typeof window.TIUI.alert === "function") {
      window.TIUI.alert(message, options);
      return;
    }
    console.warn("TIUI belum tersedia:", message);
  },

  resetPageScroll() {
    const app = document.getElementById("app");
    const content = document.getElementById("app-content");
    const root = document.scrollingElement;

    if (app) app.scrollTop = 0;
    if (content) content.scrollTop = 0;
    if (root) {
      const previousBehavior = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = "auto";
      root.scrollTop = 0;
      document.documentElement.style.scrollBehavior = previousBehavior;
    }
  },

  schedulePageScrollReset() {
    requestAnimationFrame(() => this.resetPageScroll());
  },

  finishPageRender(renderPage) {
    let result;
    try {
      result = renderPage();
    } catch (error) {
      this.schedulePageScrollReset();
      throw error;
    }

    if (result && typeof result.then === "function") {
      result.then(
        () => this.schedulePageScrollReset(),
        () => this.schedulePageScrollReset()
      );
    } else {
      this.schedulePageScrollReset();
    }

    return result;
  },

  scrollToTabStart(target) {
    const element = typeof target === "string"
      ? document.querySelector(target)
      : target;
    if (!element) return;

    requestAnimationFrame(() => {
      let scroller = element.parentElement;
      while (scroller && scroller !== document.body) {
        const overflowY = window.getComputedStyle(scroller).overflowY;
        if (
          (overflowY === "auto" || overflowY === "scroll") &&
          scroller.scrollHeight > scroller.clientHeight
        ) break;
        scroller = scroller.parentElement;
      }

      const root = document.scrollingElement;
      if (!scroller || scroller === document.body) scroller = root;
      if (!scroller) return;

      const targetTop = scroller === root
        ? root.scrollTop + element.getBoundingClientRect().top
        : scroller.scrollTop + element.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      const styleTarget = scroller === root ? document.documentElement : scroller;
      const previousBehavior = styleTarget.style.scrollBehavior;
      styleTarget.style.scrollBehavior = "auto";
      scroller.scrollTop = Math.max(0, targetTop);
      styleTarget.style.scrollBehavior = previousBehavior;
    });
  },

  async init() {
    const dock = document.getElementById("bottom-dock");
    if (dock) dock.style.display = "none";

    if (!window.Auth) {
      document.getElementById("app-content").innerHTML =
        "<p>Modul login tidak ditemukan.</p>";
      return;
    }

    try {
      const profile = await Auth.restoreSession();
      if (profile) this.onLogin(profile);
      else Auth.renderLogin();
    } catch (error) {
      console.error("Inisialisasi aplikasi:", error);
      Auth.renderLogin();
    }
  },

  onLogin(profile) {
    this.currentUser = profile;
    this.profileEditMode = false;

    const dock = document.getElementById("bottom-dock");
    if (dock) dock.style.display = "";

    if (window.Navigasi) Navigasi.init();

    this.navigate("beranda");
  },

  onLogout() {
    this.currentUser = null;
    this.currentPage = "beranda";
    this.profileEditMode = false;

    const dock = document.getElementById("bottom-dock");

    if (dock) {
      dock.style.display = "none";
      dock.innerHTML = "";
    }

    if (window.Auth) Auth.renderLogin();
  },

  navigate(page) {
    if (!this.currentUser) {
      if (window.Auth) Auth.renderLogin();
      return;
    }

    this.resetPageScroll();
    this.currentPage = page;
    this.profileEditMode = false;

    if (window.Navigasi) {
      Navigasi.activeTab = page;
      Navigasi.render();
    }

    switch (page) {
      case "beranda":
        this.finishPageRender(() => this.showDashboard());
        break;

      case "absensi":
        if (window.Absensi) {
          this.finishPageRender(() => window.Absensi.render());
        } else {
          this.showPlaceholder(
            "Absensi",
            "calendar-check",
            "Modul Absensi belum berhasil dimuat."
          );
        }
        break;

      case "laporan":
        if (
          window.Laporan &&
          typeof window.Laporan.render === "function"
        ) {
          this.finishPageRender(() => window.Laporan.render());
        } else {
          this.showPlaceholder(
            "Laporan",
            "file-chart-column",
            "Modul Laporan belum berhasil dimuat. Pastikan laporan.js dipanggil sebelum app.js di index.html."
          );
        }
        break;

      case "data":
      case "santri":
        if (!["admin", "guru", "wali"].includes(this.currentUser?.role)) {
          this.showPlaceholder(
            "Data",
            "users-round",
            "Anda tidak memiliki akses ke halaman ini."
          );
        } else if (window.DataSantri) {
          this.finishPageRender(() => DataSantri.render());
        } else {
          this.showPlaceholder(
            "Data Santri",
            "users-round",
            "Modul Data Santri belum berhasil dimuat."
          );
        }
        break;

      case "kelompok":
        if (this.currentUser.role !== "admin") {
          this.showPlaceholder(
            "Kelola Kelompok",
            "users-round",
            "Fitur ini hanya dapat diakses oleh Admin."
          );
        } else if (window.Kelompok) {
          this.finishPageRender(() => Kelompok.render());
        } else {
          this.showPlaceholder(
            "Kelola Kelompok",
            "users-round",
            "Modul Kelola Kelompok belum berhasil dimuat."
          );
        }
        break;

      case "jadwal":
        if (
          this.currentUser.role !== "admin" &&
          this.currentUser.role !== "guru" &&
          this.currentUser.role !== "wali"
        ) {
          this.showPlaceholder(
            "Jadwal",
            "calendar-days",
            "Fitur ini tidak tersedia untuk akun Anda."
          );
        } else if (window.Jadwal) {
          console.log("JADWAL TERDETEKSI:", window.Jadwal);
          this.finishPageRender(() => window.Jadwal.render());
        } else {
          console.error("JADWAL TIDAK TERDETEKSI");

          this.showPlaceholder(
            "Jadwal",
            "calendar-days",
            "Modul Jadwal belum berhasil dimuat."
          );
        }
        break;

      /* POSISI AWAL IQRO DAN TILAWATI */
      case "posisi-iqro":
      case "posisi-tilawati": {
        const isAdmin = this.currentUser.role === "admin";
        const isGuru = this.currentUser.role === "guru";

        if (!isAdmin && !isGuru) {
          this.showPlaceholder(
            "Posisi Awal Mengaji",
            "shield-alert",
            "Fitur ini hanya dapat diakses oleh Admin dan Guru."
          );
          break;
        }

        if (
          !window.PosisiMengaji ||
          typeof window.PosisiMengaji.render !== "function"
        ) {
          this.showPlaceholder(
            "Posisi Awal Mengaji",
            "book-open",
            "Modul Posisi Mengaji belum berhasil dimuat. Pastikan posisi-mengaji.js dipanggil sebelum app.js."
          );
          break;
        }

        const materialId = page === "posisi-iqro" ? 1 : 2;
        this.finishPageRender(() => window.PosisiMengaji.render(materialId));
        break;
      }

      /* PENILAIAN IQRO DAN TILAWATI */
      case "penilaian-iqro":
      case "penilaian-tilawati": {
        const isAdmin = this.currentUser.role === "admin";
        const isGuru = this.currentUser.role === "guru";

        if (!isAdmin && !isGuru) {
          this.showPlaceholder(
            "Penilaian",
            "shield-alert",
            "Fitur penilaian hanya dapat diakses oleh Admin dan Guru."
          );
          break;
        }

        if (
          !window.Penilaian ||
          typeof window.Penilaian.render !== "function"
        ) {
          this.showPlaceholder(
            "Penilaian",
            "book-open",
            "Modul Penilaian belum berhasil dimuat. Pastikan penilaian.js dipanggil sebelum app.js."
          );
          break;
        }

        const materialId = page === "penilaian-iqro" ? 1 : 2;
        this.finishPageRender(() => window.Penilaian.render(materialId));
        break;
      }

      /* PENILAIAN AL-QUR'AN */
      case "penilaian-quran": {
        const role = this.currentUser?.role;

        if (role !== "admin" && role !== "guru") {
          this.showPlaceholder(
            "Penilaian Al-Qur'an",
            "shield-alert",
            "Fitur ini hanya dapat diakses oleh Admin dan Guru."
          );
          break;
        }

        if (
          window.PenilaianQuran &&
          typeof window.PenilaianQuran.render === "function"
        ) {
          this.finishPageRender(() => window.PenilaianQuran.render());
        } else {
          this.showPlaceholder(
            "Penilaian Al-Qur'an",
            "book-open",
            "Modul penilaian-quran.js belum berhasil dimuat. Pastikan file tersebut dipanggil sebelum app.js di index.html."
          );
        }
        break;
      }

      /* PENILAIAN MEMBACA */
      case "penilaian-membaca": {
        const role = this.currentUser?.role;

        if (role !== "admin" && role !== "guru") {
          this.showPlaceholder(
            "Penilaian Membaca",
            "shield-alert",
            "Fitur ini hanya dapat diakses oleh Admin dan Guru."
          );
          break;
        }

        if (
          window.PenilaianMembaca &&
          typeof window.PenilaianMembaca.render === "function"
        ) {
          this.finishPageRender(() => window.PenilaianMembaca.render());
        } else {
          this.showPlaceholder(
            "Penilaian Membaca",
            "book-open",
            "Modul penilaian-membaca.js belum berhasil dimuat. Pastikan file tersebut dipanggil sebelum app.js di index.html."
          );
        }
        break;
      }

      /* POSISI AWAL AL-QUR'AN */
      case "posisi-quran": {
        if (
          this.currentUser.role !== "admin" &&
          this.currentUser.role !== "guru"
        ) {
          this.showPlaceholder(
            "Posisi Awal Al-Qur'an",
            "shield-alert",
            "Pengaturan posisi Al-Qur'an hanya dapat diakses Admin dan Guru."
          );
          break;
        }

        if (
          window.PosisiQuran &&
          typeof window.PosisiQuran.render === "function"
        ) {
          this.finishPageRender(() => window.PosisiQuran.render());
        } else {
          this.showPlaceholder(
            "Posisi Awal Al-Qur'an",
            "book-open",
            "Modul posisi-quran.js belum berhasil dimuat. Periksa index.html."
          );
        }
        break;
      }

      case "menu":
        this.showMenu();
        break;

      case "profil":
        this.showProfile();
        break;

      case "pengaturan":
        this.showSettings();
        break;

      default:
        this.showDashboard();
    }

    this.refreshIcons();
    this.schedulePageScrollReset();
  },

  showDashboard() {
    if (window.Dashboard) {
      Dashboard.render();
      return;
    }

    const container = document.getElementById("app-content");
    if (!container) return;

    container.innerHTML =
      '<section class="ti-page-card"><h2>Beranda</h2><p>Modul dashboard belum tersedia.</p></section>';
  },

  showPlaceholder(title, icon, description) {
    const container = document.getElementById("app-content");
    if (!container) return;

    container.innerHTML = `
      <div class="card" style="padding:30px 22px;text-align:center;margin-top:25px;">
        <div style="width:60px;height:60px;margin:0 auto 18px;display:grid;place-items:center;border-radius:18px;background:var(--ti-blue-soft);color:var(--ti-blue);">
          <i data-lucide="${icon}"></i>
        </div>

        <h2 style="font-size:20px;margin-bottom:10px;">
          ${this.escapeHTML(title)}
        </h2>

        <p style="color:var(--ti-muted);font-size:13px;line-height:1.7;">
          ${this.escapeHTML(description)}
        </p>
      </div>
    `;

    this.refreshIcons();
  },

  showMenu() {
    const container = document.getElementById("app-content");
    if (!container) return;

    const isAdmin = this.currentUser?.role === "admin";
    const isGuru = this.currentUser?.role === "guru";

    container.innerHTML = `
      <div class="ti-menu-page">

        <header class="ti-page-heading">
          <h2>Menu Utama</h2>
          <p>Pilih fitur sesuai hak akses akun.</p>
        </header>

        <section class="ti-menu-group blue">
          <h3>Harian</h3>

          <div class="ti-menu-grid">
            ${this.menuCard("Absensi", "calendar-check", "absensi")}

            ${isAdmin || isGuru
              ? this.menuCard("Jadwal", "calendar-days", "jadwal")
              : ""}

            ${this.menuCard("Kalender", "calendar-range", "kalender-akademik")}
            ${this.menuCard("Laporan", "file-chart-column", "laporan")}
          </div>
        </section>

        <section class="ti-menu-group green">
          <h3>Penilaian</h3>

          <div class="ti-menu-grid">
            ${isAdmin || isGuru
              ? this.menuCard("Iqro", "book-open", "penilaian-iqro")
              : ""}

            ${isAdmin || isGuru
              ? this.menuCard("Tilawati", "book-open-text", "penilaian-tilawati")
              : ""}

            ${isAdmin || isGuru
              ? this.menuCard("Al-Qur'an", "book-marked", "penilaian-quran")
              : ""}

            ${isAdmin || isGuru
              ? this.menuCard("Membaca", "glasses", "penilaian-membaca")
              : ""}
          </div>
        </section>

        <section class="ti-menu-group purple">
          <h3>Posisi Awal</h3>

          <div class="ti-menu-grid">
            ${isAdmin || isGuru
              ? this.menuCard("Iqro", "bookmark", "posisi-iqro")
              : ""}

            ${isAdmin || isGuru
              ? this.menuCard("Tilawati", "bookmark", "posisi-tilawati")
              : ""}

            ${isAdmin || isGuru
              ? this.menuCard("Al-Qur'an", "bookmark", "posisi-quran")
              : ""}
          </div>
        </section>

        <section class="ti-menu-group orange">
          <h3>Kelola</h3>

          <div class="ti-menu-grid">
            ${isAdmin
              ? this.menuCard("Data Santri", "users-round", "santri")
              : ""}

            ${isAdmin
              ? this.menuCard("Kelompok", "users", "kelompok")
              : ""}

            ${isAdmin
              ? this.menuCard("Konten", "megaphone", "kelola-konten")
              : ""}
          </div>
        </section>

      </div>
    `;

    this.refreshIcons();
  },

  menuCard(title, icon, page) {
    return `
      <button
        type="button"
        class="ti-menu-card"
        onclick="App.openMenu('${page}')">

        <span class="ti-menu-icon">
          <i data-lucide="${icon}"></i>
        </span>

        <strong>${this.escapeHTML(title)}</strong>
      </button>
    `;
  },

  openMenu(page) {
    this.resetPageScroll();

    /* KALENDER AKADEMIK */
    if (page === "kalender-akademik") {
      this.currentPage = "kalender-akademik";

      if (
        window.KalenderAkademik &&
        typeof window.KalenderAkademik.open === "function"
      ) {
        this.finishPageRender(() => window.KalenderAkademik.open());
      } else {
        this.showPlaceholder(
          "Kalender Akademik",
          "calendar-days",
          "Modul kalender-akademik.js belum berhasil dimuat. Periksa index.html."
        );
      }

      this.refreshIcons();
      return;
    }

    /* KELOLA PENGUMUMAN DAN DOKUMENTASI */
    if (page === "kelola-konten") {
      if (this.currentUser?.role !== "admin") {
        this.showPlaceholder(
          "Kelola Konten",
          "shield-alert",
          "Fitur ini hanya dapat diakses oleh Admin."
        );
        return;
      }

      this.currentPage = "kelola-konten";

      if (window.KelolaKonten) {
        this.finishPageRender(() => window.KelolaKonten.render());
      } else {
        this.showPlaceholder(
          "Kelola Konten",
          "megaphone",
          "Modul kelola-konten.js belum berhasil dimuat."
        );
      }

      this.refreshIcons();
      return;
    }

    /* TES NOTIFIKASI - KHUSUS ADMIN */
    if (page === "tes-notifikasi") {
      if (this.currentUser?.role !== "admin") {
        this.showPlaceholder(
          "Tes Notifikasi",
          "shield-alert",
          "Fitur ini hanya dapat diakses oleh Admin."
        );
        return;
      }

      this.currentPage = "tes-notifikasi";

      if (
        window.TesNotifikasi &&
        typeof window.TesNotifikasi.render === "function"
      ) {
        this.finishPageRender(() => window.TesNotifikasi.render());
      } else {
        this.showPlaceholder(
          "Tes Notifikasi",
          "bell",
          "File tes-notifikasi.js belum berhasil dimuat."
        );
      }

      this.refreshIcons();
      return;
    }

    if (page === "menu") {
      this.navigate("menu");
      return;
    }

    if (page === "profil") {
      this.navigate("profil");
      return;
    }

    if (page === "santri") {
      this.navigate("santri");
      return;
    }

    if (page === "kelompok") {
      this.navigate("kelompok");
      return;
    }

    if (page === "jadwal") {
      this.navigate("jadwal");
      return;
    }

    if (
      page === "posisi-iqro" ||
      page === "posisi-tilawati"
    ) {
      this.navigate(page);
      return;
    }

    if (page === "posisi-quran") {
      this.navigate(page);
      return;
    }

    if (
      page === "penilaian-iqro" ||
      page === "penilaian-tilawati" ||
      page === "penilaian-quran" ||
      page === "penilaian-membaca"
    ) {
      this.navigate(page);
      return;
    }

    if (page === "absensi") {
      this.navigate("absensi");
      return;
    }

    if (page === "laporan") {
      this.navigate("laporan");
      return;
    }

    if (page === "pengaturan") {
      this.navigate("pengaturan");
      return;
    }

    /* KELOLA AKUN */
    if (page === "kelola-akun") {
      if (this.currentUser?.role !== "admin") {
        this.showPlaceholder(
          "Kelola Akun",
          "shield-alert",
          "Fitur ini hanya dapat diakses oleh Admin."
        );
        return;
      }

      this.currentPage = "kelola-akun";

      if (window.KelolaAkun) {
        this.finishPageRender(() => window.KelolaAkun.render(
          document.getElementById("app-content")
        ));
      } else {
        this.showPlaceholder(
          "Kelola Akun",
          "users",
          "Modul kelola-akun.js belum berhasil dimuat. Pastikan file tersebut dipanggil sebelum app.js di index.html."
        );
      }

      this.refreshIcons();
      return;
    }

    const titles = {
      pelajaran: "Pembelajaran",
      laporan: "Laporan"
    };

    const icons = {
      pelajaran: "book-open",
      laporan: "file-chart-column"
    };

    this.showPlaceholder(
      titles[page] || "Menu",
      icons[page] || "layout-grid",
      "Fitur ini akan kita bangun pada tahap berikutnya."
    );
  },

  showSettings() {
    const container = document.getElementById("app-content");
    if (!container) return;

    const isAdmin = this.currentUser?.role === "admin";

    container.innerHTML = `
      <div style="padding-top:8px;">

        <button
          type="button"
          onclick="App.navigate('beranda')"
          style="display:inline-flex;align-items:center;gap:7px;border:0;background:transparent;color:var(--ti-sub);font-family:inherit;font-size:12px;font-weight:700;padding:4px 0;margin-bottom:18px;cursor:pointer;">

          <i data-lucide="arrow-left"></i>
          Kembali ke Beranda
        </button>

        <h2 style="font-size:23px;font-weight:800;margin:0;">
          Pengaturan
        </h2>

        <p style="color:var(--ti-muted);font-size:12px;margin-top:6px;margin-bottom:22px;">
          Pengaturan aplikasi dan akses akun.
        </p>

        ${isAdmin ? `
          <button
            type="button"
            onclick="App.openMenu('kelola-akun')"
            style="width:100%;display:flex;align-items:center;gap:14px;padding:17px;border:1px solid var(--ti-line);border-radius:15px;background:#fff;color:var(--ti-ink);text-align:left;cursor:pointer;margin-bottom:10px;">

            <span style="width:42px;height:42px;flex-shrink:0;display:grid;place-items:center;border-radius:12px;background:var(--ti-blue-soft);color:var(--ti-blue);">
              <i data-lucide="users"></i>
            </span>

            <span style="flex:1;min-width:0;">
              <strong style="display:block;font-size:13px;">
                Kelola Akun
              </strong>

              <small style="display:block;margin-top:5px;color:var(--ti-muted);font-size:11px;line-height:1.5;">
                Buat akun Guru dan Wali serta atur ulang PIN.
              </small>
            </span>

            <i data-lucide="chevron-right" style="color:var(--ti-muted);"></i>
          </button>

          <button
            type="button"
            class="ti-settings-row"
            onclick="App.openMenu('tes-notifikasi')">

            <span class="ti-settings-icon">
              <i data-lucide="bell"></i>
            </span>

            <span>
              <strong>Tes Notifikasi</strong>
              <small>Periksa fungsi notifikasi aplikasi</small>
            </span>

            <i data-lucide="chevron-right"></i>
          </button>
        ` : ""}

        <button
          type="button"
          class="ti-settings-row"
          onclick="App.navigate('profil')">

          <span class="ti-settings-icon">
            <i data-lucide="user-round"></i>
          </span>

          <span>
            <strong>Profil Saya</strong>
            <small>Informasi dan pengaturan profil</small>
          </span>

          <i data-lucide="chevron-right"></i>
        </button>

        <button
          type="button"
          class="ti-settings-row"
          onclick="Auth.logout()">

          <span class="ti-settings-icon ti-settings-logout">
            <i data-lucide="log-out"></i>
          </span>

          <span>
            <strong>Keluar</strong>
            <small>Keluar dari akun aplikasi</small>
          </span>

          <i data-lucide="chevron-right"></i>
        </button>

      </div>
    `;

    this.refreshIcons();
  },

  ensureProfileStyles() {
    if (document.getElementById("profile-page-styles")) return;

    const style = document.createElement("style");
    style.id = "profile-page-styles";

    style.textContent = `
      .ti-profile{width:100%;max-width:680px;margin:0 auto;padding:8px 0 30px;display:flex;flex-direction:column;gap:25px;color:var(--ti-ink)}
      .ti-profile-heading h2{margin:0;font-size:23px;font-weight:800;letter-spacing:-.5px}
      .ti-profile-heading p{margin:6px 0 0;color:var(--ti-muted);font-size:12px}
      .ti-profile-user{display:flex;align-items:center;gap:16px;padding:5px 0 23px;border-bottom:1px solid var(--ti-line)}
      .ti-profile-avatar{width:68px;height:68px;flex-shrink:0;display:grid;place-items:center;border-radius:20px;background:var(--ti-blue-soft);color:var(--ti-blue);font-size:23px;font-weight:800;letter-spacing:-1px}
      .ti-profile-user-info{min-width:0}
      .ti-profile-user-info h3{margin:0;font-size:17px;font-weight:800;overflow-wrap:anywhere}
      .ti-profile-user-info p{margin:5px 0 0;color:var(--ti-muted);font-size:12px}
      .ti-profile-role{display:inline-flex;align-items:center;gap:5px;margin-top:9px;padding:5px 9px;border-radius:7px;background:#f0f5ff;color:#3569c5;font-size:10px;font-weight:700}
      .ti-profile-section{display:flex;flex-direction:column;gap:0}
      .ti-profile-section-title{margin:0 0 9px;color:#8b97a9;font-size:10px;font-weight:800;letter-spacing:1px;text-transform:uppercase}
      .ti-profile-info-row{min-height:62px;display:flex;align-items:center;justify-content:space-between;gap:15px;border-bottom:1px solid var(--ti-line-soft)}
      .ti-profile-info-row:last-child{border-bottom:0}
      .ti-profile-info-label{display:flex;align-items:center;gap:11px;color:#7f8ca0;font-size:12px}
      .ti-profile-info-label i{color:var(--ti-muted)}
      .ti-profile-info-value{max-width:60%;text-align:right;color:var(--ti-ink);font-size:12px;font-weight:700;overflow-wrap:anywhere}
      .ti-profile-action{width:100%;min-height:47px;display:flex;align-items:center;justify-content:center;gap:9px;border:0;border-radius:12px;padding:12px 16px;font-family:inherit;font-size:12px;font-weight:750;cursor:pointer;transition:background .2s,transform .15s}
      .ti-profile-action:active{transform:scale(.985)}
      .ti-profile-primary{background:var(--ti-blue);color:#fff}
      .ti-profile-primary:hover{background:#1959d0}
      .ti-profile-secondary{background:#f1f4f8;color:var(--ti-sub)}
      .ti-profile-danger{background:transparent;color:var(--ti-danger);border:1px solid #f0dede}
      .ti-profile-back{display:inline-flex;align-items:center;gap:7px;width:max-content;padding:4px 0;border:0;background:transparent;color:var(--ti-sub);font-family:inherit;font-size:12px;font-weight:700;cursor:pointer}
      .ti-profile-form{display:flex;flex-direction:column;gap:19px}
      .ti-profile-form-group{display:flex;flex-direction:column;gap:9px}
      .ti-profile-form-group label{color:var(--ti-sub);font-size:12px;font-weight:700}
      .ti-profile-input{width:100%;min-height:48px;box-sizing:border-box;padding:13px 14px;border:1px solid var(--ti-line);border-radius:11px;outline:none;background:#fff;color:var(--ti-ink);font-family:inherit;font-size:13px;transition:border-color .2s,box-shadow .2s}
      .ti-profile-input:focus{border-color:var(--ti-blue);box-shadow:0 0 0 3px rgba(36,107,253,.08)}
      .ti-profile-help{margin:0;color:#97a2b2;font-size:10px;line-height:1.7}
      .ti-profile-notice{display:flex;align-items:flex-start;gap:9px;padding:12px;border-radius:10px;background:#f5f7fa;color:#7d899b;font-size:10px;line-height:1.7}
      .ti-profile-notice i{flex-shrink:0;color:#8295b2}
      .ti-profile-form-actions{display:flex;flex-direction:column;gap:9px;margin-top:5px}
      @media(max-width:480px){.ti-profile{gap:22px}.ti-profile-user{gap:13px}.ti-profile-avatar{width:60px;height:60px;border-radius:17px}}
    `;

    document.head.appendChild(style);
  },

  showProfile() {
    const container = document.getElementById("app-content");
    if (!container) return;

    this.profileEditMode = false;
    this.ensureProfileStyles();

    const user = this.currentUser || {};
    const nama = user.full_name || "";
    const username = user.username || "-";

    const roleLabels = {
      admin: "Administrator",
      guru: "Guru",
      wali: "Orang Tua / Wali"
    };

    const role = roleLabels[user.role] || "Pengguna";

    container.innerHTML = `
      <div class="ti-profile">

        <div class="ti-profile-heading">
          <h2>Profil Saya</h2>
          <p>Informasi pribadi dan pengaturan akun.</p>
        </div>

        <section class="ti-profile-user">
          <div class="ti-profile-avatar">
            ${this.escapeHTML(this.getInitials(nama || username))}
          </div>

          <div class="ti-profile-user-info">
            <h3>${this.escapeHTML(nama || "Nama belum diisi")}</h3>
            <p>@${this.escapeHTML(username)}</p>

            <div class="ti-profile-role">
              <i data-lucide="shield-check" size="12"></i>
              ${this.escapeHTML(role)}
            </div>
          </div>
        </section>

        <section class="ti-profile-section">
          <h3 class="ti-profile-section-title">Informasi Akun</h3>

          <div class="ti-profile-info-row">
            <div class="ti-profile-info-label">
              <i data-lucide="user-round" size="16"></i>
              Nama Lengkap
            </div>

            <div class="ti-profile-info-value">
              ${this.escapeHTML(nama || "Belum diisi")}
            </div>
          </div>

          <div class="ti-profile-info-row">
            <div class="ti-profile-info-label">
              <i data-lucide="at-sign" size="16"></i>
              Username
            </div>

            <div class="ti-profile-info-value">
              ${this.escapeHTML(username)}
            </div>
          </div>

          <div class="ti-profile-info-row">
            <div class="ti-profile-info-label">
              <i data-lucide="shield-check" size="16"></i>
              Jenis Akun
            </div>

            <div class="ti-profile-info-value">
              ${this.escapeHTML(role)}
            </div>
          </div>
        </section>

        <section class="ti-profile-section">
          <h3 class="ti-profile-section-title">Pengaturan</h3>

          <button
            type="button"
            class="ti-profile-action ti-profile-secondary"
            onclick="App.editProfile()">

            <i data-lucide="pencil" size="16"></i>
            Edit Informasi Profil
            <i data-lucide="arrow-right" size="15"></i>
          </button>
        </section>

        <button
          type="button"
          class="ti-profile-action ti-profile-danger"
          onclick="Auth.logout()">

          <i data-lucide="log-out" size="16"></i>
          Keluar dari Akun
        </button>

      </div>
    `;

    this.refreshIcons();
  },

  editProfile() {
    const container = document.getElementById("app-content");
    if (!container) return;

    this.profileEditMode = true;
    this.ensureProfileStyles();

    const nama = this.currentUser?.full_name || "";

    container.innerHTML = `
      <div class="ti-profile">

        <button
          type="button"
          class="ti-profile-back"
          onclick="App.cancelProfileEdit()">

          <i data-lucide="arrow-left" size="16"></i>
          Kembali ke Profil
        </button>

        <div class="ti-profile-heading">
          <h2>Edit Profil</h2>
          <p>Perbarui informasi pribadi akun Anda.</p>
        </div>

        <section class="ti-profile-section">
          <h3 class="ti-profile-section-title">Informasi Pribadi</h3>

          <form id="profile-edit-form" class="ti-profile-form" novalidate>

            <div class="ti-profile-form-group">
              <label for="profile-name-input">Nama Lengkap</label>

              <input
                id="profile-name-input"
                class="ti-profile-input"
                type="text"
                maxlength="100"
                value="${this.escapeHTML(nama)}"
                placeholder="Masukkan nama lengkap"
                autocomplete="name"
                required>

              <p class="ti-profile-help">
                Nama ini akan ditampilkan pada dashboard dan profil akun Anda.
              </p>
            </div>

            <div class="ti-profile-notice">
              <i data-lucide="info" size="15"></i>

              <span>
                Username dan PIN tidak diubah melalui formulir ini.
                Perubahan hanya berlaku untuk nama tampilan akun.
              </span>
            </div>

            <div class="ti-profile-form-actions">

              <button
                id="profile-save-button"
                type="submit"
                class="ti-profile-action ti-profile-primary">

                <i data-lucide="save" size="16"></i>
                Simpan Perubahan
              </button>

              <button
                type="button"
                class="ti-profile-action ti-profile-secondary"
                onclick="App.cancelProfileEdit()">

                Batal
              </button>

            </div>
          </form>
        </section>

      </div>
    `;

    this.refreshIcons();

    const form = document.getElementById("profile-edit-form");

    if (form) {
      form.addEventListener("submit", event => {
        event.preventDefault();
        this.saveProfile();
      });
    }

    const input = document.getElementById("profile-name-input");
    if (input) input.focus();
  },

  cancelProfileEdit() {
    this.profileEditMode = false;
    this.showProfile();
  },

  async saveProfile() {
    if (this.savingProfile) return;

    const input = document.getElementById("profile-name-input");
    const button = document.getElementById("profile-save-button");

    if (!input) return;

    const namaBaru = input.value.trim();

    if (!namaBaru) {
      this.showNotice("Nama tidak boleh kosong.", {
        title: "Periksa Nama",
        type: "warning"
      });

      input.focus();
      return;
    }

    if (namaBaru.length > 100) {
      this.showNotice("Nama maksimal 100 karakter.", {
        title: "Nama Terlalu Panjang",
        type: "warning"
      });

      input.focus();
      return;
    }

    if (!this.currentUser?.id || !window.db) {
      this.showNotice(
        "Informasi akun atau koneksi Supabase tidak tersedia.",
        {
          title: "Koneksi Tidak Tersedia",
          type: "error"
        }
      );
      return;
    }

    this.savingProfile = true;

    if (button) {
      button.disabled = true;
      button.innerHTML =
        `<i data-lucide="loader-circle" size="16"></i> Menyimpan...`;

      this.refreshIcons();
    }

    try {
      const { data, error } = await window.db
        .from("profiles")
        .update({ full_name: namaBaru })
        .eq("id", this.currentUser.id)
        .select("id, full_name")
        .single();

      if (error) throw error;

      if (!data) {
        throw new Error(
          "Data profil tidak ditemukan setelah disimpan."
        );
      }

      this.currentUser.full_name = data.full_name;

      if (window.Auth?.currentUser) {
        window.Auth.currentUser.full_name = data.full_name;
      }

      this.profileEditMode = false;
      this.showProfile();

      this.showNotice("Nama profil berhasil diperbarui!", {
        title: "Berhasil",
        type: "success"
      });

    } catch (error) {
      console.error("Gagal menyimpan profil:", error);

      this.showNotice(
        "Nama belum berhasil disimpan.\n\n" +
        (error.message || "Terjadi kesalahan."),
        {
          title: "Gagal Menyimpan",
          type: "error"
        }
      );

      if (button) {
        button.disabled = false;
        button.innerHTML =
          `<i data-lucide="save" size="16"></i>Simpan Perubahan`;

        this.refreshIcons();
      }

    } finally {
      this.savingProfile = false;
    }
  },

  getInitials(name) {
    return String(name || "A")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(word => word.charAt(0).toUpperCase())
      .join("");
  },

  escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  },

  refreshIcons() {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }
};

document.addEventListener("DOMContentLoaded", function () {
  App.init();
});
