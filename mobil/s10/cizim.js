// Ekrandaki önizleme ve kaydedilen video aynı koddan çizilir: ne görüyorsan o çıkar.
import { CanvasSink, VideoSampleSink } from 'mediabunny'
import { lut, kis } from './renk.js'
import { girdi, Hata } from './analiz.js'
import { bumKare, bumSira, FPS } from './plan.js'
import { yaziCiz, yaziBitti } from './yazi.js'

const VS = `#version 300 es
in vec2 p;out vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}`
const FS = `#version 300 es
precision highp float;precision highp sampler3D;in vec2 u;out vec4 o;uniform sampler2D t;uniform sampler3D l;uniform vec2 b,m,ky,bl;uniform float z,a,k,mod_,ek,zm,ay,mk,mq,or;
vec3 al(vec2 u){vec2 q=(u-.5)/(b*z)+m;
if(q.x<0.||q.x>1.||q.y<0.||q.y>1.){vec2 r=(u-.5)/(b/min(b.x,b.y)*1.05)+.5;vec3 c=vec3(0);for(int i=0;i<12;i++){float f=float(i)*.5236;c+=textureLod(t,clamp(r+vec2(cos(f),sin(f))*(i%2==0?.05:.025),0.,1.),5.).rgb;}return c/12.*.55;}
return texture(t,q).rgb;}
vec2 ayna(vec2 v){return 1.-abs(mod(v,2.)-1.);}
void main(){if(mod_>.5){vec4 c=texture(t,u);o=vec4(c.rgb,c.a*a);return;}
vec2 v=(u-.5)/zm+.5-ky;if(ay<.5&&(v.x<0.||v.x>1.||v.y<0.||v.y>1.))discard;
vec3 c=vec3(0);if(dot(bl,bl)>1e-6){float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5);for(int i=0;i<20;i++)c+=al(ayna(v+bl*((float(i)+j)/20.-.5)));c/=20.;}else c=al(ay>.5?ayna(v):v);
float s=1.;if(mk>1.5)s=1.-smoothstep(mq-.05,mq,length((u-.5)*vec2(or,1.))/length(vec2(or,1.)*.5));else if(mk>.5)s=1.-smoothstep(mq*1.2-.2,mq*1.2,u.x*.8+u.y*.2);
c=texture(l,c*(32./33.)+.5/33.).rgb;o=vec4(mix(vec3(ek),c,k),a*s);}`

/* Geçişler: q 0->1. katman(sahne, saydamlık, ışık, ek renk, {kaydırma, yakınlık, bulanıklık}) */
const yum = q => q * q * (3 - 2 * q)
const GECIS = {
  yumusak: (c, A, B, q, i) => { c.katman(A, 1, i); c.katman(B, yum(q), i) },
  isik: (c, A, B, q, i) => { c.parlama = Math.sin(Math.PI * q) ** 1.5; c.katman(A, 1, i, 0, { zm: 1 + .05 * q, ay: 1 }); c.katman(B, yum(kis(q * 1.5 - .25, 0, 1)), i, 0, { zm: 1.05 - .05 * q, ay: 1 }) },
  siyah: (c, A, B, q, i) => q < .5 ? c.katman(A, 1, i * (1 - yum(2 * q))) : c.katman(B, 1, i * yum(2 * q - 1)),
  beyaz: (c, A, B, q, i) => q < .3 ? c.katman(A, 1, 1 - q / .3, 1) : c.katman(B, 1, yum((q - .3) / .7), 1),
  kaydir: (c, A, B, q, i) => { const e = 1 - (1 - q) ** 3, bl = [.16 * Math.sin(Math.PI * q), 0]; c.katman(A, 1, i * (1 - .35 * e), 0, { ky: [-e * .35, 0], ay: 1 }); c.katman(B, 1, i, 0, { ky: [1 - e, 0], bl: q > .9 ? [0, 0] : bl }) },
  savur: (c, A, B, q, i) => { const e = q < .5 ? 2 * q * q : 1 - 2 * (1 - q) ** 2, bl = [.55 * Math.sin(Math.PI * q), 0]; q < .5 ? c.katman(A, 1, i, 0, { ky: [-e * 1.6, 0], bl, ay: 1 }) : c.katman(B, 1, i, 0, { ky: [(1 - e) * 1.6, 0], bl, ay: 1 }) },
  yakinlas: (c, A, B, q, i) => { const e = yum(q); c.katman(A, 1, i, 0, { zm: 1 + .7 * e, ay: 1 }); c.katman(B, yum(kis(q * 1.6 - .3, 0, 1)), i, 0, { zm: .72 + .28 * e, ay: 1 }) },
  kesme: (c, A, B, q, i) => c.katman(q < .5 ? A : B, 1, i)
}

