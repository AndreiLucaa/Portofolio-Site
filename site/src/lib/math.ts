export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/* A spring that keeps its velocity when its target changes. */
export class Spring {
  target: number;
  velocity = 0;

  constructor(
    public value: number,
    private stiffness: number,
    private damping: number,
  ) {
    this.target = value;
  }

  get settled() {
    return Math.abs(this.target - this.value) < 1e-4 && Math.abs(this.velocity) < 1e-3;
  }

  step(dt: number) {
    const steps = Math.ceil(dt / 0.008);
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const force = (this.target - this.value) * this.stiffness - this.velocity * this.damping;
      this.velocity += force * h;
      this.value += this.velocity * h;
    }
  }

  jump(value: number) {
    this.value = this.target = value;
    this.velocity = 0;
  }
}
