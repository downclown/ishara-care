import { $, TEXT, t, locale, el, start } from "./common.js";
start("caregiver", all => $("rows").replaceChildren(...all.map(r => {
  const tr = el("tr", "");
  const wait = r.acknowledged ? `${Math.round(r.acknowledged - r.created)} ${t("sec")}` : t("waiting");
  tr.append(...[new Date(r.created * 1000).toLocaleString(locale), r.patient, TEXT[r.kind], t({ sent: "new", acknowledged: "seen", resolved: "resolved" }[r.status]), wait].map(v => el("td", v)));
  return tr;
})));
