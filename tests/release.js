const checks={};
const check=(name,v)=>checks[name]=!!v;
$('help').click();
check('Help sections',$('dialogBody').querySelectorAll('h3').length===7);
check('Help equations',$('dialogBody').querySelectorAll('.helpMath svg').length===4&&!$('dialogBody').querySelector('[data-mml-node="merror"]'));
$('dialog').close();
colors();check('colour button',$('dialogBody').lastElementChild.textContent==='advance colors');$('dialog').close();
for(const group of ['Logic','Sets','Integrals']){
 document.querySelector('[aria-label="'+group+'"]').click();
 const cells=[...$('paletteGrid').children];
 check(group+' icons',cells.every(b=>b.querySelector('svg')&&!b.querySelector('[data-mml-node="merror"]')));
 if(group==='Integrals'){
  const dims=cells.map(b=>[b.getAttribute('aria-label'),b.querySelector('svg').getBoundingClientRect().height]);
  check('Integral sizes',dims[0][1]>dims.find(x=>x[0].startsWith('Small integral'))[1]+2)
 }
 closePalette()
}
for(const [input,ok] of [['a&b',false],['a\\\\b',false],['x}y',false],['a\\&b',true],['\\begin{matrix}a&b\\\\c&d\\end{matrix}',true]]){
 setCode('x+');matrix();$('cells').firstChild.value=input;$('dialogBody').querySelector('.primary').click();
 check(input,ok?!$('dialog').open&&code.value.includes(input):$('dialog').open&&code.value==='x+'&&$('cells').firstChild.value===input&&$('dialogBody').querySelector('[role=alert]').textContent);
 if($('dialog').open)$('dialog').close();
}
for(const s of ['{}^{14}{C}','\\prescript{14}{}{C}','{}_{6}{C}','{}_{6}\\!{C}']){
 await test(s);check('no false field '+s,svgText&&activeSelection()?.plan.holes.length===0)
}
for(const s of ['x&=y','}\\sqrt[3]{x+[','\\textcolor{notacolor}{xyz}']){
 const r=await test(s);log(r);check('warning '+s,!r[1]&&!r[2].includes('Ready'))
}
for(const s of ['\\frac{}{}','\\sqrt[]{}','\\sum_{}^{} {}','\\textcolor{red}{}+b+b']){
 await test(s);check('warn '+s,outputWarning().includes('Incomplete'))
}
await test('\\text{বাংলা পরীক্ষা}');check('shaped words',svgText.includes('বাংলা')&&svgText.includes('পরীক্ষা'));
await test('\\sqrt{x}+y');check('recovery',svgText&&!outputWarning());
native('done',{checks,failures})
