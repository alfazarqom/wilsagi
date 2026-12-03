export async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  const raw = await response.text();
  let data;

  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    throw new Error("Respons server tidak valid.");
  }

  if (!response.ok) {
    const error = new Error(data?.error || `Request gagal (${response.status}).`);
    error.code = data?.code || null;
    error.status = response.status;
    throw error;
  }

  return data;
}

export function bearerHeaders(token, extra = {}) {
  return {
    Accept: "application/json",
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}
