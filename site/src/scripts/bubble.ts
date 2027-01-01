/**
 * Aqus's strip, live: a bubble of clear glass with the tower's windows reflected across it, and Agustín's Mii out of
 * focus behind it. The bubble hangs from a spring and its outline wobbles on two more. It leans to the pointer, feels
 * the scroll, and a press runs through it as a ripple.
 * All sizes are in units of the strip, which is 140 tall. The textures hold no colour: in the Mii, red is light and
 * green and blue its shape, near and far out of focus. In the windows, red, green and blue go from sharp to blurred.
 */
const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const GLASS = `precision highp float;
uniform vec2 home,size,centre,stretch,lean,touch;uniform float k,time,seed,radius,w2,w3,ring,ringAt,fadeFrom,wide;uniform sampler2D mii,wall;
float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
vec3 ink(float l){vec3 a=vec3(.012,.047,.141),b=vec3(.039,.137,.345),c=vec3(.122,.373,.682),d=vec3(.475,.714,.918),e=vec3(.827,.925,.988),f=vec3(.973,.992,1.);
 if(l<.16)return mix(a,b,l/.16);if(l<.42)return mix(b,c,(l-.16)/.26);if(l<.68)return mix(c,d,(l-.42)/.26);if(l<.88)return mix(d,e,(l-.68)/.2);return mix(e,f,clamp((l-.88)/.12,0.,1.));}
// the tower's own windows, straightened from the photo: red sharp, green soft, blue far out of focus
vec3 tower(vec2 c){return texture2D(wall,c*vec2(.25,.5)).rgb;}
// everything behind the glass, already out of focus
float behind(vec2 p,float lens){
 vec2 h=p-home;
 float fade=smoothstep(fadeFrom,fadeFrom+300.,p.x);
 vec2 w=vec2(h.x*.0125-lean.x*.05,(h.y+.34*h.x)*.0135-lean.y*.04);w.x*=1.+h.x*.0006;
 float l=tower(w).b*.30*fade;
 l+=(.6+.4*fade)*.52*exp(-dot(h/vec2(135.,95.),h/vec2(135.,95.)))+.13*exp(-pow((h.x+40.)/300.,2.));
 vec2 mp=(h+vec2(lean.x*10.,lean.y*4.))/.86;vec2 uv=(mp+vec2(100.,87.))/vec2(200.,160.);
 if(uv.x>0.&&uv.x<1.&&uv.y>0.){uv.y=min(uv.y,.995);vec3 t=texture2D(mii,uv).rgb;float b=mix(t.b,t.g,lens);l=mix(l,.012+t.r*.55,b);}
 return l;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,size.y*k-gl_FragCoord.y)/k;
 vec2 q=p-centre;float sl=length(stretch);if(sl>.001){vec2 n=stretch/sl;float al=dot(q,n);vec2 ac=q-n*al;q=n*al/(1.+sl)+ac*(1.+sl*.7);}
 vec2 e=q/vec2(wide,1.);float a=atan(e.y,e.x);
 float o=1.+(.04+.015*sin(time*.5))*cos(2.*a+.9+time*.21)+.03*cos(3.*a-.6-time*.27)+w2*cos(2.*a)+w3*cos(3.*a+1.2);
 float rho=length(e)/(radius*o),d=(1.-rho)*radius;
 float td=length(p-touch),rip=ring*sin((td-ringAt)*.16)*exp(-pow((td-ringAt)/26.,2.));
 float l=behind(p,0.);
 // the light the glass throws around itself
 l+=.20*exp(-max(-d,0.)/20.)*step(d,0.);
 float m=smoothstep(-.8,.8,d);
 if(m>0.){
  float r=min(rho,.999),z=sqrt(1.-r*r);vec2 dir=e/max(length(e),.001);vec2 push=rip*9.*normalize(p-touch+.001);
  // through the glass: bent at the edge, a little clearer in the middle
  float g=behind(centre+(p-centre)*(.92-.26*pow(r,6.))+push,1.)*(.96-.25*pow(r,4.));
  // on the glass: the mirror direction of a ball, so the rows bow and crowd to the edge
  float bow=asin(r)*1.05+.55*pow(r,6.);vec2 v=dir*bow*vec2(1.28,1.)+push*.018;
  v+=vec2(lean.x*.34+time*.012,lean.y*.16);v.y+=.20*v.x;
  vec3 t=tower(v*vec2(1.28,1.25)+vec2(.35,.15));
  float soft=mix(t.r,t.g,.85-.25*r);
  // one side faces the tower, the far side catches it again, weaker
  float face=1.-smoothstep(-.75,1.15,dot(e/radius,normalize(vec2(.8,.55))));
  float fres=pow(1.-z,1.15);
  float refl=soft*(.34+.66*face)*(.11+1.05*fres)+t.b*.12*face;
  g=g*(1.-.35*fres)+refl*.92;
  g+=rip*.20;
  // thin bright skin, and a dark line inside it
  g*=1.-.35*exp(-pow((d-5.)/3.5,2.));
  g+=(.35+.65*face)*exp(-max(d,0.)/1.7)+.22*exp(-max(d,0.)/9.);
  l=mix(l,g,m);}
 l*=1.-.45*smoothstep(size.x-250.,size.x-90.,p.x);
 float G=hash(floor(gl_FragCoord.xy/max(1.,k*.6))+seed)-.5;l=1.-exp(-max(l,0.)*1.55);l=clamp(l*1.12,0.,1.);
 vec3 c=ink(l);float L=dot(c,vec3(.33));gl_FragColor=vec4(c+G*.12*(.4+1.1*sqrt(max(L*(1.-L),0.))),1.);}`;
