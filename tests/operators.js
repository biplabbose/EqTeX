(async()=>{
 if(!window.appReady||window.testStarted)return;window.testStarted=true;
 const failures=[],checks={};
 const newNames=['Scripts & annotations','Fractions','Roots','Derivatives & limits','Large operators','Sets','Logic'];
 checks.noPlaceholderBoxes=paletteGroups.every(g=>g.items.every(x=>x.before.trim()==='\\square'||!previewFor(x).includes('\\square')));checks.noLargeFraction=paletteGroups.find(g=>g.name==='Fractions').items.every(x=>x.before!=='\\dfrac{');checks.separateGroups=newNames.every(n=>paletteGroups.some(g=>g.name===n))&&!paletteGroups.some(g=>g.name==='Structures'||g.name==='Sets & large operators');
 for(const group of paletteGroups)for(const item of group.items){try{const node=await MathJax.tex2svgPromise(previewFor(item),{display:false});if(node.querySelector('[data-mml-node="merror"]'))failures.push({label:item.label,error:node.textContent})}catch(e){failures.push({label:item.label,error:e.message})}}
 for(const name of newNames){
  const group=paletteGroups.find(g=>g.name===name);
  for(const item of group.items){code.value='a+b';code.setSelectionRange(0,3);insert(item.before,item.after);await render();if(!svgText)failures.push({label:item.label,error:$('status').textContent,code:code.value})}
  closePalette();[...document.querySelectorAll('.palette-trigger')].find(b=>b.getAttribute('aria-label')===name).click();checks[name+' fits']=$('paletteGrid').scrollHeight<=$('paletteGrid').clientHeight+1;
 }
 const keys=paletteGroups.flatMap(g=>g.items.map(i=>i.before.trim()+'|'+i.after.trim()));checks.noDuplicates=new Set(keys).size===keys.length;
 checks.largeOperatorCount=paletteGroups.find(g=>g.name==='Large operators').items.length===50;checks.noExamples=![...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Examples');
 closePalette();$('transparent').checked=false;code.value=String.raw`\prescript{a}{b}{X}_{c}^{d}+\sqrt[n]{\frac{x}{y}}`;await render();checks.exportReady=!!svgText;
 [...document.querySelectorAll('.palette-trigger')].find(b=>b.getAttribute('aria-label')==='Large operators').click();native('testResult',{checks,failures,count:keys.length,svg:svgText});
})()
