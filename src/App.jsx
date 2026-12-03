import React, { useCallback, useEffect, useMemo, useState } from "react";

const BASE = "https://mvwflakurihhakdrlteg.supabase.co/functions/v1";
const AUTH_URL = BASE + "/wilsagi-auth";
const GIVEAWAYS_URL = BASE + "/wisalgi-get-giveaways";
const SESSION_KEY = "wilsagi_auth";
const h = React.createElement;

async function responseJson(response) {
  const raw = await response.text();
  let data;
  try { data = raw ? JSON.parse(raw) : null; }
  catch { throw new Error("Respons server tidak valid."); }
  if (!response.ok) throw new Error(data && data.error ? data.error : "Request gagal (" + response.status + ").");
  return data;
}
async function authRequest(payload, token) {
  return responseJson(await fetch(AUTH_URL, {
    method: "POST",
    headers: Object.assign({ "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}),
    body: JSON.stringify(payload)
  }));
}
async function loadGiveaways() {
  const data = await responseJson(await fetch(GIVEAWAYS_URL, { headers: { Accept: "application/json" } }));
  if (!Array.isArray(data)) throw new Error("Format data giveaway tidak sesuai.");
  return data;
}
function money(value) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value) || 0);
}
function dateLabel(value) {
  if (!value) return "Belum ditentukan";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Tanggal tidak valid" : new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(date);
}
function statusLabel(value) {
  const map = { active: "Aktif", scheduled: "Akan datang", completed: "Selesai", cancelled: "Dibatalkan", draft: "Draft" };
  return map[String(value || "").toLowerCase()] || value || "Tidak diketahui";
}
function avatarUrl(user) {
  return user && user.avatar ? user.avatar : "https://api.dicebear.com/11.x/avataaars/svg?seed=" + encodeURIComponent((user && (user.name || user.phone)) || "WILSAGI");
}
function Field(props) {
  return h("label", { className: "field" }, h("span", null, props.label), h("input", Object.assign({ value: props.value, onChange: props.onChange, required: props.required !== false }, props.inputProps || {})));
}
function StateBox(props) {
  return h("div", { className: "state-box" },
    h("div", { className: "state-icon" }, props.icon || "◇"),
    h("strong", null, props.title),
    h("p", null, props.message),
    props.retry ? h("button", { className: "btn outline", onClick: props.retry }, "Coba lagi") : null
  );
}
function GiveawayCard(props) {
  const item = props.item;
  return h("button", { className: "giveaway-card", onClick: props.onClick },
    h("span", { className: "gift-thumb" }, "🎁"),
    h("span", { className: "card-copy" },
      h("i", { className: "status " + (item.status === "active" ? "active" : "") }, statusLabel(item.status)),
      h("b", null, item.title),
      h("small", null, Number(item.total_participants || 0).toLocaleString("id-ID") + " peserta · " + dateLabel(item.end_date)),
      h("strong", null, money(item.prize_value))
    ),
    h("span", { className: "chevron" }, "›")
  );
}
function ProfileRow(props) {
  return h("div", { className: "profile-row" }, h("span", null, props.label), h("b", null, props.value || "—"));
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState(null);
  const [step, setStep] = useState("phoneStep");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [page, setPage] = useState("home");
  const [giveaways, setGiveaways] = useState([]);
  const [loading, setLoading] = useState(false);
  const [dataError, setDataError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [toast, setToast] = useState("");

  const notify = useCallback((message) => {
    setToast(message);
    window.clearTimeout(notify.timer);
    notify.timer = window.setTimeout(() => setToast(""), 2600);
  }, []);
  const refreshGiveaways = useCallback(async () => {
    setLoading(true);
    setDataError("");
    try { setGiveaways(await loadGiveaways()); }
    catch (error) { setDataError(error.message || "Gagal memuat giveaway."); }
    finally { setLoading(false); }
  }, []);
  const saveSession = useCallback((result) => {
    const next = {
      access_token: result.access_token,
      token_type: result.token_type || "Bearer",
      expires_at: Date.now() + (Number(result.expires_in) || 604800) * 1000,
      user: result.user
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setSession(next);
    setPassword("");
    setAuthError("");
    setPage("home");
  }, []);
  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
    setPage("home");
    setStep("phoneStep");
    setPhone("");
    setPassword("");
    setName("");
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw);
        if (!saved.access_token || (saved.expires_at && saved.expires_at <= Date.now())) {
          localStorage.removeItem(SESSION_KEY);
          return;
        }
        const result = await authRequest({ action: "verify_token" }, saved.access_token);
        if (!result.success || !result.user) throw new Error("Session tidak valid.");
        if (alive) {
          const restored = Object.assign({}, saved, { user: result.user });
          localStorage.setItem(SESSION_KEY, JSON.stringify(restored));
          setSession(restored);
        }
      } catch { localStorage.removeItem(SESSION_KEY); }
      finally { if (alive) setBooting(false); }
    })();
    return () => { alive = false; };
  }, []);
  useEffect(() => { if (session) refreshGiveaways(); }, [session, refreshGiveaways]);

  const filtered = useMemo(() => giveaways.filter((item) => {
    const haystack = (String(item.title || "") + " " + String(item.description || "")).toLowerCase();
    const status = String(item.status || "").toLowerCase();
    return haystack.includes(query.toLowerCase()) &&
      (filter === "all" || (filter === "active" ? status === "active" : status !== "active"));
  }), [giveaways, query, filter]);

  const checkPhone = async (event) => {
    event.preventDefault();
    setBusy(true); setAuthError("");
    try {
      const result = await authRequest({ action: "check_phone", phone: phone });
      if (!result.success) throw new Error(result.error || "Nomor telepon tidak dapat diperiksa.");
      setStep(result.exists ? "loginStep" : "registerStep");
    } catch (error) { setAuthError(error.message || "Gagal memeriksa nomor telepon."); }
    finally { setBusy(false); }
  };
  const submitAuth = async (event) => {
    event.preventDefault();
    setBusy(true); setAuthError("");
    try {
      const action = step === "registerStep" ? "register" : "login";
      const payload = { action: action, phone: phone, password: password };
      if (action === "register") payload.name = name;
      const result = await authRequest(payload);
      if (!result.success || !result.access_token || !result.user) throw new Error(result.error || "Autentikasi gagal.");
      saveSession(result);
      notify(action === "register" ? "Akun berhasil dibuat." : "Login berhasil.");
    } catch (error) { setAuthError(error.message || "Autentikasi gagal."); }
    finally { setBusy(false); }
  };

  if (booting) return h("main", { className: "boot-screen" }, h("div", { className: "brand-mark" }, "W"), h("div", { className: "spinner" }), h("p", null, "Memeriksa sesi WILSAGI..."));

  if (!session) {
    return h("div", { className: "auth-shell" },
      h("div", { className: "brand-lockup auth-brand" }, h("div", { className: "brand-mark" }, "W"), h("div", null, h("b", null, "WILSAGI"), h("small", null, "GIVEAWAY PLATFORM"))),
      h("section", { className: "auth-card" },
        h("div", { className: "eyebrow" }, "SELAMAT DATANG"),
        h("h1", null, step === "phoneStep" ? "Masuk ke WILSAGI" : step === "loginStep" ? "Masukkan password" : "Buat akun WILSAGI"),
        h("p", { className: "muted" }, step === "phoneStep" ? "Masukkan nomor telepon untuk melanjutkan." : step === "loginStep" ? "Nomor sudah terdaftar. Silakan login." : "Nomor belum terdaftar. Lengkapi data untuk membuat akun."),
        h("form", { onSubmit: step === "phoneStep" ? checkPhone : submitAuth },
          h(Field, { label: "Nomor telepon", value: phone, onChange: (e) => setPhone(e.target.value), inputProps: { readOnly: step !== "phoneStep", placeholder: "08xxxxxxxxxx / 628xxxxxxxxxx", autoComplete: "tel", inputMode: "tel" } }),
          step === "registerStep" ? h(Field, { label: "Nama lengkap", value: name, onChange: (e) => setName(e.target.value), inputProps: { minLength: 2, maxLength: 80, autoComplete: "name", placeholder: "Nama lengkap" } }) : null,
          step !== "phoneStep" ? h(Field, { label: "Password", value: password, onChange: (e) => setPassword(e.target.value), inputProps: { type: "password", minLength: step === "registerStep" ? 8 : 1, maxLength: 128, autoComplete: step === "loginStep" ? "current-password" : "new-password", placeholder: "Masukkan password" } }) : null,
          authError ? h("div", { className: "alert-error" }, authError) : null,
          h("button", { className: "btn primary full", disabled: busy || (step === "phoneStep" ? !phone.trim() : !password || (step === "registerStep" && name.trim().length < 2)) }, busy ? "Memproses..." : step === "phoneStep" ? "Lanjutkan" : step === "loginStep" ? "Login" : "Daftar sekarang")
        ),
        step !== "phoneStep" ? h("button", { className: "text-button", onClick: () => { setStep("phoneStep"); setPassword(""); setAuthError(""); } }, "← Ganti nomor telepon") : null
      ),
      h("p", { className: "auth-foot" }, "Akses giveaway dan pantau akunmu dalam satu aplikasi.")
    );
  }

  const user = session.user || {};
  const firstName = String(user.name || "Pengguna").trim().split(/\s+/)[0];
  const activeCount = giveaways.filter((x) => x.status === "active").length;
  const navItems = [
    { id: "home", icon: "⌂", label: "Beranda" },
    { id: "giveaway", icon: "◇", label: "Giveaway" },
    { id: "history", icon: "◷", label: "Riwayat" },
    { id: "profile", icon: "◎", label: "Profil" }
  ];
  const openDetail = (item) => { setSelected(item); setPage("detail"); };

  let content = null;
  if (page === "home") {
    content = h(React.Fragment, null,
      h("div", { className: "welcome-row" }, h("div", null, h("div", { className: "eyebrow" }, "SELAMAT DATANG KEMBALI"), h("h1", null, "Halo, " + firstName + " 👋"), h("p", { className: "muted" }, "Semoga hari ini membawa keberuntungan.")), h("span", { className: "online-pill" }, "● Aktif")),
      h("section", { className: "balance-card" }, h("small", null, "SALDO UTAMA"), h("strong", null, money(user.saldo_utama)), h("div", null, h("span", null, "Saldo wallet"), h("b", null, money(user.saldo_wallet)))),
      h("section", { className: "hero-card" }, h("div", null, h("small", null, "WAKTUNYA MENANG"), h("h2", null, "Kesempatan besar, hadiah menarik."), h("p", null, "Temukan giveaway aktif dan lihat detail hadiahnya."), h("button", { className: "btn hero-btn", onClick: () => setPage("giveaway") }, "Jelajahi giveaway →")), h("span", { className: "hero-gift" }, "🎁")),
      h("div", { className: "section-heading" }, h("div", null, h("h2", null, "Giveaway pilihan"), h("p", null, activeCount + " giveaway aktif")), h("button", { className: "text-button", onClick: () => setPage("giveaway") }, "Lihat semua →")),
      loading ? h(StateBox, { title: "Memuat giveaway...", message: "Mohon tunggu sebentar.", icon: "◌" }) :
      dataError ? h(StateBox, { title: "Data belum dapat dimuat", message: dataError, retry: refreshGiveaways, icon: "!" }) :
      giveaways.filter((x) => x.status === "active").length ? h("div", { className: "giveaway-list" }, giveaways.filter((x) => x.status === "active").slice(0, 3).map((item) => h(GiveawayCard, { key: item.id, item: item, onClick: () => openDetail(item) }))) :
      h(StateBox, { title: "Belum ada giveaway", message: "Giveaway akan muncul di sini saat tersedia." })
    );
  } else if (page === "giveaway") {
    content = h(React.Fragment, null,
      h("div", { className: "page-intro" }, h("div", { className: "eyebrow" }, "TEMUKAN HADIAH FAVORITMU"), h("h1", null, "Daftar Giveaway"), h("p", { className: "muted" }, "Pilih giveaway dan pelajari informasi lengkapnya.")),
      h("div", { className: "search-box" }, h("span", null, "⌕"), h("input", { value: query, onChange: (e) => setQuery(e.target.value), placeholder: "Cari giveaway..." }), h("button", { onClick: () => setQuery("") }, "×")),
      h("div", { className: "filter-row" }, ["all", "active", "other"].map((f) => h("button", { key: f, className: "filter-chip " + (filter === f ? "selected" : ""), onClick: () => setFilter(f) }, f === "all" ? "Semua" : f === "active" ? "Aktif" : "Lainnya"))),
      loading ? h(StateBox, { title: "Memuat giveaway...", message: "Mohon tunggu sebentar.", icon: "◌" }) :
      dataError ? h(StateBox, { title: "Gagal memuat data", message: dataError, retry: refreshGiveaways, icon: "!" }) :
      filtered.length ? h("div", { className: "giveaway-list" }, filtered.map((item) => h(GiveawayCard, { key: item.id, item: item, onClick: () => openDetail(item) }))) :
      h(StateBox, { title: "Giveaway tidak ditemukan", message: "Coba kata kunci atau filter lainnya.", icon: "⌕" })
    );
  } else if (page === "detail" && selected) {
    content = h(React.Fragment, null,
      h("button", { className: "back-button", onClick: () => setPage("giveaway") }, "← Kembali ke giveaway"),
      h("div", { className: "detail-art" }, "🎁", h("span", { className: "status " + (selected.status === "active" ? "active" : "") }, statusLabel(selected.status))),
      h("div", { className: "eyebrow" }, "DETAIL GIVEAWAY"),
      h("h1", { className: "detail-title" }, selected.title),
      h("p", { className: "muted detail-desc" }, selected.description || "Belum ada deskripsi giveaway."),
      h("div", { className: "detail-stats" },
        h("div", null, h("small", null, "Nilai hadiah"), h("b", null, money(selected.prize_value))),
        h("div", null, h("small", null, "Jumlah pemenang"), h("b", null, Number(selected.total_winners || 0).toLocaleString("id-ID") + " orang")),
        h("div", null, h("small", null, "Total peserta"), h("b", null, Number(selected.total_participants || 0).toLocaleString("id-ID") + " orang")),
        h("div", null, h("small", null, "Berakhir"), h("b", null, dateLabel(selected.end_date)))
      ),
      h("section", { className: "info-panel" }, h("b", null, "Informasi hadiah"), h("p", null, selected.prize_name || "Hadiah giveaway"), h("div", { className: "date-row" }, h("span", null, "Mulai"), h("b", null, dateLabel(selected.start_date))), h("div", { className: "date-row" }, h("span", null, "Berakhir"), h("b", null, dateLabel(selected.end_date)))),
      h("div", { className: "notice-box" }, h("b", null, "Partisipasi belum tersedia"), h("p", null, "Endpoint partisipasi untuk data WILSAGI belum tersedia. Tidak ada peserta yang ditambahkan secara simulasi."))
    );
  } else if (page === "history") {
    content = h(React.Fragment, null,
      h("div", { className: "page-intro" }, h("div", { className: "eyebrow" }, "AKTIVITAS AKUN"), h("h1", null, "Riwayat Giveaway"), h("p", { className: "muted" }, "Daftar giveaway yang pernah kamu ikuti.")),
      h(StateBox, { title: "Riwayat belum tersedia", message: "Endpoint riwayat partisipasi untuk data WILSAGI belum tersedia. Riwayat akan muncul setelah backend diaktifkan.", icon: "◷" })
    );
  } else if (page === "profile") {
    content = h(React.Fragment, null,
      h("div", { className: "page-intro" }, h("div", { className: "eyebrow" }, "AKUN SAYA"), h("h1", null, "Profil"), h("p", { className: "muted" }, "Informasi akun WILSAGI.")),
      h("section", { className: "profile-card" }, h("img", { src: avatarUrl(user), alt: "Avatar profil" }), h("h2", null, user.name || "Pengguna WILSAGI"), h("p", null, user.phone || ""), h("span", null, String(user.role || "user").toUpperCase())),
      h("section", { className: "info-panel" }, h("b", null, "Informasi akun"),
        h(ProfileRow, { label: "Nama lengkap", value: user.name }),
        h(ProfileRow, { label: "Nomor telepon", value: user.phone }),
        h(ProfileRow, { label: "Role", value: user.role }),
        h(ProfileRow, { label: "Saldo utama", value: money(user.saldo_utama) }),
        h(ProfileRow, { label: "Saldo wallet", value: money(user.saldo_wallet) })
      ),
      h("div", { className: "notice-box" }, h("b", null, "Informasi rekening"), h("p", null, "Data rekening belum disediakan oleh endpoint autentikasi. Aplikasi tidak menggunakan endpoint publik yang mengekspos password.")),
      h("button", { className: "btn danger full logout-btn", onClick: logout }, "Keluar dari akun")
    );
  }

  return h("div", { className: "app-shell" },
    h("header", { className: "topbar" }, h("div", { className: "brand-lockup" }, h("div", { className: "brand-mark small-mark" }, "W"), h("div", null, h("b", null, "WILSAGI"), h("small", null, "GIVEAWAY PLATFORM"))), h("button", { className: "avatar-button", onClick: () => setPage("profile"), "aria-label": "Buka profil" }, h("img", { src: avatarUrl(user), alt: "" }))),
    h("main", { className: "main-content" }, content),
    h("nav", { className: "bottom-nav", "aria-label": "Navigasi utama" }, navItems.map((item) => h("button", { key: item.id, className: "nav-item " + (page === item.id ? "active" : ""), onClick: () => setPage(item.id), "aria-current": page === item.id ? "page" : undefined }, h("span", { className: "nav-icon" }, item.icon), item.label))),
    toast ? h("div", { className: "toast", role: "status" }, toast) : null
  );
}
