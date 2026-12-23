const shapes={
home:'M3 10 12 3l9 7v10H14v-6h-4v6H3z', book:'M12 6C9 4 4 4 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',map:'M4 3h6v5H4zM14 16h6v5h-6zM4 16h6v5H4zM7 8v8m0-4h10v4',exam:'M9 5H5v16h14V5h-4M9 3h6v4H9zM9 14l2 2 5-5',
progress:'M4 4v16h17M8 15v-3m5 3V8m5 7V5',linux:'M4 5h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M6 10l3 3-3 3m6 0h5',net:'M9 2h6v6H9zM2 16h6v6H2zM16 16h6v6h-6zM12 8v4m-7 4v-4h14v4',
globe:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
cpu:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
dict:'M3 5q0-2 2-2h14v18H5q-2 0-2-2zm0 14q0-2 2-2h14M8 8h6m-6 4h4',arrow:'M4 12h16m-7-7 7 7-7 7',right:'m9 6 6 6-6 6',back:'M20 12H4m7-7-7 7 7 7',check:'m4 12 5 5L20 6',clock:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 6v6l4 2',lock:'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',menu:'M3 6h18M3 12h18M3 18h18',cross:'M6 6l12 12M6 18 18 6',search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',review:'M3 10a9 9 0 1 1 2 8M3 4v6h6M12 7v5l4 2',profile:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0',calendar:'M3 5h18v16H3zM8 3v5m8-5v5M3 11h18M8 15h1m5 0h1',shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',layers:'m2 7 10-5 10 5-10 5zm0 5 10 5 10-5M2 17l10 5 10-5',archive:'M4 9h16v12H4zM3 4h18v5H3zm7 9h4',dots:'M4 6h1m-1 6h1m-1 6h1M9 6h11M9 12h11M9 18h11',mentor:'M4 4h16v13h-9l-6 4v-4H4zM8 9h8m-8 4h5',external:'M14 4h6v6m0-6L10 14m0-9H4v15h15v-6',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',lab:'M9 3h6m-5 0v7L3 20q0 1 2 1h14q2 0 2-1l-7-10V3m-7 12h10'};
const icon=(id,n=20)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${shapes[id]}"/></svg>`;
const mark=`<svg viewBox="0 0 44 48" width="38" height="42" fill="none" aria-hidden="true"><path d="M21 3 40 13v11q0 12-19 21Q3 36 3 24V13z" fill="#28cfbd" opacity=".12"/><path stroke="#57efdb" stroke-width="3.2" d="M39 17v-5L21.5 3 4 12v12q0 10 17.5 20Q39 34 39 24v-2H24"/><path d="m29 16-8-4-9 5v7q0 5 9 11l7-5" stroke="#57efdb" stroke-width="3.2"/></svg>`;
// Perspective map of a protected network. All shapes are local and resolution independent.
function landscape(){
 const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const tile=(x,y,s,l=1)=>`<g transform="translate(${x} ${y}) scale(${s})">
 <ellipse rx="62" ry="30" fill="#040e21" opacity=".6"/>
 ${many(l,i=>`<g transform="translate(0 ${-i*21})">
 <path d="M-46-12 0 10 46-12V1L0 25-46 1Z" fill="url(#wall)" stroke="#3da8b9"/>
 <path d="M0 11v14" stroke="#3abfce"/>
 <path d="M0-36 46-12 0 11-46-12Z" fill="url(#cap)" stroke="#6acbd5" stroke-width="1.2"/>
 <path d="m-38-2 16 8m-13-10 14 7" stroke="#38eacb" stroke-width="1.2"/>
 ${many(4,j=>`<circle cx="${10+j*6}" cy="${12-j*3}" r="1.55" fill="${j===2?'#4e97ce':'#7fffe7'}"/>`)}
 </g>`)}
 </g>`;
 const wire=(d,i)=>`<path d="${d}" stroke="#1b8496" fill="none" stroke-width="1.7"/><path d="${d}" stroke="#55ffeb" fill="none" stroke-width="2.4" class="trace t${i%3}"/>`;
 return `<svg class="scene" viewBox="0 0 560 330" aria-hidden="true">
 <defs>
 <pattern id="mesh" width="66" height="34" patternUnits="userSpaceOnUse"><path d="M0 17 33 0 66 17 33 34Z" fill="none" stroke="#5289bd" opacity=".23" stroke-width=".8"/><circle cx="33" r="1.3" fill="#4cacb6" opacity=".45"/></pattern>
 <linearGradient id="wall"><stop stop-color="#122a4c"/><stop offset=".49" stop-color="#164464"/><stop offset=".5" stop-color="#09233e"/><stop offset="1" stop-color="#134059"/></linearGradient>
 <linearGradient id="cap" x2=".7" y2="1"><stop stop-color="#256387"/><stop offset="1" stop-color="#0f354e"/></linearGradient>
 <linearGradient id="glass" x1="0" y1="0" x2=".8" y2=".9"><stop stop-color="#7cfff3"/><stop offset=".32" stop-color="#29e4d0"/><stop offset="1" stop-color="#05768c"/></linearGradient>
 <radialGradient id="aura"><stop stop-color="#18dcca" stop-opacity=".37"/><stop offset="1" stop-color="#1093a8" stop-opacity="0"/></radialGradient>
 <filter id="glow" x="-60%" width="220%" y="-60%" height="220%"><feGaussianBlur stdDeviation="6"/></filter>
 </defs>
 <path fill="url(#mesh)" d="M0 0h560v330H0z"/>
 <ellipse fill="url(#aura)" cx="300" cy="175" rx="230" ry="165"/>
 ${['M-10 148 93 201 204 144 280 183','M560 48 454 103 400 75 300 127','M54 340 200 263 200 226 278 186','M296 182 453 263 560 208','M300 169 451 91 574 155','M386 340 270 280 370 228','M36 28 173 99 215 77 284 112','M91 200 152 232 91 264 0 217','M558 294 506 267 387 329'].map(wire).join('')}
 ${[[91,201],[198,264],[451,263],[451,91],[173,99],[506,267],[91,264]].map(([x,y])=>`<g transform="translate(${x} ${y})"><ellipse rx="9" ry="5" fill="#113b51" stroke="#50d9dc"/><ellipse rx="4" ry="2.5" fill="#7affe9"/></g>`).join('')}
 ${tile(141,156,.83,2)}${tile(453,110,.91,3)}${tile(435,256,.91,2)}${tile(174,271,.68)}
 ${tile(294,203,2.08,2)}
 <g transform="translate(294 162)"><path d="M-74 0 0-37 74 0 0 37Z" fill="#0d3145" stroke="#2eead2" stroke-width="2"/>
 <ellipse rx="60" ry="21" fill="#1bffd9" opacity=".55" filter="url(#glow)"/>
 ${many(13,i=>`<path d="M${i*8-48} ${9-Math.abs(6-i)*2}v${-38-i%4*11}" stroke="#48e6de" opacity=".55" stroke-dasharray="1 4"/>`)}
 </g>
 <g transform="translate(298 36) skewY(-10)">
 <path id="plate" d="M0 0Q25 23 64 31L63 81Q61 128 0 163Q-59 125-63 81L-64 31Q-26 23 0 0Z" fill="#1bfee0" filter="url(#glow)" opacity=".68"/>
 <use href="#plate" transform="translate(-10 -4)" filter="none"/>
 <path d="M0 0Q25 23 64 31L63 81Q61 128 0 163Q-59 125-63 81L-64 31Q-26 23 0 0Z" fill="url(#glass)" stroke="#adfff4" stroke-width="2.6"/>
 <path d="M0 12Q22 31 54 38L53 80Q50 120 0 151Q-50 116-53 80L-54 38Q-21 30 0 12Z" fill="#0c5166" stroke="#91fff0" stroke-width="1.5"/>
 <path d="M0 12Q22 31 54 38L53 80Q50 120 0 151Z" fill="#108b90"/>
 <path d="m-25 80 17 18 35-41" stroke="#5affdf" stroke-width="14" fill="none" filter="url(#glow)"/>
 <path d="m-25 80 17 18 35-41" stroke="#d2fff5" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
 </g></svg>`;
}