export class Cizer {
  constructor(W, H, tuval) {
    const c = this.c = tuval || document.createElement('canvas'); c.width = W; c.height = H
    const g = this.g = c.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!g) throw Error('Tarayıcın bu işlem için gereken grafik desteğini vermiyor.')
    c.addEventListener('webglcontextlost', () => { this.kayip = true })
    const p = this.p = this.program(VS, FS); g.useProgram(p)
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const i = g.getAttribLocation(p, 'p'); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 2, g.FLOAT, false, 0, 0)
    this.u = Object.fromEntries(['t', 'l', 'b', 'm', 'z', 'a', 'k', 'mod_', 'ek', 'ky', 'bl', 'zm', 'ay', 'mk', 'mq', 'or'].map(n => [n, g.getUniformLocation(p, n)])); g.uniform1i(this.u.l, 1); g.viewport(0, 0, W, H); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA)
    this.d = [this.doku(), this.doku()]; this.W = W; this.H = H; this.gen = { zm: 1, x: 0, y: 0, isik: 1 }; this.parlama = 0; this.y1 = null
  }
  program(v, f) { const g = this.g, y = (t, s) => { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS) && !g.isContextLost()) throw Error(g.getShaderInfoLog(h)); return h }, p = g.createProgram(); g.attachShader(p, y(g.VERTEX_SHADER, v)); g.attachShader(p, y(g.FRAGMENT_SHADER, f)); g.linkProgram(p); return p }
  doku() { const g = this.g, t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); for (const w of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, w, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); return t }
  yukle(t, kaynak, mip) { const g = this.g; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, kaynak); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); if (mip) g.generateMipmap(g.TEXTURE_2D) }
  lut(v) { const g = this.g, t = g.createTexture(); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_3D, t); g.texImage3D(g.TEXTURE_3D, 0, g.RGBA16F, 33, 33, 33, 0, g.RGBA, g.FLOAT, v); for (const w of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T, g.TEXTURE_WRAP_R]) g.texParameteri(g.TEXTURE_3D, w, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MAG_FILTER, g.LINEAR); return t }
  katman(s, a, k, ek, { ky = [0, 0], bl = [0, 0], zm = 1, ay = 0, mk = 0, mq = 1 } = {}) { const g = this.g, u = this.u; const e = this.gen; zm *= e.zm; if (e.x || e.y) { ky = [ky[0] + e.x, ky[1] + e.y]; ay = 1 } k *= e.isik; g.useProgram(this.p); g.uniform2f(u.ky, ...ky); g.uniform2f(u.bl, ...bl); g.uniform1f(u.zm, zm); g.uniform1f(u.ay, ay); g.uniform1f(u.mk, mk); g.uniform1f(u.mq, mq); g.uniform1f(u.or, this.W / this.H); if (a < 1 || mk) g.enable(g.BLEND); else g.disable(g.BLEND); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_3D, s.lut); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, s.doku); g.uniform1f(u.mod_, 0); g.uniform2f(u.b, s.b[0], s.b[1]); g.uniform2f(u.m, .5, s.my ?? .5); g.uniform1f(u.z, s.z || 1); g.uniform1f(u.a, a); g.uniform1f(u.k, k); g.uniform1f(u.ek, ek || 0); g.drawArrays(g.TRIANGLES, 0, 3) }
  yazi(t, a) { const g = this.g; g.useProgram(this.p); g.enable(g.BLEND); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.uniform1f(this.u.mod_, 1); g.uniform1f(this.u.a, a); g.drawArrays(g.TRIANGLES, 0, 3) }
  kapat() { this.g.getExtension('WEBGL_lose_context')?.loseContext(); this.c.width = this.c.height = 1 }
}

