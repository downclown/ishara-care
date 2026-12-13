export const $ = id => document.getElementById(id);
export const TEXT = { come: "Please come", water: "I need water", discomfort: "I am uncomfortable",
  toilet: "I need the toilet", hungry: "I am hungry", pain: "I am in pain", medicine: "I need my medicine" };

export async function api(path, body, method = body ? "POST" : "GET") {
  const res = await fetch(`/api/${path}`, { method, signal: AbortSignal.timeout(8000),
    headers: body ? { "Content-Type": "application/json" } : {}, body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(typeof data.detail === "string" ? data.detail : "Please check the form"), { status: res.status });
  return data;
}

export const home = role => role === "patient" ? "patient.html" : "caregiver.html";

export function el(tag, text, props = {}) {      // textContent only, so names cannot inject HTML
  return Object.assign(document.createElement(tag), { textContent: text }, props);
}

// Check the login, then refresh the request list every 2 seconds.
export async function start(role, show) {
  const user = await api("me").catch(() => null);
  if (!user || user.role !== role) { location.href = user ? home(user.role) : "index.html"; return; }
  $("who").textContent = user.username;
  $("logout").onclick = async () => { await api("logout", null, "POST"); location.href = "index.html"; };
  const refresh = async () => {
    try { show(await api("requests")); $("offline").hidden = true; }
    catch (e) { if (e.status === 401) location.href = "index.html"; $("offline").hidden = false; }
  };
  (async function poll() { await refresh(); setTimeout(poll, 2000); })();
  return refresh;
}
