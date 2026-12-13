import { FilesetResolver, HandLandmarker } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";
import { normalize, softmax, HoldDetector } from "./logic.js";

const $ = id => document.getElementById(id);
const NAMES = { come_palm: "Please come (open palm)", water_fist: "I need water (fist)",
  discomfort_peace: "I am uncomfortable (peace)", confirm_like: "Confirm (thumbs up)",
  cancel_dislike: "Cancel (thumbs down)" };
const detector = new HoldDetector(1500);
const video = $("video"), canvas = $("overlay"), ctx = canvas.getContext("2d");
let session, config, landmarker, pending = null, test = null, lastFrame = -1;
const rows = [];

async function load() {
  ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
  config = await (await fetch("model/model_config.json")).json();
  session = await ort.InferenceSession.create("model/gesture_model.onnx");
  const files = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
  landmarker = await HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task" },
    runningMode: "VIDEO", numHands: 1 });
  for (const [k, v] of Object.entries(NAMES)) $("target").add(new Option(v, k));
  $("start").disabled = false;
  $("status").textContent = `Ready. Confidence threshold ${config.threshold}.`;
}

async function startCamera() {
  $("start").disabled = true;
  try {
    video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
    video.srcObject.getVideoTracks()[0].onended = () => stop("Camera disconnected. Reload the page.");
    await video.play();
  } catch (e) { $("start").disabled = false; return stop(`Camera unavailable: ${e.message}`); }
  canvas.width = video.videoWidth; canvas.height = video.videoHeight;
  $("status").textContent = "Camera on. Hold a gesture for 1.5 seconds.";
  $("trial").disabled = $("free").disabled = false;
  loop();
}

function stop(message) {
  $("status").textContent = message;
  $("trial").disabled = $("free").disabled = true;
  detector.reset(); clearPending(); test = null;
}

async function loop() {
  try {
    if (video.currentTime !== lastFrame) {
      lastFrame = video.currentTime;
      await step(performance.now());
    }
    tick(performance.now());
  } catch (e) { return stop(`Error: ${e.message}`); }
  requestAnimationFrame(loop);
}

async function step(t) {
  const hand = landmarker.detectForVideo(video, t).landmarks[0];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  let label = null, text = "No hand";
  if (hand) {
    ctx.fillStyle = "#22c55e";
    for (const p of hand) ctx.fillRect(p.x * canvas.width - 3, p.y * canvas.height - 3, 6, 6);
    const out = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", normalize(hand), [1, 42]) });
    const p = softmax(out[session.outputNames[0]].data);
    const i = p.indexOf(Math.max(...p)), name = config.labels[i];
    if (name !== "none" && p[i] >= config.threshold) label = name;
    text = `${label ? NAMES[label] : "No request"} · ${(p[i] * 100).toFixed(0)}%`;
  }
  $("live").textContent = text;
  const fired = detector.update(label, t);
  $("hold").value = detector.progress;
  if (fired) onHold(fired);
}

function onHold(g) {
  if (test) {
    if (test.type === "free") { test.count++; $("result").textContent = `False triggers: ${test.count} (${NAMES[g]})`; }
    else finishTrial(g);
    return;
  }
  if (!pending) {
    if (g === "confirm_like" || g === "cancel_dislike") return;
    pending = { g, at: performance.now() };
    $("ask").textContent = `${NAMES[g]}?`; $("pending").hidden = false;
  } else if (g === "confirm_like" || g === pending.g) confirmPending();
  else if (g === "cancel_dislike") { log(`Cancelled: ${NAMES[pending.g]}`); clearPending(); }
}

const log = s => { const li = document.createElement("li"); li.textContent = `${new Date().toLocaleTimeString()} ${s}`; $("log").prepend(li); };
const clearPending = () => { pending = null; $("pending").hidden = true; };
function confirmPending() { if (pending) { log(`Confirmed (test only): ${NAMES[pending.g]}`); clearPending(); } }

function tick(t) {
  if (pending && t - pending.at > 10000) { log("Timed out, not sent"); clearPending(); }
  if (test?.type === "trial" && t - test.at > 5000) finishTrial(null);
}

function record(type, target, got, seconds) {
  rows.push({ person: $("person").value.trim(), light: $("light").value, type, target, got, seconds });
  const trials = g => rows.filter(r => r.type === "trial" && r.target === g);
  $("summary").replaceChildren(...Object.keys(NAMES).filter(g => trials(g).length).map(g => {
    const r = trials(g), ok = r.filter(x => x.got === g).length, miss = r.filter(x => !x.got).length;
    const tr = document.createElement("tr");
    for (const v of [NAMES[g], ok, r.length - ok - miss, miss]) tr.insertCell().textContent = v;
    return tr;
  }));
  const free = rows.filter(r => r.type === "free");
  if (free.length) {
    const n = free.reduce((a, r) => a + r.got, 0), min = free.reduce((a, r) => a + r.seconds, 0) / 60;
    $("freesum").textContent = `Free movement: ${n} false triggers in ${min.toFixed(1)} min`;
  }
}

function finishTrial(got) {
  const { target, at } = test; test = null;
  record("trial", target, got, +((performance.now() - at) / 1000).toFixed(1));
  $("result").textContent = got === target ? "Correct" : got ? `Wrong: ${NAMES[got]}` : "Missed";
  $("trial").disabled = $("free").disabled = false;
}

$("trial").onclick = () => {
  clearPending(); detector.reset();
  test = { type: "trial", target: $("target").value, at: performance.now() };
  $("result").textContent = "Do the gesture now";
  $("trial").disabled = $("free").disabled = true;
};
$("free").onclick = () => {
  if (test) {
    record("free", "", test.count, Math.round((performance.now() - test.at) / 1000));
    test = null; $("free").textContent = "Start free-movement test"; $("trial").disabled = false;
  } else {
    clearPending(); detector.reset();
    test = { type: "free", count: 0, at: performance.now() };
    $("free").textContent = "Stop free-movement test"; $("trial").disabled = true;
    $("result").textContent = "Move normally. Do not make request gestures.";
  }
};
$("download").onclick = () => {
  const keys = ["person", "light", "type", "target", "got", "seconds"];
  const csv = [keys, ...rows.map(r => keys.map(k => String(r[k] ?? "").replace(/[,\n]/g, " ")))].map(r => r.join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "gesture_test.csv"; a.click();
};
$("yes").onclick = confirmPending;
$("no").onclick = () => { log("Cancelled"); clearPending(); };
$("start").onclick = startCamera;
load().catch(e => $("status").textContent = `Could not load: ${e.message}. Check your internet connection.`);
