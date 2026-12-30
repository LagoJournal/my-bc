/**
 * A field of dots moved by money. Each payment is a drop: its waves travel out, and a bigger amount makes
 * a stronger one. A refused payment sends its waves back in. The dots grow where the waves meet.
 */
const MOST = 16;

const VERTEX = 'attribute vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }';
const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float scale, clock, gap;
uniform int count;
uniform vec4 drops[${MOST}]; // x, y, strength, way
uniform vec2 rings[${MOST}]; // when it fell, how far it reaches
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * scale - gl_FragCoord.y) / scale;
  // The nearest dot, on rows that are shifted by half a dot.
  vec2 cell = vec2(gap, gap * 1.732);
  vec2 a = (floor(p / cell) + .5) * cell;
  vec2 b = floor(p / cell + .5) * cell;
  vec2 dot_ = distance(p, a) < distance(p, b) ? a : b;
  float sum = 0., total = 0.;
  for (int i = 0; i < ${MOST}; i++) {
    if (i >= count) break;
    vec4 d = drops[i];
    float far = distance(dot_, d.xy);
    float strength = d.z * exp(-far / rings[i].y);
    float age = clock - rings[i].x;
    strength *= smoothstep(0., 60., age * 90. - far);
    sum += strength * cos(far * mix(.1, .05, d.z) - clock * d.w * .9);
    total += strength;
  }
  float level = clamp(.42 + .62 * sum / (pow(total, .62) + .12), 0., 1.);
  float radius = gap * (.05 + .53 * pow(level, 1.5));
  float ink = 1. - smoothstep(radius - .6 / scale, radius + .6 / scale, distance(p, dot_));
  vec3 dim = vec3(.16, .38, .43), lit = vec3(.608, .914, .949);
  gl_FragColor = vec4(mix(dim, lit, min(1., .1 + level)) * ink, ink);
}`;

interface Drop { x: number; y: number; strength: number; way: number; reach: number; fell: number }

const strengthOf = (amount: number) => Math.min(1, 0.25 + Math.sqrt(amount / 1200));

class WaveField extends HTMLElement {
  #stop?: AbortController;

  connectedCallback() {
    const canvas = this.querySelector('canvas')!;
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true });
    if (!gl) return;
    const { signal } = (this.#stop = new AbortController());
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'at');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const at = { size: uniform('size'), scale: uniform('scale'), clock: uniform('clock'), gap: uniform('gap'), count: uniform('count'), drops: uniform('drops'), rings: uniform('rings') };

    const paid: { amount: number; fell: number }[] = [];
    let drops: Drop[] = [];
    let clock = 0;
    let frame = 0;
    let before = 0;

    const draw = () => {
      gl.uniform1f(at.clock, clock);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const measure = () => {
      const { width, height } = this.getBoundingClientRect();
      if (!width || !height) return;
      const scale = Math.min(devicePixelRatio, 2, 4096 / height);
      canvas.width = width * scale;
      canvas.height = height * scale;
      gl.viewport(0, 0, canvas.width, canvas.height);
      drops = this.#day(width, paid);
      gl.uniform2f(at.size, width, height);
      gl.uniform1f(at.scale, scale);
      gl.uniform1f(at.gap, width < 760 ? 7 : 8.6);
      gl.uniform1i(at.count, drops.length);
      if (drops.length) {
        gl.uniform4fv(at.drops, drops.flatMap(({ x, y, strength, way }) => [x, y, strength, way]));
        gl.uniform2fv(at.rings, drops.flatMap(({ fell, reach }) => [fell, reach]));
      }
      draw();
    };
    const move = (now: number) => {
      clock += Math.min(0.05, (now - before) / 1000);
      before = now;
      draw();
      frame = requestAnimationFrame(move);
    };

    const sized = new ResizeObserver(measure);
    sized.observe(this);
    // It only moves while it can be seen.
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry!.isIntersecting || still) return;
      before = performance.now();
      frame = requestAnimationFrame(move);
    });
    seen.observe(this);
    signal.addEventListener('abort', () => {
      cancelAnimationFrame(frame);
      sized.disconnect();
      seen.disconnect();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    });

    // "Pay it yourself" on the dashboard drops a new wave.
    const dashboard = this.querySelector('iframe');
    addEventListener('message', ({ source, origin, data }) => {
      if (source !== dashboard?.contentWindow || origin !== location.origin || !(data?.paid > 0)) return;
      paid.push({ amount: data.paid / 1e6, fell: still ? -1e4 : clock });
      measure();
    }, { signal });
  }

  /** Around the dashboard: the day runs from left to right, and the money falls above and below it by turns. */
  #day(width: number, paid: { amount: number; fell: number }[]): Drop[] {
    const frame = this.querySelector('iframe')!;
    const [left, top] = [frame.offsetLeft, frame.offsetTop];
    const day = JSON.parse(this.dataset.drops!) as { day: number; amount: number; way: number }[];
    const now = Number(this.dataset.now);
        return [
      ...day.map((drop) => ({ ...drop, fell: -1e4 })),
      ...paid.map((drop) => ({ ...drop, day: now, way: 1 })),
    ].slice(-MOST).map(({ day, amount, way, fell }, i) => {
      const strength = strengthOf(amount);
      return {
        x: left + day * (width - 2 * left),
        y: i % 2 ? top + frame.offsetHeight : top,
        strength, way, fell,
        reach: 160 + 420 * strength,
      };
    });
  }

  disconnectedCallback() {
    this.#stop?.abort();
  }
}

if (!customElements.get('wave-field')) customElements.define('wave-field', WaveField);
