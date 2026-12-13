import { $, TEXT, el, start } from "./common.js";
start("caregiver", all => $("rows").replaceChildren(...all.map(r => {
  const tr = el("tr", "");
  const wait = r.acknowledged ? `${Math.round(r.acknowledged - r.created)} s` : "Waiting";
  tr.append(...[new Date(r.created * 1000).toLocaleString(), r.patient, TEXT[r.kind], r.status, wait].map(v => el("td", v)));
  return tr;
})));