/* ---------- Işık ve film dokusu ---------- */
const DV = `#version 300 es
out vec2 u;void main(){vec2 k=vec2((gl_VertexID<<1)&2,gl_VertexID&2);u=vec2(k.x,1.-k.y);gl_Position=vec4(k*2.-1.,0,1);}`
const DF = `#version 300 es
precision highp float;precision highp int;in vec2 u;out vec4 o;uniform float m,s,gr,vg,cr,sz,gs;uniform vec2 e;uniform vec3 r1,r2;
uint h(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;return v.x;}
float bl(vec2 p,vec2 c,float k){vec2 d=(u-c)*vec2(e.x/e.y,1.);return exp(-dot(d,d)*k);}
void main(){if(m<.5){
float a=pow(max(0.,sin(s*.62+.6)),2.),b=pow(max(0.,sin(s*.47+2.4)),2.),c=pow(max(0.,sin(s*.81+4.2)),3.);
vec3 q=r1*a*bl(u,vec2(-.12+.12*sin(s*.3),.25+.3*sin(s*.21)),5.)+r2*b*bl(u,vec2(1.12,.6+.35*sin(s*.27)),4.)+mix(r1,vec3(1.,.9,.7),.5)*c*bl(u,vec2(.5+.5*sin(s*.19),-.12),6.);
o=vec4(clamp(q*sz,0.,1.),1);return;}
float n=float(h(uvec3(uvec2(gl_FragCoord.xy/gs),uint(s*24.)))&65535u)/65535.;
float ga=gr*pow(abs(n-.5)*2.,1.4)*.5;vec2 p=(u-.5)*vec2(1.,1.);float va=vg*smoothstep(.38,.86,length(p*vec2(min(1.,e.x/e.y*1.25),min(1.,e.y/e.x*1.25))));
if(cr>0.){vec2 b=e*.5-e.x*.035,d=abs((u-.5)*e)-b+cr*e.x;float f=length(max(d,0.))+min(max(d.x,d.y),0.)-cr*e.x;va=max(va,smoothstep(-1.5,e.x*.006,f));}
float a=ga+va*(1.-ga);o=vec4(vec3(step(.5,n))*ga/max(a,1e-4),a);}`
const PV = `#version 300 es
uniform vec2 c,s,e;uniform float r;out vec2 u;void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;u=k;vec2 p=k*s;p=vec2(p.x*cos(r)-p.y*sin(r),p.x*sin(r)+p.y*cos(r))+c;gl_Position=vec4(p.x/e.x*2.-1.,1.-p.y/e.y*2.,0,1);}`
const PF = `#version 300 es
precision mediump float;in vec2 u;out vec4 o;uniform vec4 k;uniform float t,b;void main(){float a;if(t<.5){float r=length(u);a=(1.-smoothstep(1.-b,1.,r))*mix(1.,.62+.6*smoothstep(.55,.93,r),t<.1&&b<.3?1.:0.);}else{vec2 d=abs(u);a=(1.-smoothstep(1.-b,1.,d.x))*(1.-smoothstep(1.-b,1.,d.y));}o=vec4(k.rgb,k.a*a);}`
const ras = (i, j) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x) }
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)

