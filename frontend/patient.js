import { $, TEXT, api, el, start } from "./common.js";
import { normalize, softmax, HoldDetector } from "./logic.js";

const GESTURES = { come_palm: "come", water_fist: "water", discomfort_peace: "discomfort",
  toilet_ok: "toilet", hungry_call: "hungry", pain_rock: "pain", medicine_one: "medicine" };
const STATUS = { sent: "Sent, waiting", acknowledged: "Your caregiver has seen it", resolved: "Done" };
const CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
let pending = null, timer, sending = false;

const refresh = await start("patient", all => $("list").replaceChildren(...all.slice(0, 5).map(r =>
  el("li", `${TEXT[r.kind]}: ${STATUS[r.status]}`, { className: r.status }))));

function choose(kind) {
  if (sending) return;
  pending = { kind, client_id: `${Date.now()}-${Math.random().toString(36).slice(2)}` };
  $("ask").textContent = `${TEXT[kind]}?`; $("pending").hidden = false; $("message").textContent = "";
  clearTimeout(timer); timer = setTimeout(() => cancel("Timed out. Nothing was sent."), 10000);
}
function cancel(text = "Cancelled. Nothing was sent.") {
  clearTimeout(timer); pending = null; $("pending").hidden = true; $("message").textContent = text;
}
async function send() {
  if (!pending || sending) return;
  sending = true; clearTimeout(timer);
  try { await api("requests", pending); cancel("Sent."); refresh(); }
  catch { $("message").textContent = "NOT sent. Press Send to try again."; }
  sending = false;
}
document.querySelectorAll("[data-kind]").forEach(b => b.onclick = () => choose(b.dataset.kind));
$("yes").onclick = send;
$("no").onclick = () => cancel();

$("camera").onclick = async () => {
  $("camera").disabled = true; $("live").textContent = "Loading…";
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
      if (!video.srcObject.active) { $("live").textContent = "Camera stopped. Use the buttons."; return; }
      const t = performance.now(), hand = landmarker.detectForVideo(video, t).landmarks[0];
      let label = null;
      if (hand) {
        const out = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", normalize(hand), [1, 42]) });
        const p = softmax(out[session.outputNames[0]].data), i = p.indexOf(Math.max(...p));
        if (config.labels[i] !== "none" && p[i] >= config.threshold) label = config.labels[i];
      }
      $("live").textContent = !hand ? "No hand" : label ? label.replace("_", ": ") : "Hand seen, no request";
      const fired = hold.update(label, t);
      $("hold").value = hold.progress;
      if (fired === "confirm_like") send();
      else if (fired === "cancel_dislike") { if (pending) cancel(); }
      else if (fired) pending?.kind === GESTURES[fired] ? send() : choose(GESTURES[fired]);
      requestAnimationFrame(loop);
    };
    loop();
  } catch (e) {
    $("live").textContent = `Camera gestures unavailable (${e.message}). Use the buttons.`;
    $("camera").disabled = false;
  }
};
