// Pure logic, shared by the page and the tests.

// Same as features.py: each axis scaled to [0, 1] separately.
export function normalize(hand) {
  const xs = hand.map(p => p.x), ys = hand.map(p => p.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0 + 1e-6, h = Math.max(...ys) - y0 + 1e-6;
  return Float32Array.from(hand.flatMap(p => [(p.x - x0) / w, (p.y - y0) / h]));
}

export function softmax(logits) {
  const top = Math.max(...logits);
  const e = Array.from(logits, v => Math.exp(v - top));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map(v => v / sum);
}

// Fires once when a gesture is held for holdMs. Short flickers (< gapMs) are ignored.
// The same gesture can fire again only after it has been released.
export class HoldDetector {
  constructor(holdMs = 1500, gapMs = 250) { this.holdMs = holdMs; this.gapMs = gapMs; this.reset(); }
  reset() { this.label = null; this.start = 0; this.seen = 0; this.fired = false; this.progress = 0; }
  update(label, t) {               // label: gesture name, or null for none / no hand
    const stalled = t - this.seen > this.gapMs;
    if (label === this.label && !stalled) this.seen = t;
    else if (this.label === null || stalled) {
      this.label = label; this.start = t; this.seen = t; this.fired = false;
    }
    const current = this.label !== null && label === this.label;
    this.progress = current ? Math.min(1, (t - this.start) / this.holdMs) : 0;
    if (current && !this.fired && this.progress >= 1) { this.fired = true; return this.label; }
    return null;
  }
}