function programlar(c) {
  if (c.hz) return; const g = c.g, al = (p, l) => Object.fromEntries(l.map(n => [n, g.getUniformLocation(p, n)]))
  c.dp = c.program(DV, DF); c.du = al(c.dp, ['m', 's', 'gr', 'vg', 'cr', 'sz', 'gs', 'e', 'r1', 'r2']); c.pp = c.program(PV, PF); c.pu = al(c.pp, ['c', 's', 'e', 'r', 'k', 't', 'b']); c.hz = true
}
function doku(c, f, sn) {
  const g = c.g; programlar(c); const v = c.du; g.useProgram(c.dp); g.enable(g.BLEND); g.uniform2f(v.e, c.W, c.H); g.uniform1f(v.s, sn)
  const sz = (f.sizinti || 0) + c.parlama * 1.6
  if (sz > .01) { g.uniform1f(v.m, 0); g.uniform1f(v.sz, sz); g.uniform3f(v.r1, ...hex(f.isik1 || '#ff7a2a')); g.uniform3f(v.r2, ...hex(f.isik2 || '#ff3f5e')); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_COLOR); g.uniform1f(v.s, c.parlama ? 2.1 / .62 : sn); g.drawArrays(g.TRIANGLES, 0, 3); g.uniform1f(v.s, sn) }
  g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA)
  if (f.gren || f.vinyet || f.cerceve) { g.uniform1f(v.m, 1); g.uniform1f(v.gr, f.gren || 0); g.uniform1f(v.vg, f.vinyet || 0); g.uniform1f(v.cr, f.cerceve || 0); g.uniform1f(v.gs, Math.max(1, Math.min(c.W, c.H) / 720)); g.drawArrays(g.TRIANGLES, 0, 3) }
}
/** Derinliği olan parçacıklar: uzaktakiler küçük ve net, yakındakiler büyük ve bulanık. */
function parcacik(c, f, sn, top) {
  if (!f.bokeh && !f.toz && !f.kar && !f.konfeti) return
  programlar(c); const g = c.g, u = c.pu, W = c.W, H = c.H, B = Math.min(W, H); g.useProgram(c.pp); g.enable(g.BLEND); g.uniform2f(u.e, W, H)
  const koy = (x, y, sx, sy, r, k, a, t, b) => { if (a <= .004 || y < -.25 || y > 1.25) return; g.uniform2f(u.c, x * W, y * H); g.uniform2f(u.s, sx * B, sy * B); g.uniform1f(u.r, r); g.uniform4f(u.k, k[0], k[1], k[2], a); g.uniform1f(u.t, t); g.uniform1f(u.b, b); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) }
  const gir = Math.min(1, sn / 1.2)
  if (f.bokeh) { g.blendFunc(g.SRC_ALPHA, g.ONE); const r = f.bokeh.map(hex); for (let i = 0; i < 20; i++) { const s = .022 + .07 * ras(i, 1) ** 2, y = 1.15 - ((ras(i, 2) + sn * (.012 + .02 * ras(i, 3))) % 1.3); koy(ras(i, 4) + .02 * Math.sin(sn * .4 + i), y, s, s, 0, r[i % r.length], gir * (.10 + .22 * ras(i, 5)) * (.55 + .45 * Math.sin(sn * (.5 + ras(i, 6)) + i)), 0, .16 + .2 * ras(i, 7)) } }
  if (f.toz) { g.blendFunc(g.SRC_ALPHA, g.ONE); const r = hex(f.toz); for (let i = 0; i < 46; i++) { const s = .0022 + .004 * ras(i, 11), y = 1.1 - ((ras(i, 12) + sn * (.02 + .035 * ras(i, 13))) % 1.2); koy((ras(i, 14) + .03 * Math.sin(sn * .6 + i * 2)) % 1, y, s, s, 0, r, gir * .9 * Math.max(0, Math.sin(sn * (1 + 1.6 * ras(i, 15)) + i * 3)) ** 3, .2, .8) } }
  g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA)
  if (f.kar) [[60, .0035, .05, .75, .5], [26, .009, .10, .7, .6], [8, .04, .2, .32, .95]].forEach(([n, b, v, a, bl], q) => { for (let i = 0; i < n; i++) { const j = i + q * 100, s = b * (.6 + .8 * ras(j, 21)), y = ((ras(j, 22) + sn * v * (.7 + .6 * ras(j, 23))) % 1.3) - .15; koy(ras(j, 24) + (.02 + .03 * q) * Math.sin(sn * (.5 + ras(j, 25)) + j), y, s, s, 0, [1, 1, 1], gir * a, .2, bl) } })
  if (f.konfeti) { const r = f.konfeti.map(hex); for (const [w, e] of [[.25, 0], [Math.max(6.5, top - 4.6), 500]]) { const z = sn - w; if (z < 0 || z > 6) continue
    ;[[80, .0052, .30, 0, .25], [34, .0085, .42, .1, .3], [9, .034, .62, .55, .95]].forEach(([n, b, v, gc, bl], q) => { for (let i = 0; i < n; i++) { const j = i + e + q * 100, t = z - gc - ras(j, 31) * 2.4; if (t < 0) continue
      const d = t * (4 + 5 * ras(j, 32)) + j, don = Math.cos(d), s = b * (.75 + .6 * ras(j, 33)), k = r[j % r.length], ton = .72 + .28 * Math.abs(don) + (don > .93 ? .3 : 0)
      koy(ras(j, 34) + .05 * Math.sin(t * 1.7 + j), -.08 + v * (.8 + .45 * ras(j, 35)) * t, s, s * (1.7 * Math.abs(don) + .12), t * (ras(j, 36) - .5) * 5, k.map(x => Math.min(1, x * ton)), Math.min(1, (6 - z) / .8) * (q === 2 ? .6 : 1), ras(j, 37) < .25 ? .2 : 1, bl) } }) } }
}

