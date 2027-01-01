(async()=>{
 if(!window.appReady||window.testStarted)return;window.testStarted=true;
 const failures=[],checks={};
 const greek=paletteGroups.find(g=>g.name==='Greek letters'),brackets=paletteGroups.find(g=>g.name==='Brackets');
 checks.completeGreekAlphabet=['lowercase','uppercase'].every(c=>greek.items.filter(x=>x.letterCase===c).length===24&&new Set(greek.items.filter(x=>x.letterCase===c).map(x=>x.letter)).size===24);
 checks.noExamplesButton=![...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Examples');
 checks.separateFonts=paletteGroups.find(g=>g.name==='Fonts').items.every(x=>x.before.startsWith('\\math'))&&!paletteGroups.some(g=>g.name==='Fonts & brackets');
 for(const group of paletteGroups)for(const item of group.items){try{const node=await MathJax.tex2svgPromise(previewFor(item),{display:false});if(node.querySelector('[data-mml-node="merror"]'))failures.push({label:item.label,error:node.textContent})}catch(e){failures.push({label:item.label,error:e.message})}}
 for(const group of [greek,brackets]){
  for(const item of group.items){
   code.value=group===brackets?String.raw`\frac{x^2+1}{y}`:'';code.setSelectionRange(0,code.value.length);insert(item.before,item.after);await render();
   if(!svgText)failures.push({label:item.label,error:$('status').textContent});
   if(group===greek){code.setRangeText('x',code.selectionStart,code.selectionEnd,'end');await render();if(!svgText)failures.push({label:item.label,error:'Letter merges with following x'})}
  }
  closePalette();[...document.querySelectorAll('.palette-trigger')].find(b=>b.getAttribute('aria-label')===group.name).click();
  checks[group.name+' fits']=$('paletteGrid').scrollHeight<=$('paletteGrid').clientHeight+1;
 }
 const keys=paletteGroups.flatMap(g=>g.items.map(i=>i.before.trim()+'|'+i.after.trim()));checks.noDuplicates=new Set(keys).size===keys.length;
 closePalette();$('transparent').checked=false;
 code.value=String.raw`\left\langle\frac{\alpha+Α}{\beta+Β}\right\rangle+\left\{\frac{x}{y}\right.+\overbracket{a+b}^{n}`;await render();checks.exportReady=!!svgText;
 [...document.querySelectorAll('.palette-trigger')].find(b=>b.getAttribute('aria-label')==='Brackets').click();
 native('testResult',{checks,failures,count:keys.length,greek:greek.items.length,brackets:brackets.items.length,svg:svgText});
})()
