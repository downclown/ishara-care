import { $, TEXT, api, el, start } from "./common.js";
let audio, seen = 0, last = "";

$("sound").onclick = () => { audio = new AudioContext(); $("sound").hidden = true; };
function beep() {
  if (!audio) return;
  const tone = audio.createOscillator(); tone.connect(audio.destination);
  tone.start(); tone.stop(audio.currentTime + 0.4);
}

const refresh = await start("caregiver", all => {
  const active = all.filter(r => r.status !== "resolved");
  const newest = Math.max(0, ...active.filter(r => r.status === "sent").map(r => r.id));
  if (newest > seen) { beep(); seen = newest; }
  $("empty").hidden = active.length > 0;
  const now = JSON.stringify(active);
  if (now === last) return;              // do not rebuild buttons while someone is clicking
  last = now;
  $("list").replaceChildren(...active.map(r => {
    const li = el("li", "", { className: r.status });
    const action = r.status === "sent" ? "acknowledge" : "resolve";
    const button = el("button", action === "acknowledge" ? "Acknowledge" : "Mark resolved");
    button.onclick = async () => {
      button.disabled = true;
      await api(`requests/${r.id}/${action}`, null, "POST").catch(e => alert(e.message));
      last = ""; refresh();
    };
    li.append(el("h2", TEXT[r.kind]), el("p", `${r.patient} · ${new Date(r.created * 1000).toLocaleTimeString()} · ${r.status}`), button);
    return li;
  }));
});