/* ---------- Sahne okuyucu ---------- */
/** canli: önizleme için geç kalan kareleri atlar. Aksi halde her kareyi sırayla verir. */
export async function sahneAc(s, ciz, renk, no, canli) {
  const { k } = s, W = ciz.W, H = ciz.H, r = k.w / k.h, R = W / H, dar = r < R * .72, y = { no, s, b: dar ? [r / R, 1] : [1, 1] }
  if (k._r !== renk) { k._lut = lut(k.duz, renk); k._r = renk }
  y.lut = ciz.lut(k._lut); y.doku = ciz.doku(); let kapali = false
  const bosalt = () => { kapali = true; ciz.g.deleteTexture(y.doku); ciz.g.deleteTexture(y.lut) }
  if (k.tur === 'foto') {
    const o = Math.min(1, 1.25 * Math.max(W / k.w, H / k.h)), b = await createImageBitmap(k.dosya), c = document.createElement('canvas'), kes = !dar; let sw = b.width, sh = b.height; if (kes) { if (r > R) sw = sh * R; else sh = sw / R }
    c.width = Math.max(2, Math.round(sw * o)); c.height = Math.max(2, Math.round(sh * o)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, (b.width - sw) / 2, (b.height - sh) * .35, sw, sh, 0, 0, c.width, c.height); b.close(); if (!kapali) ciz.yukle(y.doku, c, true); c.width = 1
    y.foto = true; y.kare = async () => {}; y.kapat = async () => bosalt(); return y
  }
  const g = girdi(k.dosya), v = await g.getPrimaryVideoTrack(), ph = H, pw = dar ? Math.round(H * r / 2) * 2 : W
  if (s.bum) {
    // Kareler bir kez çözülür. Kayıtta tam boy kareler belleği doldurmasın diye sıkıştırılmış tutulur.
    const n = bumKare(k), al = [], kare = Array.from({ length: n }, () => new Promise(r => al.push(r))), sir = document.createElement('canvas'), x = sir.getContext('2d', { alpha: false }); sir.width = pw; sir.height = ph; let gorunen = -1
    const oku = (async () => {
      const it = new CanvasSink(v, { width: pw, height: ph, fit: 'cover', poolSize: 2 }).canvasesAtTimestamps(Array.from({ length: n }, (_, i) => k.bas0 + s.bas + i / 20)); let i = 0, son = null
      try { for await (const q of it) { if (kapali) break; if (q) { if (canli) { son = document.createElement('canvas'); son.width = pw; son.height = ph; son.getContext('2d', { alpha: false }).drawImage(q.canvas, 0, 0) } else { x.drawImage(q.canvas, 0, 0); gorunen = -1; son = await new Promise(r => sir.toBlob(r, 'image/jpeg', .96)) } } al[i++](son) } } catch (h) { console.warn(h) }
      while (i < n) al[i++](son)
    })()
    y.kare = async i => {
      const j = bumSira(i, n); if (j === gorunen) return; const b = await kare[j]; if (!canli) await oku; if (kapali) return
      if (!b) throw new Hata(`${k.ad} okunurken sorun çıktı.`)
      if (canli) ciz.yukle(y.doku, b, dar); else { const m = await createImageBitmap(b); x.drawImage(m, 0, 0); m.close(); ciz.yukle(y.doku, sir, dar) } gorunen = j
    }
    y.kapat = async () => { bosalt(); await oku; g.dispose(); for (const p of kare) { const b = await p; if (b instanceof HTMLCanvasElement) b.width = 1 } sir.width = 1 }
    return y
  }
  if (canli) {
    const sink = new VideoSampleSink(v), c = document.createElement('canvas'); c.width = pw; c.height = ph; const x = c.getContext('2d', { alpha: false }); let it = null, sim = null, son = null, sonra = null
    const birak = async () => { sonra?.close(); sonra = son = null; try { await it?.return() } catch {} it = null }
    y.kare = async i => {
      const h = k.bas0 + s.bas + i / FPS + .4 / FPS
      if (!it || h < (sim ?? 0) - .04 || h > (sim ?? 0) + 1.5) { await birak(); it = sink.samples(h, k.bas0 + k.sure + .1); sonra = (await it.next()).value || null; if (sonra) { sonra.drawWithFit(x, { fit: 'cover' }); ciz.yukle(y.doku, c, dar); sim = sonra.timestamp; sonra.close(); sonra = null } return }
      let yeni = null
      while (!kapali) { if (!sonra) { const q = await it.next(); if (q.done) break; sonra = q.value } if (sonra.timestamp > h) break; yeni?.close(); yeni = sonra; sonra = null }
      if (yeni) { if (!kapali) { yeni.drawWithFit(x, { fit: 'cover' }); ciz.yukle(y.doku, c, dar); sim = yeni.timestamp } yeni.close() }
    }
    y.kapat = async () => { bosalt(); await birak(); g.dispose(); c.width = 1 }
    return y
  }
  const an = function* () { for (let i = 0; i < s.N; i++) yield k.bas0 + s.bas + i / FPS }, it = new CanvasSink(v, { width: pw, height: ph, fit: 'cover', poolSize: 3 }).canvasesAtTimestamps(an()); let dolu = false
  y.kare = async () => { const { value, done } = await it.next(); if (!done && value) { ciz.yukle(y.doku, value.canvas, dar); dolu = true } else if (!dolu) throw new Hata(`${k.ad} okunurken sorun çıktı.`) }
  y.kapat = async () => { try { await it.return() } catch {} g.dispose(); bosalt() }
  return y
}

