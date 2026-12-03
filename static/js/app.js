import { readStoredSession } from "./store/session.js";
import { verifySession } from "./services/auth.service.js";

const status = document.querySelector("#runtime-status");

async function initializeStaticRuntime() {
  if (!status) return;

  try {
    const savedSession = readStoredSession();
    if (savedSession) {
      await verifySession(savedSession.access_token);
      status.textContent = "Runtime Vanilla JavaScript aktif · session terdeteksi";
      return;
    }
    status.textContent = "Runtime Vanilla JavaScript aktif · siap untuk migrasi fitur";
  } catch {
    status.textContent = "Runtime aktif · session lama perlu login ulang";
  }
}

initializeStaticRuntime();
