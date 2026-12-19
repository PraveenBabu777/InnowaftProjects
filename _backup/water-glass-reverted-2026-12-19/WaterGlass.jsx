import { useEffect, useRef } from "react";
import { theme } from "../../theme/theme";
import "./WaterGlass.css";

/* Home screen water + liquid glass.
   A fixed full-screen WebGL canvas draws flowing water (layered travelling waves, caustic
   light, drifting ripples). A glass pane (CSS backdrop-filter + SVG refraction + specular
   rim) covers the whole screen on top, so the water is seen moving *under* the glass. */

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;
const FRAG = `
precision highp float;
uniform vec2 u_res; uniform float u_t; uniform float u_dark; uniform vec2 u_m;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
// water height: travelling waves in several directions + noise
float height(vec2 p, float t){
  float a = 0.;
  a += sin(dot(p, vec2( 1.0, 0.35))*3.0 + t*1.1) * 0.50;
  a += sin(dot(p, vec2(-0.6, 1.00))*4.7 - t*0.9) * 0.32;
  a += sin(dot(p, vec2( 0.9,-0.80))*7.3 + t*1.6) * 0.18;
  a += (n(p*3.2 + vec2(t*0.25, -t*0.18)) - .5) * 0.5;
  a += (n(p*7.5 - vec2(t*0.30,  t*0.22)) - .5) * 0.22;
  return a;
}
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 p = (gl_FragCoord.xy - .5*u_res) / min(u_res.x,u_res.y);
  float t = u_t;
  // surface normal from the height field
  float e = 0.004;
  float h0 = height(p,t);
  vec2 g = vec2(height(p+vec2(e,0),t)-h0, height(p+vec2(0,e),t)-h0) / e;
  // cursor ripple
  vec2 mp = (u_m*u_res - .5*u_res) / min(u_res.x,u_res.y);
  float d = length(p-mp);
  g += normalize(p-mp+1e-4) * sin(d*38. - t*5.) * exp(-d*5.) * 0.55;
  // caustics: refracted light pattern
  vec2 q = p + g*0.045;
  float c = 0.;
  for(int i=0;i<3;i++){
    float fi=float(i);
    vec2 w = q*(5.+fi*3.) + vec2(sin(t*.5+fi*2.), cos(t*.4+fi))*1.5;
    float v = abs(sin(w.x+sin(w.y+t*.6+fi))*sin(w.y+sin(w.x-t*.5)));
    c += pow(1.-v, 6.) / (1.+fi);
  }
  vec3 deep  = mix(vec3(.05,.33,.56), vec3(.01,.07,.17), u_dark);
  vec3 shall = mix(vec3(.38,.82,.92), vec3(.06,.36,.55), u_dark);
  float depth = smoothstep(-.3,1.1, uv.y*.7 + h0*.35 + .1);
  vec3 col = mix(shall, deep, depth);
  col += vec3(.75,.95,1.) * c * mix(.55,.35,u_dark);
  // sun glints on the slopes
  vec3 N = normalize(vec3(-g*.35, 1.));
  vec3 L = normalize(vec3(-.4,.6,.7));
  float spec = pow(max(dot(reflect(-L,N), vec3(0,0,1)),0.), 60.);
  col += vec3(1.) * spec * mix(.9,.55,u_dark);
  gl_FragColor = vec4(col,1.);
}`;

export default function WaterGlass() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const cv = canvasRef.current;
    const gl = cv.getContext("webgl", { antialias: false, alpha: false });
    if (!gl) { cv.style.display = "none"; return; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr); gl.useProgram(pr);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (k) => gl.getUniformLocation(pr, k);
    const uRes = U("u_res"), uT = U("u_t"), uDark = U("u_dark"), uM = U("u_m");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    const move = (e) => { mouse.tx = e.clientX / innerWidth; mouse.ty = 1 - e.clientY / innerHeight; };
    addEventListener("pointermove", move);
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5) * 0.75; // soft water, cheaper to draw
      cv.width = Math.max(2, Math.round(innerWidth * dpr));
      cv.height = Math.max(2, Math.round(innerHeight * dpr));
      gl.viewport(0, 0, cv.width, cv.height);
    };
    resize(); addEventListener("resize", resize);
    let raf, t0 = performance.now();
    const frame = (now) => {
      mouse.x += (mouse.tx - mouse.x) * 0.08; mouse.y += (mouse.ty - mouse.y) * 0.08;
      gl.uniform2f(uRes, cv.width, cv.height);
      gl.uniform1f(uT, reduce ? 4 : (now - t0) / 1000);
      gl.uniform1f(uDark, theme.mix);
      gl.uniform2f(uM, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!reduce) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf); removeEventListener("resize", resize); removeEventListener("pointermove", move);
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="water-glass__water" aria-hidden="true" />
      {/* refraction filter used by the glass pane's backdrop-filter */}
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <filter id="water-glass-refract" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.011" numOctaves="2" seed="7" result="n">
            <animate attributeName="baseFrequency" dur="18s" values="0.006 0.011;0.009 0.008;0.006 0.011" repeatCount="indefinite" />
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="38" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div className="water-glass__glass" aria-hidden="true">
        <span className="water-glass__sheen" />
      </div>
    </>
  );
}
