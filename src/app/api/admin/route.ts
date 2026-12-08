async function postAdmin(payload: Record<string, unknown>) {
  const res = await fetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const rawText = await res.text();
  try {
    const data = JSON.parse(rawText);
    return { ok: res.ok && Boolean(data?.ok), status: res.status, data };
  } catch {
    return {
      ok: false,
      status: res.status,
      data: { error: `Server returned status ${res.status} (non-JSON response).` },
    };
  }
}
