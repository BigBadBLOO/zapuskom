const fs=require('fs'),path=require('path');
const L={
 З:[56,'M10 32V28a18 18 0 0 1 36 0v5a16 16 0 0 1-16 16h-8M30 49a16 16 0 0 1 16 16v7a18 18 0 0 1-36 0v-4'],
 А:[56,'M10 100V28a18 18 0 0 1 36 0V100M10 63H46'],
 П:[56,'M10 100V10H46V100'],
 У:[56,'M10 0V36a18 18 0 0 0 18 18H46M46 0V72a18 18 0 0 1-18 18H12'],
 С:[54,'M44 34V28a17 18 0 0 0-34 0V72a17 18 0 0 0 34 0V66'],
 К:[60,'M10 0V100M58-18.4L20 50L58 118.4'],
 О:[56,'M10 28a18 18 0 0 1 36 0V72a18 18 0 0 1-36 0z'],
 М:[74,'M10 100V-20L37 52L64-20V100']};
const gap=9,pad=22,out=18;
const word=(s,x)=>{let d='';for(const c of s){const[w,p]=L[c];d+=`<path transform="translate(${x})" d="${p}"/>`;x+=w+gap}return[d,x-gap]};
const [a,x1]=word('ЗА',0),k0=x1+12,[b,x2]=word('ПУСК',k0+pad),k1=x2+pad-4,[c,x3]=word('ОМ',k1+12);
const H=100+out*2;
const press=`<style>@media (prefers-reduced-motion:no-preference){.k{transform-origin:${(k0+k1)/2}px 50px;animation:p .4s .35s ease-out}}@keyframes p{40%{transform:scale(.9)}}</style>`;
const mk=(ink,key,on,extra='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-out} ${x3} ${H}" role="img" aria-label="Запуском">${extra}<defs><clipPath id="l"><path d="M0 0H${x3}V100H0z"/></clipPath></defs><g clip-path="url(#l)" fill="none" stroke="${ink}" stroke-width="20" stroke-miterlimit="10">${a}${c}</g><g class="k"><rect x="${k0}" y="${-out}" width="${k1-k0}" height="${H}" rx="20" fill="${key}"/><g clip-path="url(#l)" fill="none" stroke="${on}" stroke-width="20" stroke-miterlimit="10">${b}</g></g></svg>`;
const w=(n,s)=>fs.writeFileSync(path.join(__dirname,n),s);
w('logo.svg',mk('#0c2a20','#00804a','#fff'));w('logo-press.svg',mk('#0c2a20','#00804a','#fff',press));w('logo-light.svg',mk('#fff','#fff','#00633a'));w('logo-mono.svg',mk('#000','#000','#fff'));
w('favicon.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#00804a"/><path d="M21 50V19H43V50" fill="none" stroke="#fff" stroke-width="10"/></svg>');
