import { $, TEXT, KINDS, ICON, PICTURE, t, api, el, start } from "./common.js";
import { normalize, softmax, HoldDetector } from "./logic.js";

const GESTURES = { come_palm: "come", water_fist: "water", discomfort_peace: "discomfort",
  toilet_ok: "toilet", hungry_call: "hungry", pain_rock: "pain", medicine_one: "medicine" };
const CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
let pending = null, timer, sending = false;

const refresh = await start("patient", all => $("list").replaceChildren(...all.slice(0, 5).map(r =>
  el("li", `${TEXT[r.kind]}: ${t(r.status)}`, { className: r.status }))));

for (const k of KINDS) {
  const button = el("button", "", { onclick: () => choose(k) });
  button.dataset.kind = k;
  button.append(el("span", PICTURE[k], { className: "icon" }), el("span", TEXT[k]));
  $("buttons").append(button);
}
for (const [hand, meaning] of [...KINDS.map(k => [ICON[k], TEXT[k]]), ["👍", t("send")], ["👎", t("cancel")]]) {
  const item = el("div", "");
  item.append(el("span", hand, { className: "icon" }), el("span", meaning));
  $("guide").append(item);
}
function choose(kind) {
  if (sending) return;
  pending = { kind, client_id: `${Date.now()}-${Math.random().toString(36).slice(2)}` };
  $("ask").textContent = `${TEXT[kind]}?`; $("pending").hidden = false; $("message").textContent = "";
  clearTimeout(timer); timer = setTimeout(() => cancel(t("timeout")), 10000);
}
function cancel(text = t("cancelled")) {
  clearTimeout(timer); pending = null; $("pending").hidden = true; $("message").textContent = text;
}
async function send() {
  if (!pending || sending) return;
  sending = true; clearTimeout(timer);
  try { await api("requests", pending); cancel(t("ok")); refresh(); }
  catch { $("message").textContent = t("fail"); }
  sending = false;
}
$("yes").onclick = send;
$("no").onclick = () => cancel();

$("camera").onclick = async () => {
  $("camera").disabled = true; $("live").textContent = t("loading");
  try {
    const { FilesetResolver, HandLandmarker } = await import(`${CDN}/vision_bundle.mjs`);
    ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
    const config = await (await fetch("model/model_config.json")).json();
    const session = await ort.InferenceSession.create("model/gesture_model.onnx");
    const landmarker = await HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(`${CDN}/wasm`), {
      baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task" },
      runningMode: "VIDEO", numHands: 1 });
    const video = $("video"), hold = new HoldDetector(1500);
    video.srcObject = await navigator.mediaDevices.getUserMedia({ video: true });
    await video.play();
    const loop = async () => {
      if (!video.srcObject.active) { $("live").textContent = t("stopped"); return; }
      const now = performance.now(), hand = landmarker.detectForVideo(video, now).landmarks[0];
      let label = null;
      if (hand) {
        const out = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", normalize(hand), [1, 42]) });
        const p = softmax(out[session.outputNames[0]].data), i = p.indexOf(Math.max(...p));
        if (config.labels[i] !== "none" && p[i] >= config.threshold) label = config.labels[i];
      }
      $("live").textContent = !hand ? t("nohand") : !label ? t("norequest") : GESTURES[label] ? TEXT[GESTURES[label]] : t(label === "confirm_like" ? "send" : "cancel");
      const fired = hold.update(label, now);
      $("hold").value = hold.progress;
      if (fired === "confirm_like") send();
      else if (fired === "cancel_dislike") { if (pending) cancel(); }
      else if (fired) pending?.kind === GESTURES[fired] ? send() : choose(GESTURES[fired]);
      requestAnimationFrame(loop);
    };
    loop();
  } catch (e) {
    $("live").textContent = `${t("nocam")} (${e.message})`;
    $("camera").disabled = false;
  }
};
