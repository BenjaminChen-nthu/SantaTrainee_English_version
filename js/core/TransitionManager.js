// TransitionManager.js - 1:1 port of src/core/TransitionManager.hpp

export class TransitionManager {
  constructor() {
    this.active = false;
    this.midpointFired = false;
    this.elapsed = 0;
    this.duration = 1.0;
    this.onMidpoint = null;
  }

  isActive() {
    return this.active;
  }

  start(totalDurationSec, midpointCallback) {
    if (this.active) return;
    this.active = true;
    this.midpointFired = false;
    this.elapsed = 0;
    this.duration = totalDurationSec > 0.05 ? totalDurationSec : 1.0;
    this.onMidpoint = midpointCallback;
  }

  update(dt) {
    if (!this.active) return;
    this.elapsed += dt;
    const half = this.duration * 0.5;
    if (!this.midpointFired && this.elapsed >= half) {
      this.midpointFired = true;
      if (this.onMidpoint) this.onMidpoint();
    }
    if (this.elapsed >= this.duration) {
      this.active = false;
      this.onMidpoint = null;
    }
  }

  render(g, screenW, screenH) {
    if (!this.active) return;
    const half = this.duration * 0.5;
    let x = 0;
    if (this.elapsed <= half) {
      const t = this.elapsed / half;
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) * 0.5;
      x = screenW * (1 - ease);
    } else {
      const t = Math.min(1, (this.elapsed - half) / half);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) * 0.5;
      x = -screenW * ease;
    }
    g.fillStyle = 'rgb(12, 16, 26)';
    g.fillRect(x, 0, screenW, screenH);
  }
}
