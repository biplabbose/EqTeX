(async()=>{try{
const log=v=>native('data',{v}),label=label=>native('label',{label}),tick=n=>native('tick',{n}),wait=ms=>new Promise(r=>setTimeout(r,ms)),t=String.raw;
const key=(key,opts={})=>code.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key,...opts}));
const typed=(data,inputType='insertText')=>{
 if(code.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,cancelable:true,data,inputType}))){
 code.setRangeText(data,code.selectionStart,code.selectionEnd,'end');
 code.dispatchEvent(new InputEvent('input',{bubbles:true,data,inputType}))}
};
const put=(s)=>{code.select();typed(s,'insertFromPaste')};
const details=()=>[code.value,!!svgText,$('status').textContent.slice(0,135),$('preview').firstChild?.alt===code.value];
const test=async s=>{put(s);await render();return details()};
let seed=169;const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n};
const pick=a=>a[rnd(a.length)];
const failures=[];window.addEventListener('error',e=>failures.push(e.message));window.addEventListener('unhandledrejection',e=>failures.push(String(e.reason)));
tick(0);
