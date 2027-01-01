(async()=>{
 if(!window.appReady||window.testStarted)return;window.testStarted=true;
 const failures=[],checks={};
 const keys=paletteGroups.flatMap(g=>g.items.map(i=>i.before.trim()+'|'+i.after.trim()));
 checks.noDuplicates=new Set(keys).size===keys.length;
 checks.noPhysicsOrChemistry=![...document.querySelectorAll('button')].some(b=>/^(Physics|Chemistry)$/.test(b.textContent.trim()));
 checks.noTextLayouts=!paletteGroups.some(g=>g.name==='Text & layouts');checks.fontsComplete=paletteGroups.find(g=>g.name==='Fonts').items.length===10;
 const has=(group,cmd)=>paletteGroups.find(g=>g.name===group).items.some(i=>i.before===cmd);
 checks.italics=has('Fonts','\\mathit{')&&has('Fonts','\\textit{');
 checks.binomial=has('Scripts & annotations','\\binom{')&&!has('Fractions','\\binom{');
 colors();
 const labels=cls=>Array.from(document.querySelectorAll(cls+' button'),b=>b.textContent);
 checks.basicColors=labels('.basic-colors').join(' ')==='White Black Violet Indigo Blue Green Yellow Orange Red';
 const otherColors=labels('.other-colors');
 checks.uniqueColors=new Set(labels('.colors').map(n=>n.toLowerCase())).size===33;
 checks.noCloseButtons=!document.querySelector('#paletteTray>.row button,#dialog>.row button');
 checks.sortedColors=otherColors.length===24&&otherColors.every((n,i)=>!i||otherColors[i-1].localeCompare(n,'en',{sensitivity:'base'})<=0);
 $('dialog').close();
 checks.noMatrixPresets=!paletteGroups.some(g=>g.items.some(i=>['Two by two matrix','Two by two determinant','Diagonal matrix'].includes(i.label)));checks.matrixBuilder=[...document.querySelectorAll('button')].some(b=>b.getAttribute('aria-label')==='Matrices');checks.twoArrowPalettes=paletteGroups.some(g=>g.name==='Arrows')&&paletteGroups.some(g=>g.name==='Annotated arrows');
 for(const group of paletteGroups)for(const item of group.items){try{const node=await MathJax.tex2svgPromise(previewFor(item),{display:false});if((node.querySelector('[data-mml-node="merror"]')||node.textContent.includes('\\')))failures.push({label:item.label,error:node.textContent})}catch(e){failures.push({label:item.label,error:e.message})}}
 for(const name of ['Arrows','Annotated arrows','Accents','Derivatives & limits','Operators','Brackets','Fonts']){
  const group=paletteGroups.find(g=>g.name===name);
  for(const item of group.items){code.value='a';code.setSelectionRange(0,1);insert(item.before,item.after);await render();if(!svgText)failures.push({label:item.label,error:$('status').textContent,code:code.value})}
  closePalette();[...document.querySelectorAll('.palette-trigger')].find(b=>b.getAttribute('aria-label')===name).click();checks[name+' fits']=$('paletteGrid').scrollHeight<=$('paletteGrid').clientHeight+1;
 }
 closePalette();code.value=String.raw`\xrightarrow[b]{a}\quad\underset{\cdot\mkern1mu\cdot\mkern1mu\cdot}{a}\quad\grad{f}\quad\braket{a}{b}`;await render();checks.exportReady=!!svgText;
 [...document.querySelectorAll('.palette-trigger')].find(b=>b.getAttribute('aria-label')==='Annotated arrows').click();
 const cells=[...$('paletteGrid').children];
 checks.grid=cells.length===27 && new Set(cells.map(c=>c.offsetTop)).size===6 && new Set(cells.map(c=>c.offsetLeft)).size===5;
 checks.image=!$('imageMode') && !!$('size') && !!$('preview').querySelector('img');
 await $('preview').querySelector('img').decode();
 checks.loaded=$('preview').querySelector('img').naturalWidth>0;
 const openSpacing=()=>{closePalette();document.querySelector('[aria-label="Spacing & dots"]').click()};
 const pick=i=>{openSpacing();$('paletteGrid').children[i].click()};
 code.value=String.raw`a=b\\abc=d`;
 code.setSelectionRange(1,1);pick(0);
 let p=code.value.indexOf('=d');code.setSelectionRange(p,p);pick(0);await render();
 checks.alignment=!!svgText && code.value===String.raw`\begin{aligned}
a&=b\\abc&=d
\end{aligned}`;
 const widths=[];
 for(let i=1;i<12;i++){
  code.value='ab';code.setSelectionRange(1,1);pick(i);await render();
  if(!svgText || svgText.includes('merror') || svgText.includes('data-mjx-error'))failures.push({i,source:code.value});
  if(i<=6)widths.push(Number(new DOMParser().parseFromString(svgText,'image/svg+xml').documentElement.getAttribute('width')));
 }
 checks.spacingWidths=widths.every((w,i)=>w>0&&(!i||w>widths[i-1]));
 code.value=String.raw`\begin{aligned}
a&=b\,c\quad x_1,\ldots,x_n\\
abc&=d\;\cdots\;\vdots\;\iddots\;\ddots
\end{aligned}`;await render();openSpacing();
 checks.spacingFits=$('paletteGrid').scrollHeight<=$('paletteGrid').clientHeight+1;
 closePalette();
 const enter=shiftKey=>code.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',shiftKey,bubbles:true,cancelable:true}));
 setCode('a=b');enter(false);checks.enter=code.value==='a=b\\\\\n';
 enter(true);checks.sourceBreak=code.value==='a=b\\\\\n\n';
 setCode('a=b\\\\');enter(false);checks.noDoubleBreak=code.value==='a=b\\\\\n';
 const sample='a=b\\\\\nx+y \\leq c\\\\\n\\frac{a=b}{2} \\neq d\\\\\n\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}=M';
 setCode(sample);alignRows('relation');await render();
 const aligned=code.value;
 checks.mixed=!!svgText&&aligned.includes('a&=b')&&aligned.includes('&\\leq')&&aligned.includes('&\\neq')&&aligned.includes('a&b\\\\c&d\\end{pmatrix}&=M')&&aligned.includes('{a=b}');
 alignRows('relation');checks.repeat=code.value===aligned;
 alignRows('center');checks.center=code.value===sample;
 undo();checks.undoAlign=code.value===aligned;
 for(const mode of ['left','right','relation','center']){
  document.querySelector('[data-align="'+mode+'"]').click();await render();
  checks['switch '+mode]=!!svgText&&rowLayout(code.value).mode===mode&&code.value.includes('a&b\\\\c&d');
 }
 checks.roundtrip=code.value===sample;
 setCode('a=b=c\\\\x=y=z');alignRows('relation');checks.first=code.value.includes('a&=b=c');
 setCode('\\begin{aligned}a=b&=c\\\\x=y&=z\\end{aligned}');alignRows('relation');checks.manual=code.value.includes('a=b&=c');
 setCode('x');code.value='xy';code.dispatchEvent(new Event('input'));setCode('');undo();checks.pendingUndo=code.value==='xy';
 setCode('\\badEqtexCommand{x}');await render();checks.undefinedCommand=!svgText;
 setCode('a=b\\\\abc=d');alignRows('relation');alignRows('join');checks.join=code.value==='a=b abc=d';
 matrix();$('cells').children[3].value='42';$('cols').value=3;$('resize').click();checks.resizeCells=$('cells').children[4].value==='42';$('dialog').close();
 const triggers=[...document.querySelectorAll('.palette-trigger')];
 checks.uniform=triggers.every(t=>t.offsetWidth===50&&t.offsetHeight===40&&t.querySelectorAll('svg').length===1);
 for(const t of triggers.filter(t=>!t.classList.contains('tool-button'))){
  closePalette();t.click();
  const grid=$('paletteGrid');
  if(grid.scrollWidth>grid.clientWidth+1||grid.scrollHeight>grid.clientHeight+1)failures.push({overflow:t.getAttribute('aria-label')});
 }
 closePalette();setCode('a+b = c\\\\\nx \\leq y+1\\\\\np+q+r \\neq 0');alignRows('relation');await render();
 triggers.find(t=>t.getAttribute('aria-label')==='Derivatives & limits').click();
 await new Promise(resolve=>setTimeout(resolve,300));
 const last=$('paletteGrid').lastElementChild;
 last.dispatchEvent(new MouseEvent('mouseenter'));await new Promise(resolve=>setTimeout(resolve,360));
 checks.zoom=!detail.hidden&&detail.querySelector('svg')!==null;
 closePalette();await render();
 native('testResult',{checks,failures,count:keys.length,svg:svgText});
})()
