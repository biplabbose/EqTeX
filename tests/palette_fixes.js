let n=0;const failed=[];
function check(tag,pass){n++;if(!pass)failed.push({tag,code:code.value,caret:code.selectionStart})}
for(const group of paletteGroups)for(const item of group.items){
 if(!item.after)continue;
 setCode('P++Q');code.setSelectionRange(2,2);applyItem(item);
 const count=fields(code.value).length;
 for(let j=0;j<Math.max(count,1);j++){typed('abcde'[j]);key('Tab')}
 check('Exit '+item.label,code.selectionStart===code.value.length-2&&!fields(code.value).length);
}
for(const cmd of ['Huge','huge','Large','large','normalsize','small','tiny','displaystyle']){
 setCode('x+y');code.select();insert('\\'+cmd+' ');
 check(cmd,code.value==='{\\'+cmd+' x+y}');
}
for(const src of ['{}^{\\frac{a}{b}}\\!{x}','{}_{\\sqrt{2}}\\!{x}','{}^{a_{b}}\\!/\\!{}_{c}','{}^{a_{b}}\\!\\big/\\!{}_{c}']){
 check('no phantom field '+src,!fields(src).length);
}
for(const cmd of ['xrightarrow','xleftarrow','xleftrightarrow']){
 check(cmd+' lower',fields('\\'+cmd+'[]{}').length===1&&!fields('\\'+cmd+'[a]{}').length);
 check(cmd+' both',fields('\\'+cmd+'[{}]{}').length===2&&fields('\\'+cmd+'[{a}]{}').length===1);
}
for(const item of paletteGroups.find(g=>g.name==='Derivatives & limits').items.slice(0,6)){
 const src=item.before+item.after;setCode(src);code.setSelectionRange(0,0);key('Tab');
 await render();const s=activeSelection();
 check(item.label,code.selectionStart===item.before.length&&s?.targets.some(t=>t.hole&&t.range[0]===item.before.length));
}
for(const size of [16,28,48]){
 $('size').value=size;setCode('\\sqrt[\\frac{1}{2}]{\\frac{\\frac{1}{2}}{\\frac{1}{2}}}');
 await render();const s=activeSelection();await s.img.decode();
 const box=s.img.getBoundingClientRect(),t=s.targets.find(t=>t.bar&&t.range[0]===6);
 s.img.dispatchEvent(new MouseEvent('click',{clientX:box.x+t.x+t.w/2,clientY:box.y+t.y+t.h/2,bubbles:true}));
 check('index at '+size,code.selectionStart===6&&code.selectionEnd===17)
}
native('done',{n,failed,failures})
