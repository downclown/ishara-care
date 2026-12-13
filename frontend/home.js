import { $, api, home } from "./common.js";
let registering = false;
api("me").then(u => location.href = home(u.role)).catch(() => {});
$("switch").onclick = () => {
  registering = !registering;
  $("extra").hidden = !registering;
  $("heading").textContent = registering ? "Create an account" : "Log in";
  $("switch").textContent = registering ? "I already have an account" : "Create an account";
};
$("form").onsubmit = async event => {
  event.preventDefault();
  try {
    const user = await api(registering ? "register" : "login", Object.fromEntries(new FormData($("form"))));
    location.href = home(user.role);
  } catch (e) { $("error").textContent = e.message; }
};
