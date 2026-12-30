/**
 * An old analog screen. It takes a flat drawing and gives it what a tube does to it: light that fades slowly, a
 * glow around bright lines, colours that don't quite meet, scan lines and grain. Black comes out transparent, so
 * the picture sits straight on the page.
 */
const CORNERS = `#version 300 es
in vec2 at; out vec2 uv;
void main() { uv = at * .5 + .5; gl_Position = vec4(at, 0, 1); }`;

const KEEP = `#version 300 es
precision mediump float;
in vec2 uv; out vec4 light;
uniform sampler2D scene, last; uniform float fade;
void main() {
  vec3 now = texture(scene, vec2(uv.x, 1. - uv.y)).rgb;
  light = vec4(max(now, texture(last, uv).rgb * fade - .006), 1);
}`;

const TUBE = `#version 300 es
precision highp float;
in vec2 uv; out vec4 light;
uniform sampler2D kept; uniform vec2 size; uniform float time, dot;
float grain(vec2 p) { return fract(sin(p.x * 12.9898 + p.y * 78.233) * 43758.5453); }
void main() {
  vec2 c = uv - .5;
  vec2 p = .5 + c * (1. + .1 * vec2(c.y * c.y, c.x * c.x));
  // A slow band of bad reception that rolls up the screen.
  float roll = fract(p.y - time * .07);
  p.x += .004 * smoothstep(.04, 0., abs(roll - .5)) * sin(p.y * 240. + time * 30.);
  vec2 off = vec2(1.1 * dot / size.x, 0);
  vec3 ink = vec3(texture(kept, p + off).r, texture(kept, p).g, texture(kept, p - off).b);
  vec3 glow = textureLod(kept, p, 2.5).rgb * .4 + textureLod(kept, p, 4.).rgb * .55 + textureLod(kept, p, 5.5).rgb * .6;
  vec3 all = ink + glow;
  float line = .5 + .5 * cos(uv.y * size.y / dot * 6.2832 / 3.);
  all *= mix(.66, 1.12, line);
  all *= .86 + .28 * grain(floor(uv * size / dot) + floor(time * 24.) * 7.1);
  all *= 1. + .03 * sin(time * 47.);
  vec2 edge = smoothstep(vec2(0), vec2(.09), p) * smoothstep(vec2(0), vec2(.09), 1. - p);
  all *= edge.x * edge.y;
  all = min(all, 1.);
  light = vec4(all, max(all.r, max(all.g, all.b)) * .8);
}`;

export interface Screen {
  resize(): void;
  show(time: number): void;
  drop(): void;
}

/** Returns nothing where the browser has no WebGL. */
export function tube(canvas: HTMLCanvasElement, scene: HTMLCanvasElement, dot: number, fade: number): Screen | undefined {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
  if (!gl) return;
  const program = (source: string) => {
    const made = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, source]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    gl.bindAttribLocation(made, 0, 'at');
    gl.linkProgram(made);
    return made;
  };
  const keep = program(KEEP);
  const finish = program(TUBE);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const texture = (small: number) => {
    const made = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, small);
    return made;
  };
  // Faint lines have to arrive faint.
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const drawing = texture(gl.LINEAR);
  let kept = [0, 1].map(() => ({ image: texture(gl.LINEAR_MIPMAP_LINEAR), into: gl.createFramebuffer()! }));
  const set = (of: WebGLProgram, name: string, ...value: number[]) => {
    const place = gl.getUniformLocation(of, name);
    if (value.length > 1) gl.uniform2f(place, value[0]!, value[1]!);
    else gl.uniform1f(place, value[0]!);
  };
  return {
    resize() {
      for (const { image, into } of kept) {
        gl.bindTexture(gl.TEXTURE_2D, image);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, into);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
      }
    },
    show(time) {
      const [last, next] = kept as [(typeof kept)[0], (typeof kept)[0]];
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, drawing);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, last.image);
      gl.useProgram(keep);
      gl.uniform1i(gl.getUniformLocation(keep, 'last'), 1);
      set(keep, 'fade', fade);
      gl.bindFramebuffer(gl.FRAMEBUFFER, next.into);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, next.image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(finish);
      set(finish, 'size', canvas.width, canvas.height);
      set(finish, 'time', time % 600);
      set(finish, 'dot', dot);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      kept = [next, last];
    },
    drop: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}
