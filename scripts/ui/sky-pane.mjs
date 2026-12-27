/**
 * The window of the weather station: a painted-by-shader valley shown at the top of the
 * welcome window. It runs on the module's own weather model, so the presets, transitions
 * and lightning strikes seen here are the ones the map uses.
 *
 * Plain WebGL 1. If it is missing, the pane stays a plain dusk gradient (CSS).
 */

import { PRESETS } from "../state/presets.mjs";
import { createTransition, resolveTransition } from "../state/weather-state.mjs";
import { hash01, lightningLevel } from "../state/lightning.mjs";

/** Presets offered on the station's keys. */
export const PANE_PRESETS = Object.freeze(["clear", "rain", "storm", "snow", "fog", "ashfall"]);

const TRANSITION_SECONDS = 2.6;

const VERTEX = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `
precision highp float;
uniform vec2 uRes; uniform float uTime,uDrift,uWind,uCloud,uFog,uTemp,uRain,uSnow,uAsh,uWhite,uWet,uFlash,uBolt;

float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
const mat2 R=mat2(.8,.6,-.6,.8);
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=R*p*2.03+3.1;a*=.5;}return s;}
float line(float x,float s){return vn(vec2(x,s))*.55+vn(vec2(x*2.3,s+4.))*.27+vn(vec2(x*5.1,s+9.))*.12+vn(vec2(x*13.,s+2.))*.06;}

vec3 gloom; float grey;

vec3 sky(vec2 p,vec2 sun){
  float y=clamp((p.y-.30)/.7,0.,1.);
  vec3 fair=mix(vec3(.98,.60,.30),mix(vec3(.62,.50,.52),vec3(.10,.22,.42),smoothstep(.12,.85,y)),smoothstep(0.,.34,y));
  vec3 dull=mix(vec3(.42,.46,.51),vec3(.20,.235,.285),smoothstep(0.,.8,y));
  vec3 dark=mix(vec3(.20,.255,.32),vec3(.045,.062,.095),smoothstep(0.,.75,y));
  vec3 ashy=mix(vec3(.52,.24,.12),vec3(.10,.07,.065),smoothstep(0.,.8,y));
  float storm=clamp(uRain*.95+uWind*.35-.25,0.,1.);
  vec3 c=mix(fair,mix(dull,dark,storm),smoothstep(.15,.85,uCloud)); c=mix(c,ashy,smoothstep(0.,.5,uAsh));
  float d=length(p-sun); float clear=1.-smoothstep(.1,.75,uCloud);
  c+=clear*(vec3(1.,.72,.40)*.10/(d*d*9.+.09)+vec3(1.,.93,.78)*smoothstep(.045,.036,d)*1.6);
  // Clouds lie on a flat ceiling, so they crowd together towards the horizon.
  float hz=max(p.y-.24,.02); vec2 q=vec2((p.x-1.2)*.55/(hz+.16),.62/(hz+.16)); q.x-=uDrift*.55; q.y+=uTime*.012;
  float n=fbm(q*1.25+fbm(q*.8)*.55); float cover=mix(.70,.30,uCloud); float den=smoothstep(cover,cover+.24,n);
  float lit=clamp((n-fbm(q*1.25+vec2(.16,-.22)+fbm(q*.8)*.55))*5.5+.42,0.,1.);
  vec3 cf=mix(vec3(.40,.31,.40),vec3(1.,.80,.60),lit), cd=mix(c*.42,c*1.75+.05,lit);
  vec3 cc=mix(cf,cd,smoothstep(.2,.8,uCloud));
  cc+=uFlash*vec3(.55,.68,1.)*exp(-abs(p.x-uBolt)*1.7)*(.35+lit)*1.5;
  c+=uFlash*vec3(.20,.27,.42)*exp(-abs(p.x-uBolt)*1.4);
  return mix(c,cc,den*mix(.8,.95,uCloud)*smoothstep(.0,.12,p.y-.27));
}

float bolt(vec2 p){
  float t=clamp((.95-p.y)/.62,0.,1.); float s=uBolt*37.;
  float x=uBolt+(line(p.y*5.,s)-.5)*.34*t+(vn(vec2(p.y*34.,s))-.5)*.035; float d=abs(p.x-x);
  float g=.0024/(d+.0012)*smoothstep(.0,.02,.95-p.y)*step(.33,p.y);
  float yb=.68; float bx=uBolt+(line(yb*5.,s)-.5)*.34*((.95-yb)/.62); float k=(yb-p.y);
  float x2=bx+k*.75+(vn(vec2(p.y*30.,s+7.))-.5)*.05; if(k>0.) g+=.0011/(abs(p.x-x2)+.0014)*smoothstep(.27,.05,k);
  return g;
}

float rain(vec2 p,float s){
  float a=0.; for(int i=0;i<4;i++){float f=float(i); float z=1.+f*.75; vec2 q=p; q.x+=q.y*(.05+uWind*.55); q*=vec2(26.*z,1.9*z);
    q.y+=uTime*(5.6+f*.7)+h1(floor(q.x)+f*31.)*9.; float id=h2(floor(q)+f*17.); vec2 c=fract(q);
    a+=step(1.-s*.46,id)*smoothstep(.26,.04,abs(c.x-.5))*smoothstep(0.,.25,c.y)*smoothstep(1.,.35,c.y)*(.75-f*.13);} return a;
}
// x = how much is falling here, y = how much of it glows.
vec2 flakes(vec2 p,float s,float fall){
  vec2 a=vec2(0); for(int i=0;i<6;i++){float f=float(i); float z=4.+f*3.6; vec2 q=p*z; q.x-=uDrift*(2.6+f*.35)*z*.16; q.y+=uTime*fall*(1.25-f*.07)*z*.16;
    q.x+=sin(uTime*.7+f*2.+q.y*.6)*.25; vec2 i2=floor(q),c=fract(q)-.5; float id=h2(i2+f*19.); if(id<1.-s*.72) continue;
    vec2 o=(vec2(h2(i2+3.+f),h2(i2+8.+f))-.5)*.56; float r=.055+.075*h2(i2+5.); c=(c-o); c.x*=1.-uWind*.4; float hot=step(.80,h2(i2+13.+f)); a+=vec2(1.,hot)*smoothstep(r,r*.25,length(c)*(1.+hot*.9*step(fall,1.)))*(.95-f*.10);} return a;
}

float pine(vec2 p,float h){
  p.x-=(sin(uTime*(1.1+uWind*2.)+h*90.)*.4+1.)*uWind*.10*p.y*p.y/h; float y=p.y/h; if(y<0.||y>1.) return 0.;
  float t=fract(y*6.); float w=(1.-y)*(.62+.38*(1.-t))*h*.27; return smoothstep(.0035,-.001,abs(p.x)-w);
}

void main(){
  vec2 uv=gl_FragCoord.xy/uRes.y; float A=uRes.x/uRes.y; vec2 raw=uv;
  // Raindrops on the glass bend what is behind them.
  float glint=0.;
  if(uRain>.02) for(int i=0;i<2;i++){float f=float(i); vec2 g=uv*(9.+f*8.); vec2 id=floor(g); float r=h2(id+f*40.); float life=fract(uTime*(.10+.12*h2(id+2.))+r);
    vec2 o=vec2(.3+.4*h2(id+5.),.75-.5*life*life*step(.55,r)); vec2 d=fract(g)-o; d.y*=.8; float R0=(.09+.15*h2(id+9.))*(1.-life*.6); float l=length(d);
    float on=step(1.-uRain*.55,h2(id+11.))*smoothstep(R0,R0*.75,l); uv-=d*on*.34; glint+=on*smoothstep(R0*.45,0.,length(d-vec2(-.35,.4)*R0))*.55;}
  vec2 p=uv; vec2 sun=vec2(A*.60,.47);
  float storm=clamp(uRain*.9+uCloud*.25,0.,1.); grey=smoothstep(.15,.85,uCloud);
  vec3 col=sky(p,sun);
  if(uFlash>.02) col+=vec3(.72,.84,1.)*bolt(p)*uFlash*2.4;
  vec3 haze=mix(vec3(.92,.58,.36),mix(vec3(.44,.48,.53),vec3(.17,.22,.28),storm),grey); haze=mix(haze,vec3(.42,.21,.12),smoothstep(0.,.5,uAsh));
  vec3 sunC=mix(vec3(1.,.70,.42),vec3(.46,.52,.60)*(1.-storm*.45),grey)+uFlash*vec3(.30,.40,.62);

  // Four ranges of hills, the farthest first.
  for(int i=0;i<4;i++){
    float f=float(i); float base=.415-f*.095, amp=.27-f*.055, fr=1.15+f*.35, s=f*13.+2.;
    float top=base+amp*(line(p.x*fr,s)-.42); if(i==3) top=.10+.10*smoothstep(.2,.95,p.x/A)+.05*(line(p.x*1.4,s)-.5);
    if(p.y<top+.12&&i==2){float cx=p.x*17.; for(int k=-1;k<2;k++){float c=floor(cx)+float(k); float x=(c+.3+.4*h1(c))/17.; float ty=base+amp*(line(x*fr,s)-.42);
        float h=.045+.05*h1(c+7.); float m=pine(p-vec2(x,ty-.008),h)*step(.28,h1(c+3.)); vec3 tc=mix(vec3(.05,.085,.075),haze,.26); tc=mix(tc,vec3(.80,.85,.92)*mix(vec3(1.),sunC,.5),uWhite*.62*smoothstep(.35,.8,vn(p*vec2(120.,190.)))); col=mix(col,tc,m);}}
    if(p.y<top){
      float e=.012; float sl=(line((p.x+e)*fr,s)-line((p.x-e)*fr,s))*amp/(2.*e); float dep=top-p.y;
      float rough=fbm(p*vec2(9.,15.)*(1.+f*.5)+s); float side=clamp(.5+sl*.75*(p.x<sun.x?1.:-1.)+(rough-.5)*1.5,0.,1.);
      vec3 rock=mix(vec3(.13,.13,.17),vec3(.08,.115,.085),f/3.)*(.6+.9*rough);
      vec3 c=rock*(.45+1.5*sunC*side); c*=1.-uWet*.28; c+=uWet*sunC*.10*smoothstep(.62,.8,rough)*(f/3.);
      float lie=smoothstep(1.05-uWhite*1.05,1.35-uWhite*1.05,rough*.75+.35-abs(sl)*.22+(3.-f)*.05);
      c=mix(c,(vec3(.66,.74,.88)*.42+sunC*.62*side)*(1.-.25*dep),lie*smoothstep(0.,.12,uWhite));
      c=mix(c,vec3(.17,.15,.145),smoothstep(0.,.7,uAsh)*.5*rough);
      float air=(1.-f/3.)*.74+.03; c=mix(c,haze,air); c=mix(c,haze*1.05,smoothstep(.0,.26,dep)*.30*(1.-f/4.)); col=c;
    }
  }

  // The keeper's hut: a lit window, smoke that leans with the wind.
  vec2 hp=vec2(A*.815,.10+.10*smoothstep(.2,.95,.815)+.05*(line(A*.815*1.4,41.)-.5)-.012); vec2 q=p-hp; float s=.105;
  vec2 w=q/s; float lampOn=.35+.65*grey;
  if(w.y>0.&&w.y<9.){float k=w.y-1.25; if(k>0.){float x=w.x-.42-uWind*k*k*.55-sin(k*1.7-uTime*1.3)*.10*k; float puff=exp(-x*x/(.012+.075*k*k*.4+.02*k))*smoothstep(0.,.2,k)*smoothstep(3.6,.6,k);
    col=mix(col,mix(haze*1.15,vec3(.62),.35),puff*.55*(.5+.9*vn(vec2(x*7.,k*3.-uTime*1.6))));}}
  float wall=step(abs(w.x),.62)*step(0.,w.y)*step(w.y,.62);
  float roof=step(.56,w.y)*step(w.y,1.16)*step(abs(w.x),(1.18-w.y)*1.33); float chim=step(abs(w.x-.42),.075)*step(.8,w.y)*step(w.y,1.27);
  vec3 timber=vec3(.125,.085,.065)*(.6+.6*smoothstep(.0,.03,abs(fract(w.y*7.)-.5)))*(.5+1.1*sunC);
  col=mix(col,vec3(.10,.095,.10)*(.5+sunC),chim); col=mix(col,timber,wall);
  vec3 rc=vec3(.10,.065,.06)*(.6+.8*vn(w*vec2(9.,14.)))*(.6+sunC); rc=mix(rc,vec3(.70,.77,.88)*(.45+sunC*.5),smoothstep(.25,.6,uWhite+(vn(w*6.)-.5)*.2)); col=mix(col,rc,roof*(1.-chim*step(1.02,w.y)));
  vec2 wd=abs(w-vec2(-.22,.33)); float win=step(wd.x,.14)*step(wd.y,.13); float bar=min(wd.x,wd.y); col=mix(col,vec3(1.,.70,.32)*(.75+.65*lampOn)*(.55+.45*smoothstep(.0,.02,bar-.006)),win);
  float door=step(abs(w.x-.25),.13)*step(0.,w.y)*step(w.y,.44); col=mix(col,vec3(.06,.04,.035),door);
  col+=vec3(1.,.55,.2)*lampOn*.045/(dot(w-vec2(-.22,.33),w-vec2(-.22,.33))*1.4+.09);
  // Two old pines beside it.
  float tr=max(pine(p-hp-vec2(.125,-.01),.27),pine(p-hp-vec2(-.145,-.012),.20)); vec3 tc=mix(vec3(.028,.045,.042),sunC*.09,.4);
  tc=mix(tc,vec3(.74,.80,.90)*(.4+sunC*.5),uWhite*.75*smoothstep(.42,.7,vn(p*vec2(70.,110.)))); col=mix(col,tc,tr);

  // Fog, falling weather, flash, frost on the glass.
  float fg=fbm(vec2(p.x*1.5-uDrift*.6,p.y*3.8+uTime*.03)); float fa=uFog*(.35+1.0*fg)*mix(1.12,.45,smoothstep(.05,.85,p.y)); col=mix(col,mix(haze,vec3(.60,.65,.70),.55*(1.-smoothstep(0.,.4,uAsh))),clamp(fa,0.,.93));
  if(uRain>.01) col+=(vec3(.50,.58,.68)*.36+uFlash*.22)*rain(p,uRain)*(.55+.45*uRain);
  if(uSnow>.01) col=mix(col,vec3(.93,.95,.98),clamp(flakes(p,uSnow,1.6).x*.85,0.,1.));
  if(uAsh>.01){vec2 a=flakes(p,uAsh,.8); col=mix(col,vec3(.34,.31,.30),clamp((a.x-a.y)*.75,0.,1.)); col+=vec3(1.5,.50,.10)*a.y;}
  col+=uFlash*vec3(.05,.065,.10); col+=glint*vec3(.8,.88,1.)*.5;
  float cold=smoothstep(1.,-6.,uTemp); vec2 ed=min(raw,vec2(A,1.)-raw); float edge=min(ed.x,ed.y);
  float fr=fbm(raw*7.)+.55*pow(1.-abs(2.*fbm(raw*vec2(23.,19.))-1.),5.); float ice=smoothstep(.02,.30,cold*(.30*fr+.10)-edge+.02);
  col=mix(col,vec3(.80,.89,.97)*(.62+.5*fr),ice*.8);

  vec2 v=raw/vec2(A,1.); col*=mix(.70,1.,smoothstep(0.,.55,v.x)); col*=.80+.20*smoothstep(0.,.16,edge);
  col+=.035*smoothstep(.10,.0,abs(v.x*1.6-v.y*.45-.62))*vec3(.8,.9,1.);
  col=col/(1.+max(col-.72,0.)*.9); gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(.88))+(h2(gl_FragCoord.xy)-.5)*.012,1.);
}`;