/* ---------- Tek kare ---------- */
/** F: {plan, toplam, t}; acik: o karede görünen sahneler (sıralı) */
export function kareCiz(c, F, f, acik) {
  const { plan, toplam, t } = F, e = t.efekt || {}, sn = f / FPS, top = toplam / FPS, kar = F.solma === false ? 1 : Math.min(1, (f + 1) / 14, (toplam - f - 1) / 26); c.parlama = 0
  let vur = 0; if (e.nabiz && t.vurus?.length) { let a = 0, b = t.vurus.length; while (a < b) { const m = (a + b) >> 1; t.vurus[m] <= sn ? a = m + 1 : b = m } if (a) vur = Math.exp(-(sn - t.vurus[a - 1]) * 9) }
  const tit = e.titrek || 0; c.gen = { zm: 1 + .035 * vur * (e.nabiz || 0) + tit * .012, x: tit * .0035 * (ras(f >> 1, 1) - .5), y: tit * .006 * (ras(f >> 1, 2) - .5), isik: 1 - tit * .07 * ras(f >> 1, 3) }
  for (const y of acik) { const q = kis((f - y.s.f0) / Math.max(1, y.s.N), 0, 1); y.z = y.foto ? 1 + .08 * (y.no % 2 ? 1 - q : q) : 1 + (e.yakin || 0) * q }
  if (acik.length > 1) { const s = acik[1].s; (GECIS[s.gecis] || GECIS.yumusak)(c, acik[0], acik[1], kis((f - s.f0 + 1) / (s.T + 1), 0, 1), kar) } else if (acik[0]) c.katman(acik[0], 1, kar)
  parcacik(c, e, sn, top); doku(c, e, sn)
  if (t.isim || t.tarih) {
    const s1 = Math.min(4.4, top < 8 ? top * .85 : top * .3), bas = sn - .35, kal = s1 - sn, son = top - sn, u = Math.min(3.6, top * .2)
    if (bas >= 0 && kal > 0 && top > s1 + .3) yaz(c, t, bas, kal, false); else if (top > 9 && son < u && son > 0) yaz(c, t, u - son, son - .15, true)
  }
}
function yaz(c, t, bas, kal, son) {
  if (kal <= 0) return; const sabit = bas > yaziBitti && kal > .5, an = `${t.yaziStil}|${t.isim}|${t.tarih}|${t.vurgu}|${son}|${sabit ? 's' : bas.toFixed(3) + kal.toFixed(3)}`
  if (!c.yt) { c.yt = document.createElement('canvas'); const o = Math.min(1, 1080 / Math.min(c.W, c.H)); c.yt.width = Math.round(c.W * o); c.yt.height = Math.round(c.H * o); c.yd = c.doku() }
  if (an !== c.ya) { const x = c.yt.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.yt.width, c.yt.height); yaziCiz(x, c.yt.width, c.yt.height, t.yaziStil, t.isim, son ? '' : t.tarih, t.vurgu, sabit ? 9 : bas, sabit ? 9 : kal); c.yukle(c.yd, c.yt); c.ya = an }
  c.yazi(c.yd, 1)
}
