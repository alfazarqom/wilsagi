import { checkPhone, login, register, verifySession } from "./services/auth.service.js";
import {
  clearStoredSession,
  readStoredSession,
  saveStoredSession,
  updateStoredUser,
} from "./store/session.js";
import { renderAuthPage, renderAuthenticatedState } from "./pages/auth.page.js";

const app = document.querySelector("#app");
const state = {
  step: "phoneStep",
  phone: "",
  busy: false,
  error: "",
  session: null,
  booting: true,
  restoreError: "",
};

function render() {
  if (!app) return;
  if (state.booting) {
    app.innerHTML = `
      <main class="flex min-h-dvh flex-1 flex-col items-center justify-center gap-4">
        <div class="grid size-12 place-items-center rounded-2xl bg-emerald-700 text-xl font-black text-white">W</div>
        <div class="size-6 animate-spin rounded-full border-2 border-emerald-100 border-t-emerald-700"></div>
        <p class="text-xs font-medium text-slate-500">Memeriksa sesi WILSAGI...</p>
      </main>`;
    return;
  }

  if (state.restoreError) {
    app.innerHTML = `
      <main class="flex min-h-dvh flex-1 flex-col items-center justify-center px-6 text-center">
        <div class="text-3xl">⌁</div>
        <h1 class="mt-3 text-xl font-black text-slate-900">Session belum dapat diverifikasi</h1>
        <p class="mt-2 max-w-xs text-sm leading-6 text-slate-500">${escapeText(state.restoreError)}</p>
        <button id="session-retry" class="mt-5 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white">Coba lagi</button>
        <button id="session-logout" class="mt-3 text-xs font-semibold text-slate-500">Keluar dan login ulang</button>
      </main>`;
    return;
  }

  app.innerHTML = state.session
    ? renderAuthenticatedState(state.session.user)
    : renderAuthPage(state);
}

function escapeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function showError(message) {
  state.error = message || "Terjadi kesalahan. Silakan coba kembali.";
  state.busy = false;
  render();
}

function logout() {
  clearStoredSession();
  state.session = null;
  state.step = "phoneStep";
  state.phone = "";
  state.error = "";
  state.restoreError = "";
  state.busy = false;
  render();
}

async function restoreSession() {
  const saved = readStoredSession();
  if (!saved) {
    state.booting = false;
    render();
    return;
  }

  try {
    const user = await verifySession(saved.access_token);
    state.session = updateStoredUser(saved, user);
  } catch (error) {
    if (error.status === 401) {
      clearStoredSession();
    } else {
      state.restoreError = error.message || "Koneksi ke server gagal.";
    }
  } finally {
    state.booting = false;
    render();
  }
}

async function handleSubmit(form) {
  if (state.busy) return;
  const data = new FormData(form);
  const phone = String(data.get("phone") || "").trim();
  state.error = "";

  if (state.step === "phoneStep") {
    if (!phone) return showError("Nomor telepon wajib diisi.");
    state.busy = true;
    state.phone = phone;
    render();
    try {
      const result = await checkPhone(phone);
      state.step = result.step;
      state.phone = phone;
      state.busy = false;
      render();
    } catch (error) {
      showError(error.message);
    }
    return;
  }

  const password = String(data.get("password") || "");
  const name = String(data.get("name") || "").trim();
  if (!password) return showError("Password wajib diisi.");
  if (state.step === "registerStep" && name.length < 2) {
    return showError("Nama harus terdiri dari minimal 2 karakter.");
  }

  state.busy = true;
  render();
  try {
    const result = state.step === "loginStep"
      ? await login(state.phone, password)
      : await register(state.phone, name, password);
    state.session = saveStoredSession(result);
    state.error = "";
    state.step = "phoneStep";
    state.phone = "";
    state.busy = false;
    render();
  } catch (error) {
    showError(error.message);
  }
}

app?.addEventListener("submit", (event) => {
  if (event.target?.id !== "auth-form") return;
  event.preventDefault();
  handleSubmit(event.target);
});

app?.addEventListener("click", async (event) => {
  const target = event.target.closest("button");
  if (!target) return;

  if (target.id === "auth-back") {
    state.step = "phoneStep";
    state.error = "";
    state.busy = false;
    render();
  } else if (target.id === "auth-logout" || target.id === "session-logout") {
    logout();
  } else if (target.id === "session-retry") {
    state.restoreError = "";
    state.booting = true;
    render();
    await restoreSession();
  }
});

restoreSession();
