(()=>{
const hero=document.querySelector('#view-dashboard .hero'),art=hero.querySelector('#home-art');
const sky=document.createElement('div');sky.className='hs-clouds';sky.setAttribute('aria-hidden','true');
// file, top %, width cqw, seconds, start 0..1, opacity, direction
[['H',1,46,120,.12,.85,0],['J1',7,26,95,.68,.30,1],['H',19,34,150,.62,.75,1],['J2',27,30,135,.30,.26,0],
 ['H',34,58,105,.78,.95,0],['J1',42,20,85,.05,.34,1],['H',48,40,140,.34,.85,1],['J0',13,18,170,.45,.24,0]]
.forEach(([f,t,w,d,o,a,r])=>{const c=document.createElement('i');c.className='hs-c '+f;
 c.style.cssText=`top:${t}%;width:${w}cqw;opacity:${Math.min(1,f=='H'?1:a*1.7)};animation-duration:${d}s;animation-delay:${-d*o}s;animation-direction:${r?'reverse':'normal'};--o:${o*100}`;sky.appendChild(c)});
hero.prepend(sky);
const birds=document.createElement('div');birds.className='hs-birds';
// left cqw, top cqw, size cqw, travel x, travel s, arc s, flap s, delay
[[12,-7,6,26,31,9,1.5,3],[25,-1,4.4,20,37,11,1.75,14],[70,-11,5.4,-28,34,10,1.6,8],[90,4,4,-12,41,13,1.9,22]]
.forEach(([x,y,s,dx,t,u,f,d])=>birds.insertAdjacentHTML('beforeend',
`<span class="hs-p" style="left:${x}cqw;top:${y}cqw;width:${s}cqw;--dx:${dx}cqw;animation-duration:${t}s;animation-delay:-${d}s"><span class="hs-a" style="animation-duration:${u}s;animation-delay:-${d/2}s"><svg viewBox="-20 -12 40 24" style="--f:${f}s;--d:-${d/7}s"><path class="l" d="M0 0Q-7-7-18-3Q-8-3 0 3Z"/><path class="r" d="M0 0Q7-7 18-3Q8-3 0 3Z"/></svg></span></span>`));
art.appendChild(birds);
})();
