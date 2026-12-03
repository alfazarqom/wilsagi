function escapeAttribute(value) {
  return String(value ?? "").replace(/[&"<>']/g, (char) => ({
    "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;", "'": "&#39;",
  })[char]);
}

export function renderAuthPage({ step = "phoneStep", phone = "", busy = false, error = "" } = {}) {
  const isPhone = step === "phoneStep";
  const isLogin = step === "loginStep";
  const title = isPhone ? "Masuk ke WILSAGI" : isLogin ? "Masukkan password" : "Buat akun WILSAGI";
  const description = isPhone
    ? "Masukkan nomor telepon untuk melanjutkan."
    : isLogin
      ? "Nomor sudah terdaftar. Silakan login."
      : "Nomor belum terdaftar. Lengkapi data untuk membuat akun.";
  const escapedPhone = escapeAttribute(phone);

  return `
    <main class="flex min-h-dvh flex-1 flex-col items-center justify-center bg-gradient-to-b from-emerald-50 to-white px-5 py-10">
      <div class="mb-8 flex items-center gap-3">
        <div class="grid size-12 place-items-center rounded-2xl bg-emerald-700 text-xl font-black text-white shadow-lg shadow-emerald-900/15">W</div>
        <div><p class="text-base font-black tracking-[.18em] text-slate-900">WILSAGI</p><p class="text-[9px] tracking-[.24em] text-slate-400">GIVEAWAY PLATFORM</p></div>
      </div>
      <section class="w-full max-w-sm rounded-3xl border border-emerald-100 bg-white p-6 shadow-xl shadow-emerald-950/5 sm:p-8">
        <p class="text-[10px] font-bold tracking-[.22em] text-emerald-700">SELAMAT DATANG</p>
        <h1 class="mt-2 text-2xl font-black tracking-tight text-slate-900">${title}</h1>
        <p class="mt-2 text-sm leading-6 text-slate-500">${description}</p>
        <form id="auth-form" class="mt-7 space-y-4" novalidate>
          <label class="block space-y-2">
            <span class="text-xs font-bold text-slate-700">Nomor telepon</span>
            <input id="auth-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel"
              placeholder="08xxxxxxxxxx / 628xxxxxxxxxx" value="${escapedPhone}"
              ${isPhone ? "" : "readonly"} required
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-600/10 ${isPhone ? "" : "text-slate-500"}">
          </label>
          ${step === "registerStep" ? `
            <label class="block space-y-2">
              <span class="text-xs font-bold text-slate-700">Nama lengkap</span>
              <input id="auth-name" name="name" type="text" minlength="2" maxlength="80" autocomplete="name" placeholder="Nama lengkap" required
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-600/10">
            </label>` : ""}
          ${isPhone ? "" : `
            <label class="block space-y-2">
              <span class="text-xs font-bold text-slate-700">Password</span>
              <input id="auth-password" name="password" type="password" ${isLogin ? 'minlength="1" autocomplete="current-password"' : 'minlength="8" autocomplete="new-password"'} maxlength="128" placeholder="Masukkan password" required
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-600/10">
            </label>`}
          <p id="auth-error" class="rounded-xl bg-rose-50 px-3 py-2.5 text-xs leading-5 text-rose-700 ${error ? "" : "hidden"}" role="alert">${escapeAttribute(error)}</p>
          <button id="auth-submit" type="submit" ${busy ? "disabled" : ""}
            class="flex w-full items-center justify-center rounded-xl bg-emerald-700 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-900/15 transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60">
            ${busy ? "Memproses..." : isPhone ? "Lanjutkan" : isLogin ? "Login" : "Daftar sekarang"}
          </button>
        </form>
        ${isPhone ? "" : `
          <button id="auth-back" type="button" class="mt-5 w-full text-center text-xs font-semibold text-emerald-700 hover:text-emerald-900">← Ganti nomor telepon</button>`}
      </section>
      <p class="mt-7 text-center text-[11px] text-slate-400">Akses giveaway dan pantau akunmu dalam satu aplikasi.</p>
    </main>`;
}

export function renderAuthenticatedState(user) {
  const name = String(user?.name || "Pengguna WILSAGI");
  return `
    <main class="flex min-h-dvh flex-1 flex-col items-center justify-center px-6 py-10 text-center">
      <div class="grid size-16 place-items-center rounded-2xl bg-emerald-100 text-2xl text-emerald-800">✓</div>
      <p class="mt-5 text-xs font-bold uppercase tracking-[.2em] text-emerald-700">Authentication berhasil</p>
      <h1 class="mt-2 text-2xl font-black text-slate-900">Halo, ${escapeAttribute(name)}</h1>
      <p class="mt-2 max-w-xs text-sm leading-6 text-slate-500">Session akun sudah tervalidasi. Dashboard dan fitur giveaway akan diaktifkan pada tahap migrasi berikutnya.</p>
      <button id="auth-logout" class="mt-7 rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">Keluar dari akun</button>
    </main>`;
}
