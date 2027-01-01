let clicked=0;let total=0,found=0,n=0;const misses=[];
for(const group of paletteGroups)for(const item of group.items){
 const src=item.before+item.after,stops=fields(src);
 if(!stops.length)continue;
 n++;code.value=src;await render();const s=activeSelection();
 if(s){await s.img.decode();const b=s.img.getBoundingClientRect();for(const t of s.targets.filter(t=>t.hole)){code.setSelectionRange(0,0);s.img.dispatchEvent(new MouseEvent("click",{clientX:b.left+t.x+t.w/2,clientY:b.top+t.y+t.h/2,bubbles:true}));if(sameRange(selectionOfCode(),t.range))clicked++;else failures.push([src,t.range,selectionOfCode()])}}
 const seen=s?.targets.filter(t=>t.hole).map(t=>t.range[0])||[];
 total+=stops.length;
 const missing=stops.filter(i=>!seen.includes(i));found+=stops.length-missing.length;
 if(missing.length)misses.push({src,missing,seen,ok:!!s});
 if(svgText.includes('data-empty-field'))failures.push(src)
}
native('done',{n,total,found,clicked,misses,failures})