const UNIFORMS = ['home', 'size', 'centre', 'stretch', 'lean', 'touch', 'k', 'time', 'seed', 'radius', 'w2', 'w3', 'ring', 'ringAt', 'fadeFrom', 'wide', 'mii', 'wall'] as const;
const TALL = 140;
const within = (value: number, most: number) => Math.min(most, Math.max(-most, value));

async function picture(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function build(gl: WebGLRenderingContext): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, GLASS]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'The bubble did not compile');
  return program;
}

/** A value on a spring, and its speed. */
class Spring {
  at = 0;
  speed = 0;
  constructor(
    readonly stiff: number,
    readonly damp: number,
  ) {}
  step(to: number, seconds: number) {
    this.speed += ((to - this.at) * this.stiff - this.speed * this.damp) * seconds;
    this.at += this.speed * seconds;
  }
}

/** Starts the bubble in this element's canvas. Returns how to stop it. */
async function start(host: HTMLElement): Promise<() => void> {
  const canvas = host.querySelector('canvas')!;
  const [mii, wall] = await Promise.all([picture(host.dataset.mii!), picture(host.dataset.windows!)]);
  const gl = canvas.getContext('webgl', { antialias: false });
  if (!gl) throw new Error('No WebGL');
  const program = build(gl);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  const places = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]));
  const set = (name: (typeof UNIFORMS)[number], x: number, y?: number) =>
    y === undefined ? gl.uniform1f(places[name]!, x) : gl.uniform2f(places[name]!, x, y);
  ([[mii, gl.CLAMP_TO_EDGE], [wall, gl.REPEAT]] as const).forEach(([image, edge], unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, edge);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, edge);
  });
  gl.uniform1i(places.mii!, 0);
  gl.uniform1i(places.wall!, 1);

  let unit = 1, width = 1, phone = false, home = { x: 0, y: 0 };
  const x = new Spring(46, 6), y = new Spring(60, 6), oval = new Spring(90, 3.2), corner = new Spring(140, 3.6);
  let aim = { x: 0, y: 0 }, touch = { x: 0, y: 0 }, over = false, ring = 0, ringAt = 0;

  const draw = (time: number) => {
    const swing = { x: x.speed / 1100, y: y.speed / 900 };
    const less = Math.min(1, 0.22 / (Math.hypot(swing.x, swing.y) || 1));
    set('home', home.x + x.at * 0.45, home.y);
    set('centre', home.x + x.at + Math.sin(time * 0.6) * 5, home.y + y.at + Math.sin(time * 0.83) * 3);
    set('stretch', swing.x * less, swing.y * less);
    set('lean', x.at / 46, y.at / 20 + Math.sin(time * 0.83) * 0.1);
    set('touch', touch.x, touch.y);
    set('time', time);
    set('seed', Math.floor(time * 12) % 64);
    set('w2', oval.at);
    set('w3', corner.at);
    set('ring', ring);
    set('ringAt', ringAt);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  let clock = 0;
  const resize = () => {
    const { clientWidth, clientHeight } = host;
    if (!clientWidth || !clientHeight) return;
    const density = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(clientWidth * density);
    canvas.height = Math.round(clientHeight * density);
    gl.viewport(0, 0, canvas.width, canvas.height);
    unit = clientHeight / TALL;
    width = clientWidth / unit;
    phone = clientWidth <= 760;
    home = { x: width * (phone ? 0.63 : 0.66), y: TALL * 0.49 };
    set('size', width, TALL);
    set('k', density * unit);
    set('radius', TALL * (phone ? 0.56 : 0.57));
    set('wide', phone ? 1.2 : 1.75);
    set('fadeFrom', width * (phone ? 0.2 : 0.34));
    draw(clock);
  };
  const size = new ResizeObserver(resize);
  size.observe(host);
  resize();
  host.classList.add('is-live');

  const listening = new AbortController();
  const options = { passive: true, signal: listening.signal };
  canvas.addEventListener('webglcontextlost', () => host.classList.remove('is-live'), options);
  const end = () => {
    listening.abort();
    size.disconnect();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return end;

  const strip = host.parentElement!;
  const place = (event: PointerEvent) => {
    const box = host.getBoundingClientRect();
    return { x: (event.clientX - box.left) / unit, y: (event.clientY - box.top) / unit };
  };
  const follow = (event: PointerEvent) => {
    const to = place(event);
    const far = { x: to.x - home.x, y: to.y - home.y };
    const pull = Math.exp(-((far.x / (width * 0.45)) ** 2));
    aim = { x: within(far.x / 190, 1) * (phone ? 24 : 46) * (0.35 + 0.65 * pull), y: within(far.y / 70, 1) * 13 };
    if (!over) {
      oval.speed += 1.1;
      corner.speed -= 0.8;
    }
    over = true;
  };
  const leave = () => {
    if (!over) return;
    aim = { x: 0, y: 0 };
    over = false;
    oval.speed -= 0.9;
    corner.speed += 0.7;
  };
  strip.addEventListener('pointermove', follow, options);
  strip.addEventListener('pointerleave', leave, options);
  strip.addEventListener('pointercancel', leave, options);
  strip.addEventListener('pointerdown', (event) => {
    follow(event);
    touch = place(event);
    ring = 1;
    ringAt = 0;
    oval.speed += 2.6;
    corner.speed += 2;
  }, options);
  let lastScroll = scrollY;
  window.addEventListener('scroll', () => {
    const moved = within(scrollY - lastScroll, 60);
    lastScroll = scrollY;
    y.speed -= moved * 3.2;
    oval.speed += moved * 0.03;
  }, options);

  let frame = 0, before = 0;
  const move = (now: number) => {
    frame = requestAnimationFrame(move);
    const seconds = Math.min(0.05, (now - before) / 1000);
    before = now;
    clock += seconds;
    // In small steps, so that the springs stay calm when frames are slow.
    for (let i = 0; i < 4; i++) {
      x.step(aim.x, seconds / 4);
      y.step(aim.y, seconds / 4);
      oval.step(0, seconds / 4);
      corner.step(0, seconds / 4);
    }
    oval.at = within(oval.at, 0.16);
    corner.at = within(corner.at, 0.12);
    ringAt += seconds * 190;
    ring *= Math.exp(-seconds * 1.5);
    draw(clock);
  };
  const seen = new IntersectionObserver((entries) => {
    cancelAnimationFrame(frame);
    if (!entries.at(-1)!.isIntersecting) return;
    before = performance.now();
    frame = requestAnimationFrame(move);
  });
  seen.observe(host);
  return () => {
    cancelAnimationFrame(frame);
    seen.disconnect();
    end();
  };
}

export class GlassBubble extends HTMLElement {
  #near?: IntersectionObserver;
  #stop?: () => void;

  /** Starts when it is near. The still picture under the canvas stays if it can't. */
  connectedCallback() {
    this.#near = new IntersectionObserver(
      (entries) => {
        if (!entries.at(-1)!.isIntersecting) return;
        this.#near?.disconnect();
        start(this)
          .then((stop) => (this.isConnected ? (this.#stop = stop) : stop()))
          .catch((error) => console.warn('The bubble stays still:', error));
      },
      { rootMargin: '400px' },
    );
    this.#near.observe(this);
  }

  disconnectedCallback() {
    this.#near?.disconnect();
    this.#stop?.();
  }
}

if (!customElements.get('glass-bubble')) customElements.define('glass-bubble', GlassBubble);
