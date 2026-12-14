export const $ = id => document.getElementById(id);
const WORDS = {
  title: ['Ask for help with a hand gesture', 'হাতের ইশারায় সাহায্য চান'],
  intro: ['Patients send a request by gesture or button. Their caregiver sees it and replies.', 'রোগী ইশারা বা বোতাম দিয়ে অনুরোধ পাঠান। পরিচর্যাকারী তা দেখে সাড়া দেন।'],
  note: ['Student prototype. Not a medical or emergency device.', 'শিক্ষার্থী প্রকল্প। এটি চিকিৎসা বা জরুরি সেবার যন্ত্র নয়।'],
  login: ['Log in', 'লগ ইন'],
  create: ['Create an account', 'অ্যাকাউন্ট খুলুন'],
  have: ['I already have an account', 'আমার অ্যাকাউন্ট আছে'],
  user: ['Username', 'ব্যবহারকারীর নাম'],
  pass: ['Password (8 or more characters)', 'পাসওয়ার্ড (৮ বা বেশি অক্ষর)'],
  role: ['I am a', 'আমি'],
  caregiver: ['Caregiver', 'পরিচর্যাকারী'],
  patient: ['Patient', 'রোগী'],
  cguser: ['Caregiver username (patients only)', 'পরিচর্যাকারীর ইউজারনেম (শুধু রোগীর জন্য)'],
  go: ['Continue', 'এগিয়ে যান'],
  logout: ['Log out', 'লগ আউট'],
  history: ['History', 'ইতিহাস'],
  dash: ['Dashboard', 'ড্যাশবোর্ড'],
  offline: ['Connection lost. Information may be out of date.', 'সংযোগ নেই। তথ্য পুরোনো হতে পারে।'],
  send: ['Send', 'পাঠান'],
  cancel: ['Cancel', 'বাতিল'],
  camera: ['Use hand gestures', 'হাতের ইশারা ব্যবহার করুন'],
  guide: ['Gesture guide (hold for 1.5 seconds)', 'ইশারার তালিকা (১.৫ সেকেন্ড ধরে রাখুন)'],
  mine: ['My requests', 'আমার অনুরোধ'],
  active: ['Active requests', 'চলমান অনুরোধ'],
  sound: ['Turn on sound alerts', 'শব্দ সতর্কতা চালু করুন'],
  empty: ['No active requests.', 'কোনো চলমান অনুরোধ নেই।'],
  ack: ['Acknowledge', 'দেখেছি'],
  resolve: ['Mark resolved', 'সম্পন্ন করুন'],
  urgent: ['URGENT', 'জরুরি'],
  sent: ['Sent, waiting', 'পাঠানো হয়েছে, অপেক্ষা করুন'],
  acknowledged: ['Your caregiver has seen it', 'পরিচর্যাকারী দেখেছেন'],
  resolved: ['Done', 'সম্পন্ন'],
  new: ['New', 'নতুন'],
  seen: ['Seen', 'দেখা হয়েছে'],
  when: ['Sent at', 'সময়'],
  request: ['Request', 'অনুরোধ'],
  status: ['Status', 'অবস্থা'],
  wait: ['Response time', 'সাড়ার সময়'],
  waiting: ['Waiting', 'অপেক্ষমাণ'],
  sec: ['s', 'সেকেন্ড'],
  ok: ['Sent.', 'পাঠানো হয়েছে।'],
  fail: ['NOT sent. Press Send to try again.', 'পাঠানো হয়নি। আবার "পাঠান" চাপুন।'],
  cancelled: ['Cancelled. Nothing was sent.', 'বাতিল হয়েছে। কিছু পাঠানো হয়নি।'],
  timeout: ['Timed out. Nothing was sent.', 'সময় শেষ। কিছু পাঠানো হয়নি।'],
  loading: ['Loading…', 'লোড হচ্ছে…'],
  nohand: ['No hand', 'হাত দেখা যাচ্ছে না'],
  norequest: ['Hand seen, no request', 'হাত দেখা যাচ্ছে, কোনো অনুরোধ নেই'],
  stopped: ['Camera stopped. Use the buttons.', 'ক্যামেরা বন্ধ। বোতাম ব্যবহার করুন।'],
  nocam: ['Camera gestures unavailable. Use the buttons.', 'ক্যামেরা ব্যবহার করা যাচ্ছে না। বোতাম ব্যবহার করুন।'],
  come: ['Please come', 'দয়া করে আসুন'],
  water: ['I need water', 'আমার পানি দরকার'],
  discomfort: ['I am uncomfortable', 'আমার অস্বস্তি হচ্ছে'],
  toilet: ['I need the toilet', 'আমি টয়লেটে যাব'],
  hungry: ['I am hungry', 'আমার খিদে পেয়েছে'],
  pain: ['I am in pain', 'আমার ব্যথা হচ্ছে'],
  medicine: ['I need my medicine', 'আমার ওষুধ দরকার']
};
const bangla = localStorage.getItem("lang") === "bn";
export const t = key => WORDS[key][bangla ? 1 : 0];
export const locale = bangla ? "bn-BD" : "en-GB";
export const KINDS = ["come", "water", "discomfort", "toilet", "hungry", "pain", "medicine"];
export const ICON = { come: "✋", water: "✊", discomfort: "✌️", toilet: "👌", hungry: "🤙", pain: "🤘", medicine: "☝️" };
export const PICTURE = { come: "🙋", water: "💧", discomfort: "😣", toilet: "🚻", hungry: "🍚", pain: "🤕", medicine: "💊" };
export const TEXT = Object.fromEntries(KINDS.map(k => [k, t(k)]));

document.documentElement.lang = bangla ? "bn" : "en";
document.querySelectorAll("[data-t]").forEach(e => e.textContent = t(e.dataset.t));
const toggle = Object.assign(document.createElement("button"), { textContent: bangla ? "English" : "বাংলা", type: "button" });
toggle.onclick = () => { localStorage.setItem("lang", bangla ? "en" : "bn"); location.reload(); };
document.querySelector("header").append(toggle);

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
