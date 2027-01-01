const failed=[];let n=0;
function check(tag,ok){n++;if(!ok)failed.push({tag,src:code.value,pos:selectionOfCode()})}
async function draw(src){
 snapshot();code.value=src;await render();const s=activeSelection();
 if(!s)throw Error('Missing preview '+src+' '+$('status').textContent);
 await s.img.decode();return s
}
function click(s,t){
 if(!t)return false;
 const b=s.img.getBoundingClientRect(),opts={clientX:b.x+t.x+t.w/2,clientY:b.y+t.y+t.h/2,bubbles:true};
 code.setSelectionRange(0,0);
 s.img.dispatchEvent(new PointerEvent('pointermove',opts));
 s.img.dispatchEvent(new MouseEvent('click',opts));
 return sameRange(selectionOfCode(),t.range)&&!s.selected.hidden
}
const cases=['\\frac{}{}','\\sqrt[]{}','x^{}','x_{}','\\left\\{  \\right\\}','\\frac{\\frac{}{}}{}','\\sqrt{\\frac{}{}}','\\iint\\nolimits_{}^{} {}','\\left(  \\right)','\\sqrt{}','\\frac{a}{}','\\frac{}{b}'];
for(const size of [16,28,48,80]){
 $('size').value=size;
 for(const src of cases){
  let s=await draw(src);
  const stops=fields(src);
  check('marker count',s.targets.filter(t=>t.hole).length===stops.length);
  check('clean output',!svgText.includes('data-empty-field')&&!svgText.includes('25A1')&&!svgText.includes('□'));
  for(const p of stops){
   s=await draw(src);
   check('hole click',click(s,s.targets.find(t=>t.hole&&t.range[0]===p)));
   typed('Q');check('insert',code.value===src.slice(0,p)+'Q'+src.slice(p));
   await render();check('cleared',activeSelection()?.targets.filter(t=>t.hole).length===stops.length-1);
   code.setSelectionRange(p,p+1);document.execCommand('delete');await render();
   check('restored',code.value===src&&activeSelection()?.targets.filter(t=>t.hole).length===stops.length)
  }
 }
}
$('size').value=28;
for(const name of ['Integrals','Large operators']){
 let count=0;
 for(const item of paletteGroups.find(g=>g.name===name).items){
  const raw=item.before+item.after;
  for(const body of [raw,raw.replace(/\{\}/g,'{x}')]){
   const src='P+'+body+'+Q',s=await draw(src);
   const op=s.targets.find(t=>t.range[0]===2&&t.range[1]===2+body.length);
   check(name+' operator',click(s,op)&&code.value.slice(...selectionOfCode())===body);
   if(op){document.execCommand('delete');check('delete leaves surrounding terms',code.value==='P++Q')}
   count++
  }
 }
 log({name,count})
}
for(const env of ['matrix','pmatrix','bmatrix','Bmatrix','vmatrix','Vmatrix','cases']){
 const mat='\\begin{'+env+'}0&0\\\\0&0\\end{'+env+'}',src='P+'+mat+'+Q',s=await draw(src);
 const fence=s.targets.filter(t=>src.slice(...t.range)===mat),cells=s.targets.filter(t=>src.slice(...t.range)==='0');
 check('unique cells',new Set(cells.map(t=>t.range[0])).size===4);
 for(const t of cells)check('cell',click(s,t));
 if(env!=='matrix'){
  check('fences',fence.length===(env==='cases'?1:2));
  for(const t of fence)check('select matrix',click(s,t))
 }
 click(s,cells[0]);key('ArrowUp',{ctrlKey:true});check('expand cell',code.value.slice(...selectionOfCode())===mat)
}
const nested='\\frac{\\sqrt{x^2+y^2}}{\\sum_{i=1}^n {a_i}}',tree=await draw(nested);
const chain=['x','x^2','x^2+y^2','\\sqrt{x^2+y^2}',nested];
click(tree,tree.targets.find(t=>nested.slice(...t.range)==='x'));
for(const want of chain.slice(1)){key('ArrowUp',{ctrlKey:true});check('up '+want,nested.slice(...selectionOfCode())===want)}
for(const want of chain.slice(0,-1).reverse()){key('ArrowDown',{ctrlKey:true});check('down '+want,nested.slice(...selectionOfCode())===want)}
for(const src of ['\\frac{}{}','\\iint\\nolimits_{}^{} {}','\\sqrt[]{}','\\left\\{  \\right\\}']){
 await draw(src);label(src);copySource();await copyMathML();await copyOfficeMath();await exportEquation('image');for(const format of ['svg','png','pdf'])await exportEquation('export',format)
}
native('done',{n,failed,failures})
