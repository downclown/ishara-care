import { $, TEXT, PICTURE, t, locale, api, el, start } from "./common.js";
let audio, waiting = [], last = "";

$("sound").onclick = () => { audio = new AudioContext(); $("sound").hidden = true; };
// Repeats until every new request is acknowledged. Pain gets a higher, triple beep.
setInterval(() => {
  const pain = waiting.some(r => r.kind === "pain");
  document.title = waiting.length ? `(${waiting.length}) Ishara Care` : "Ishara Care";
  if (!audio || !waiting.length) return;
  for (let i = 0; i < (pain ? 3 : 1); i++) {
    const tone = audio.createOscillator();
    tone.frequency.value = pain ? 880 : 520;
    tone.connect(audio.destination);
    tone.start(audio.currentTime + i * 0.35); tone.stop(audio.currentTime + i * 0.35 + 0.25);
  }
}, 4000);

const urgent = r => r.status === "sent" && r.kind === "pain";
const refresh = await start("caregiver", all => {
  const active = all.filter(r => r.status !== "resolved").sort((a, b) => urgent(b) - urgent(a));
  waiting = active.filter(r => r.status === "sent");
  $("empty").hidden = active.length > 0;
  const now = JSON.stringify(active);
  if (now === last) return;              // do not rebuild buttons while someone is clicking
  last = now;
  $("list").replaceChildren(...active.map(r => {
    const li = el("li", "", { className: urgent(r) ? "sent urgent" : r.status });
    const action = r.status === "sent" ? "acknowledge" : "resolve";
    const button = el("button", t(action === "acknowledge" ? "ack" : "resolve"));
    button.onclick = async () => {
      button.disabled = true;
      await api(`requests/${r.id}/${action}`, null, "POST").catch(e => alert(e.message));
      last = ""; refresh();
    };
    const title = `${urgent(r) ? t("urgent") + ": " : ""}${PICTURE[r.kind]} ${TEXT[r.kind]}`;
    const time = new Date(r.created * 1000).toLocaleTimeString(locale);
    li.append(el("h2", title), el("p", `${r.patient} · ${time} · ${t(r.status === "sent" ? "new" : "seen")}`), button);
    return li;
  }));
});
