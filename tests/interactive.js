async function inspect(src,size=28,scan=false){
 $('size').value=size;code.value=src;await render();
 const out={src,size,clicks:[]};
 if(!svgText){out.error=$('status').textContent;return out}
 const img=previewPane.firstElementChild;
 await img.decode();
 const svg=document.importNode(new DOMParser().parseFromString(svgText,'image/svg+xml').documentElement,true);
 svg.style.cssText='position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;vertical-align:top';
 document.body.append(svg);
 const box=svg.getBoundingClientRect();
 const glyphs=[...svg.querySelectorAll('g[data-mml-node]')].filter(el=>['mi','mo','mn','mtext','ms'].includes(el.dataset.mmlNode));
 out.nodes=svg.querySelectorAll('g[data-mml-node]').length;
 const pickAt=(x,y)=>{
  code.setSelectionRange(0,0);
  const b=img.getBoundingClientRect(),opts={clientX:b.x+x,clientY:b.y+y,bubbles:true};
  img.dispatchEvent(new PointerEvent('pointermove',opts));
  const hover=img.style.cursor==='pointer';
  img.dispatchEvent(new MouseEvent('click',opts));
  const a=code.selectionStart,z=code.selectionEnd;
  return {hover,a,z,sel:src.slice(a,z)}
 };
 for(const el of glyphs){
  const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
  const name=[...el.querySelectorAll('[data-c]')].map(p=>String.fromCodePoint(parseInt(p.dataset.c,16))).join('').normalize('NFKC')||el.textContent||'?';
  const x=r.x+r.width/2-box.x,y=r.y+r.height/2-box.y;
  const hit=pickAt(x,y);
  out.clicks.push({name,...hit});
 }
 if(scan){
  const ranges=new Set();
  for(let i=1;i<box.width;i+=2)for(let j=1;j<box.height;j+=2){
   const p=pickAt(i,j);if(p.sel)ranges.add(p.a+':'+p.sel)
  }
  out.ranges=[...ranges]
 }
 svg.remove();return out
}
const checks={};
const assertHit=(name,ok)=>{checks[name]=!!ok;if(!ok)throw Error(name)};
for(const size of [12,28,48,80]){
 const sample='\\iint\\nolimits_{x} {z}=\\left( \\forall \\gamma  \\right)';
 const row=await inspect(sample,size);
 const expected=['\\iint\\nolimits_{x} {z}','x','z','=','(','\\forall','\\gamma',')'];
 assertHit('double integral '+size,row.clicks.length===8&&row.clicks.every((c,i)=>c.sel===expected[i]&&sample.indexOf(c.sel)===c.a));
 for(const src of ['x_1^2','x^{2}_{1}','\\int_0^1 x^2\\,dx','\\sum\\limits_{0}^{1}','\\sqrt[\\frac{1}{2}]{\\frac{3}{4}}','x_{\\frac{3}{4}}^{\\frac{1}{2}}','\\sin(x)=y']){
  const r=await inspect(src,size);
  const digits=r.clicks.filter(c=>/^[0-9()]$/.test(c.name));
  assertHit(src+' '+size,digits.length===(src.match(/[0-9()]/g)||[]).length&&digits.every(c=>c.sel===c.name&&src.indexOf(c.name)===c.a))
 }
 const same=await inspect('\\sqrt[\\frac{1}{2}]{\\frac{1}{2}}',size);
 const ones=same.clicks.filter(c=>c.name==='1');
 assertHit('duplicate offsets '+size,ones.length===2&&ones[0].a===25&&ones[1].a===12);
}
native('done',{checks,failures})
