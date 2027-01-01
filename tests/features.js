const checks={};
function check(k,v){checks[k]=!!v;if(!v)log([k,code.value,code.selectionStart,code.selectionEnd,$('status').textContent])}
const click=n=>document.querySelector('button[aria-label="'+n+'"]').click();
const send=(el,key)=>el.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key}));
for(const [s,r] of [['cube root','\\sqrt[3]{}'],['less than or equal','\\le '],['alpha','\\alpha '],['double integral','\\iint {']]){
 setCode('');$('search').click();$('query').value=s;$('query').dispatchEvent(new Event('input'));
 log([s,$('matches').firstElementChild?.textContent]);send($('query'),'Enter');check(s,code.value.startsWith(r))
}
setCode('');for(const ch of '\\fr')typed(ch);
check('suggestions',!$('suggestions').hidden);key('Tab');check('completion',code.value==='\\frac{}{}'&&code.selectionStart===6);
typed('a');key('Tab');typed('b');check('next',code.value==='\\frac{a}{b}');
setCode('');typed('\\sq');key('Escape');check('escape',$('suggestions').hidden&&code.value==='\\sq');
setCode('');typed('\\fr');key('Enter');check('enter',code.value==='\\fr\\\\\n');
setCode('');typed('\\sq');key('ArrowDown');key('Enter');check('indexed',code.value==='\\sqrt[]{}');
setCode('');typed('% \\fr');check('comment',$('suggestions').hidden);
for(const n of ['Fractions','Roots','Greek letters']){
 click(n);check('focus '+n,document.activeElement===$('paletteGrid').firstElementChild);
 send(document.activeElement,'ArrowRight');check('move '+n,document.activeElement===$('paletteGrid').children[1]);
 send(document.activeElement,'Escape');check('return '+n,document.activeElement.getAttribute('aria-label')===n)
}
setCode('a+b');code.select();click('Matrices');check('cell',$('cells').firstChild.value==='a+b');$('dialogBody').querySelector('.primary').click();check('matrix',code.value.endsWith('}'));
setCode('a+b');code.select();click('Greek letters');$('paletteGrid').firstChild.click();check('symbol',code.value==='\\alpha ');
for(const src of ['\\begin{pmatrix}x&y\\\\z&w\\end{pmatrix}','y=\\frac{x}{a+b}','\\alpha+\\beta','\\frac{x}{a+b}','\\frac{x^2}{\\sqrt[3]{a+b}}','\\sqrt{\\frac{a}{b}}','x_1^{10}','a+b=2','\\frac{a}{b}+\\frac{a}{c}']){
 setCode(src);await render();let img=previewPane.firstChild;await img.decode();const b=img.getBoundingClientRect();
 const picks=new Set();
 for(let y=2;y<b.height;y+=4)for(let x=2;x<b.width;x+=4){
  const opts={clientX:b.x+x,clientY:b.y+y,bubbles:true};
  img.dispatchEvent(new PointerEvent('pointermove',opts));
  if(img.style.cursor!=='pointer')continue;
  img.dispatchEvent(new MouseEvent('click',opts));if(code.selectionStart!==code.selectionEnd)picks.add(code.selectionStart+':'+code.value.slice(code.selectionStart,code.selectionEnd))
 }
 log([src,[...picks]]);check(src,picks.size>=2&&img.alt===src&&!svgText.includes('fieldMark'))
}
for(const [name,src] of [['red','\\textcolor{red}{a+b}'],['cube root','\\sqrt[3]{a+b}']]){
 setCode('a+b');code.select();openSearch();$('query').value=name;$('query').dispatchEvent(new Event('input'));
 $('matches').firstChild.click();check(name+' selection',code.value===src)
}
setCode('');typed('\\fr');await wait(300);check('no false error',$('status').textContent.includes('Tab completes'));
key('Escape');check('show error after escape',$('status').className==='error');
setCode('');typed('\\frca');key('Tab');check('transposition',code.value==='\\frac{}{}');
for(const src of ['x=2 % note','x=50\\%','x=2%','x=2\\\\ % note','a+b % x=1','x % note','x+1 %','x=2 % 50%']){
 setCode(src);key('Enter');typed('a=b');await render();
 check('rows '+src,(svgText.match(/data-mml-node="mtr"/g)||[]).length===2)
}
for(const s of inventory.examples.slice(0,7)){
 setCode('a^2+b');code.select();applyBackground(s);await render();
 check('background '+s,svgText&&code.value.split('a^2+b').length===2&&!code.value.includes('Example'))
}
$('transparent').checked=false;
await test('\\textcolor{white}{x}');check('contrast',$('status').textContent.includes('disappear'));
await test(inventory.examples[1]);check('visible white',!$('status').textContent.includes('disappear'));
await test(inventory.examples[5]);await copyOfficeMath();
native('done',{checks,failures})