const UNIFORMS = ["uRes", "uTime", "uDrift", "uWind", "uCloud", "uFog", "uTemp", "uRain", "uSnow", "uAsh", "uWhite", "uWet", "uFlash", "uBolt"];

function createRenderer(canvas) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "a");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const reason = gl.getAttachedShaders(program).map(s => gl.getShaderInfoLog(s)).join("\n") || gl.getProgramInfoLog(program);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    throw new Error(reason);
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(program, name)]));
  return {
    draw(values) {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
      const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(at.uRes, w, h);
      for (const [name, value] of Object.entries(values)) gl.uniform1f(at[name], value);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return w / h;
    },
    destroy: () => gl.getExtension("WEBGL_lose_context")?.loseContext()
  };
}

/** Where the strike of this moment falls, 0–1 across the pane. */
const strikePlace = now => 0.38 + 0.36 * hash01(Math.floor(now / 1000) * 7);

/**
 * @param {HTMLCanvasElement} canvas
 * @param {object} options
 * @param {string} options.preset     Weather to start with.
 * @param {boolean} options.reduced   Still picture, no lightning.
 * @param {(state: object) => void} options.onState  The weather in the pane right now.
 */
export function mountSkyPane(canvas, { preset = "clear", reduced = false, onState = () => {}, onError = () => {} } = {}) {
  let renderer = null;
  try {
    renderer = createRenderer(canvas);
  } catch (err) {
    onError(err);
  }
  let transition = createTransition(PRESETS[preset].state, PRESETS[preset].state, { start: 0, duration: 0, preset });
  let frame = 0, last = 0, drift = 0, dead = false, visible = true, dirty = true;

  function loop(now) {
    frame = 0;
    if (dead) return;
    if (!dirty && now - last < 32) return schedule();
    const clock = Date.now();
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    dirty = false;
    const state = resolveTransition(transition, clock);
    const gust = reduced ? 0 : state.wind.gusts * 0.35 * Math.sin(now / 900) * Math.sin(now / 370);
    const wind = Math.min(1.2, state.wind.speed / 60) * (1 + gust);
    drift += dt * (0.06 + wind * 0.75);
    onState(state);
    if (visible && renderer) {
      const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      renderer.draw({
        uTime: reduced ? 4 : now / 1000, uDrift: reduced ? 0.4 : drift, uWind: wind,
        uCloud: state.cloudCover, uFog: state.fog, uTemp: state.temperature,
        uRain: state.precipitation.rain, uSnow: state.precipitation.snow, uAsh: state.precipitation.ash,
        uWhite: state.ground.snow, uWet: state.ground.wetness,
        uFlash: reduced ? 0 : lightningLevel(clock, Math.min(1, state.lightning * 1.6), { flicker: false }),
        uBolt: strikePlace(clock) * aspect
      });
    }
    if (!reduced && visible) schedule();
  }
  function schedule() { if (!frame && !dead) frame = requestAnimationFrame(loop); }
  const redraw = () => { dirty = true; schedule(); };

  const seen = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; if (visible) redraw(); });
  seen.observe(canvas);
  const resized = new ResizeObserver(redraw);
  resized.observe(canvas);
  redraw();

  return {
    get preset() { return transition.preset; },
    /** Bring in other weather, with the module's own transition. */
    setPreset(id, seconds = TRANSITION_SECONDS) {
      if (!PRESETS[id]) return;
      const clock = Date.now();
      transition = createTransition(resolveTransition(transition, clock), PRESETS[id].state, { start: clock, duration: reduced ? 0 : seconds, preset: id });
      redraw();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(frame);
      seen.disconnect();
      resized.disconnect();
      renderer?.destroy();
    }
  };
}
