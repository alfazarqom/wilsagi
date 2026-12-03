export function formatMoney(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export function formatDate(value) {
  if (!value) return "Belum ditentukan";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Tanggal tidak valid";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatGiveawayStatus(value) {
  const labels = {
    active: "Aktif",
    scheduled: "Akan datang",
    completed: "Selesai",
    cancelled: "Dibatalkan",
    draft: "Draft",
  };
  return labels[String(value || "").toLowerCase()] || value || "Tidak diketahui";
}
