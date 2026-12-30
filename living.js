/* Living background for the traveller screen: one small WebGL canvas over the still art (drifting clouds, swaying leaves and grass, soft mist).
   30 fps, paused when hidden, not started with reduced motion. Without WebGL the still picture remains. The characters are separate and never move. */
(function (g) {
  'use strict';
  const FS = `precision mediump float; varying vec2 v; uniform sampler2D a,m; uniform float t;
  void main(){
    float leaf=texture2D(m,v).r;
    float gust=.65+.35*sin(t*.45+v.x*3.);
    vec2 w=vec2(sin(t*1.7+v.y*38.+v.x*17.)+.5*sin(t*2.9+v.x*61.), .4*sin(t*2.1+v.x*43.))*.0042*gust*leaf;
    vec3 c=texture2D(a,v+w).rgb; vec3 k=texture2D(m,v).rgb;
    float x=fract((v.x+t*.008)*.5)*2.; x=x>1.?2.-x:x;
    float cl=texture2D(m,vec2(x,v.y)).b;
    c=mix(c,vec3(.97,.98,1.),cl*k.g*.95);
    float band=smoothstep(.2,.26,v.y)*(1.-smoothstep(.27,.34,v.y))+.7*smoothstep(.62,.68,v.y)*(1.-smoothstep(.7,.78,v.y));
    float mist=.5+.5*sin(v.x*7.-t*.22+sin(v.y*30.+t*.15));
    c=mix(c,vec3(.93,.96,1.),band*mist*mist*.2);
    gl_FragColor=vec4(c,1.);
  }`;
  g.FTLiving = function (stage) {
    if (g.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const d = g.document, cv = d.createElement('canvas'), gl = cv.getContext('webgl', { powerPreference: 'low-power' });
    if (!gl) return;
    const load = src => new Promise((ok, no) => { const i = new g.Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    Promise.all([load('./assets/ob3.webp'), load('./assets/ob3-mask.png')]).then(imgs => {
      const p = gl.createProgram();
      [[gl.VERTEX_SHADER, 'attribute vec2 q; varying vec2 v; void main(){v=vec2(q.x*.5+.5,.5-q.y*.5);gl_Position=vec4(q,0.,1.);}'], [gl.FRAGMENT_SHADER, FS]].forEach(([type, code]) => {
        const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s);
      });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
      gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      imgs.forEach((img, n) => {
        gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      });
      gl.uniform1i(gl.getUniformLocation(p, 'm'), 1);
      const time = gl.getUniformLocation(p, 't');
      cv.className = 'ob-live'; cv.setAttribute('aria-hidden', 'true'); cv.width = 720; cv.height = 1280;
      gl.viewport(0, 0, 720, 1280);
      stage.firstElementChild.after(cv);
      let last = 0;
      const frame = now => {
        if (!cv.isConnected) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return; }
        if (now - last >= 32 && !d.hidden) { last = now; gl.uniform1f(time, now / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3); }
        g.requestAnimationFrame(frame);
      };
      g.requestAnimationFrame(frame);
    }, () => {});
  };
})(window);
