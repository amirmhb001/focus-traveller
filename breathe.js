/* Breathing art: one traveller, chest/shoulder warp (WebGL) + breath mist, both in one shader. Coordinates are asset pixels (800x900). */
(function (g) {
  const W = 800, H = 900;
  const C = { boy: { nose: [532, 250], chest: [478, 470] }, girl: { nose: [486, 236], chest: [438, 465] } };
  const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  varying vec2 v; uniform sampler2D tex; uniform float b, t, k, o; uniform vec2 c, n;
  float h(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
  float fbm(vec2 p){ return .55*noise(p)+.3*noise(p*2.03+7.)+.15*noise(p*4.01+19.); }
  float sq(float x){ return x*x; }
  void main(){
    vec2 p=v*vec2(800.,900.), d=(p-c)/135.;
    float torso=smoothstep(295.,405.,p.y);             // face and neck are never stretched
    vec2 s=c+(p-c)/(1.+.25*b*torso*exp(-dot(d,d)));
    s.x-=30.*b*torso*exp(-sq((p.y-c.y)/130.))*smoothstep(c.x-110.,c.x+30.,p.x);
    s.y+=30.*b*(1.-smoothstep(330.,690.,p.y)) + 9.*b*exp(-sq((p.y-385.)/85.));
    vec4 col=texture2D(tex,s/vec2(800.,900.))*(1.-smoothstep(640.,750.,p.y));
    // Breath mist: drifting, curling noise inside a soft cone from the nostril. o=1 flows out, o=-1 flows in.
    vec2 q=p-n-vec2(4.,8.); float u=q.x/265.;
    if(k>0. && u>0. && u<1.){
      float slope=o>0.?.46:-.24, m=0.;
      for(int i=0;i<2;i++){
        float j=float(i), flow=o*t*(1.5+.6*j);
        vec2 w=vec2(q.x/62.-flow, q.y/48.+j*5.3);
        float curl=fbm(w*.8+vec2(0.,t*.25))-.5;
        float wide=7.+58.*u;
        float y=q.y-slope*q.x+curl*85.*u+sin(q.x/42.-flow*1.3+j*3.)*15.*u;
        float puff=fbm(vec2(q.x/48.-flow, y/wide*1.6+j*11.)+curl*1.8);
        m+=exp(-sq(y/wide))*smoothstep(.28,.74,puff);
      }
      m*=smoothstep(0.,.07,u)*(1.-smoothstep(.55,1.,u));
      float a=clamp(m*1.15,0.,.94)*k;
      vec3 air=mix(vec3(.62,.74,.84), vec3(1.), smoothstep(.2,.75,m));
      col=vec4(air*a,a)+col*(1.-a);
    }
    gl_FragColor=col;
  }`;
  let raf = 0, run = 0;
  const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function setup(cv) {
    const gl = cv.getContext('webgl', { premultipliedAlpha: true });
    if (!gl) return null;
    const pr = gl.createProgram();
    [[gl.VERTEX_SHADER, 'attribute vec2 a; varying vec2 v; void main(){v=vec2(a.x+1.,1.-a.y)/2.; gl_Position=vec4(a,0,1);}'], [gl.FRAGMENT_SHADER, FS]].forEach(x => {
      const s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(pr, s);
    });
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const u = {}; ['b', 't', 'k', 'o', 'c', 'n'].forEach(x => u[x] = gl.getUniformLocation(pr, x));
    return { gl, u };
  }
  function stop() { run++; g.cancelAnimationFrame(raf); }
  function start(who, inMs, holdMs, outMs) {
    stop(); const mine = run, key = C[who] ? who : 'boy', m = C[key];
    const box = document.getElementById('br-stage');
    box.innerHTML = '<canvas width="800" height="900"></canvas>';
    box.dataset.who = key;
    const art = box.firstChild, gl = setup(art), img = new Image();
    const t0 = g.performance.now();
    img.onload = () => {
      if (mine !== run) return;
      if (gl) gl.gl.texImage2D(gl.gl.TEXTURE_2D, 0, gl.gl.RGBA, gl.gl.RGBA, gl.gl.UNSIGNED_BYTE, img);
      else art.getContext('2d').drawImage(img, 0, 0);
      const frame = () => {
        if (mine !== run) return;
        const e = g.performance.now() - t0, out = e - inMs - holdMs;
        const b = e < inMs ? ease(e / inMs) : out < 0 ? 1 : 1 - ease(out / outMs);
        const k = e < inMs ? Math.min(ease(e / 600), ease((inMs - e) / 700)) : out < 0 ? 0 : Math.min(ease(out / 500), ease((outMs - out) / 900));
        if (gl) {
          const G = gl.gl, U = gl.u;
          G.uniform1f(U.b, b); G.uniform1f(U.t, e / 1000); G.uniform1f(U.k, k); G.uniform1f(U.o, out >= 0 ? 1 : -1);
          G.uniform2f(U.c, m.chest[0], m.chest[1]); G.uniform2f(U.n, m.nose[0], m.nose[1] - 30 * b);
          G.drawArrays(G.TRIANGLE_STRIP, 0, 4);
        }
        box.dataset.breath = b.toFixed(2);
        raf = g.requestAnimationFrame(frame);
      };
      frame();
    };
    img.src = './assets/br-' + key + '.webp';
  }
  g.FTBreathe = { start, stop };
})(window);
