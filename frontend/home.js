import { $, api, home, t } from "./common.js";
let registering = false;
api("me").then(u => location.href = home(u.role)).catch(() => {});
$("switch").onclick = () => {
  registering = !registering;
  $("extra").hidden = !registering;
  $("heading").textContent = t(registering ? "create" : "login");
  $("switch").textContent = t(registering ? "have" : "create");
};
$("form").onsubmit = async event => {
  event.preventDefault();
  try {
    const user = await api(registering ? "register" : "login", Object.fromEntries(new FormData($("form"))));
    location.href = home(user.role);
  } catch (e) { $("error").textContent = e.message; }
};
