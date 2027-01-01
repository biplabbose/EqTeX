'use strict';
const $=id=>document.getElementById(id),code=$('code');let library=[],history=[''],position=0,timer,ready=false,svgText='',serial=0;
function native(op,data={}){if(window.webkit?.messageHandlers?.native)window.webkit.messageHandlers.native.postMessage(JSON.stringify({op,...data}));else status('Desktop integration unavailable',true)}
function status(text,error=false){$('status').textContent=text;$('status').className=error?'error':''}
const divider=$('divider'),previewPane=$('preview'),defaultSplit=45;
let split=defaultSplit,drag=null,restored=false;
function setSplit(value){
 split=Number.isFinite(value)?Math.max(0,Math.min(100,value)):defaultSplit;
 code.style.flexGrow=split;
 previewPane.style.flexGrow=100-split;
 divider.setAttribute('aria-valuenow',Math.round(split));
}
function paneHeight(){return code.offsetHeight+previewPane.offsetHeight}
function adjustSplit(height){
 const total=paneHeight(),min=parseFloat(getComputedStyle(code).minHeight);
 // Flex distributes only the space above the two minimum pane heights.
 if(total>2*min)setSplit(100*(height-min)/(total-2*min));
}
divider.addEventListener('pointerdown',e=>{
 if(e.button!==0||drag)return;
 divider.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,top:e.clientY,height:code.offsetHeight};
 divider.classList.add('dragging');
});
divider.addEventListener('pointermove',e=>{
 if(drag?.id===e.pointerId)adjustSplit(drag.height+e.clientY-drag.top);
});
function finishDrag(e){
 if(drag?.id!==e.pointerId)return;
 drag=null;divider.classList.remove('dragging');persist();
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])divider.addEventListener(type,finishDrag);
divider.addEventListener('dblclick',()=>{setSplit(defaultSplit);persist()});
divider.addEventListener('keydown',e=>{
 if(e.key==='Enter')setSplit(defaultSplit);
 else if(e.key==='ArrowUp'||e.key==='ArrowDown')adjustSplit(code.offsetHeight+(e.key==='ArrowUp'?-12:12));
 else return;
 e.preventDefault();persist();
});
function persist(){native('state',{data:{code:code.value,split,library,transparent:$('transparent').checked,scale:$('scale').value}})}
function restore(s){restored=true;setSplit(s.split);library=Array.isArray(s.library)?s.library:[];code.value=s.code??String.raw`x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}`;history=[code.value];position=0;$('size').value=28;$('transparent').checked=s.transparent!==false;$('scale').value=s.scale||2;for(const b of document.querySelectorAll('#scaleOptions button'))b.setAttribute('aria-pressed',String(b.dataset.value===String($('scale').value)));if(ready)render()}
function snapshot(){
 clearTimeout(timer);timer=null;
 if(code.value===history[position])return;
 history=history.slice(0,position+1);history.push(code.value);position++;
}
function record(){snapshot();persist();render()}
function setCode(value){dismissCommands();if(timer)snapshot();code.value=value;record();code.focus()}
function undo(){dismissCommands();if(timer)snapshot();if(position){code.value=history[--position];render();persist()}}
function redo(){dismissCommands();if(timer)snapshot();if(position<history.length-1){code.value=history[++position];render();persist()}}
// Empty braces before left scripts and the slanted fraction are invisible bases.
// Pair arguments once, ignoring comments and escaped delimiters. A structural
// empty group is not an input field, even if its script contains more groups.
function fieldSyntax(source){
 const groups=new Map(),stack=[],hidden=new Set(),tails=new Map();
 for(const m of source.matchAll(/\\(?:[a-zA-Z]+|.)|%[^\n]*|[{}]/g)){
  if(m[0]==='{')stack.push(m.index);
  if(m[0]==='}'&&stack.length)groups.set(stack.pop(),m.index)
 }
 for(const m of source.matchAll(/\{\}[\^_]\{/g)){
  const end=groups.get(m.index+3);
  if(end!=null&&(source.startsWith('\\!',end+1)||source[end+1]==='{'))hidden.add(m.index)
 }
 // A missing opposite script on a completed prescript is optional.
 for(const m of source.matchAll(/\\prescript\{/g)){
  const a=m.index+m[0].length-1,b=groups.get(a)+1,c=groups.get(b)+1;
  if(!(groups.get(c)>c+1))continue;
  if(b===a+2&&c>b+2)hidden.add(a);
  if(c===b+2&&b>a+2)hidden.add(b)
 }
 // The two-label template writes [{...}]. The plain [...] variant
 // reserves an empty upper argument solely for the TeX command.
 for(const m of source.matchAll(/\\x(?:left|right|leftright)arrow\[/g)){
  const start=m.index+m[0].length;
  let i=start;
  while(i<source.length&&source[i]!==']'){
   if(groups.has(i))i=groups.get(i)+1;
   else if(source[i]==='\\')i+=2;
   else if(source[i]==='[')break;
   else i++
  }
  if(source.startsWith(']{}',i)&&groups.get(start)!==i-1){
   hidden.add(i+1);tails.set(i,i+3)
  }
 }
 // Only skip a fixed denominator within its own derivative template.
 for(const m of source.matchAll(/\\(?:frac\{(?=d |\\partial )|p?dv\[[^\]]*\]\{)/g)){
  const end=groups.get(m.index+m[0].length-1);
  if(end==null)continue;
  const suffix=m[0]==='\\frac{'?(source[end+2]==='d'?'{dx}':'{\\partial x}'):'{x}';
  if(source.startsWith(suffix,end+1))tails.set(end,end+1+suffix.length)
 }
 return {hidden,tails}
}
function fields(source){
 const {hidden}=fieldSyntax(source);
 const list=[];
 for(const m of source.matchAll(/\\left\((?=\\right\))|\\left\.(?=\\middle\/)|\\(?:[a-zA-Z]+|[^a-zA-Z])|%[^\n]*|\{[ \t]*\}|\[[ \t]*\]|\([ \t]*\)/g)){
  const i=m.index;
  if(m[0]==='\\left('||m[0]==='\\left.'){list.push(i+m[0].length);continue}
  if(m[0][0]==='['&&!/\\(?:sqrt|x[a-zA-Z]+)$/.test(source.slice(0,i)))continue;
  if(!'{[('.includes(m[0][0]))continue;
  if(hidden.has(i)||source.startsWith('{}^{\\prime}{',i)||
     (source.slice(0,i).endsWith('\\!')&&source.startsWith('{}_',i)))continue;
  list.push(i+1);
 }
 return [...new Set([...list,...fenceStops(source)])].sort((a,b)=>a-b);
}
// Fixed tails are not necessarily just delimiters. Keep the arrow bodies
// in sync with the actual templates instead of trying to parse their artwork.
const arrowTails=paletteGroups.find(g=>g.name==='Annotated arrows').items
 .filter(t=>/^\\(?:over|under)set\{$/.test(t.before)&&t.after.startsWith('}{\\')&&!t.after.includes('{}'))
 .map(t=>t.after);
function exitField(source,start){
 const {tails}=fieldSyntax(source);
 let i=start;
 while(i<source.length){
  const tail=source.slice(i);
  const fixed=arrowTails.find(t=>tail.startsWith(t));
  if(fixed){i+=fixed.length;continue}
  if(tails.has(i)){i=tails.get(i);continue}
  const close=tail.match(/^[ \t]*(?:\}(?:'{1,3}|\^\{\\backprime\})?|[)\]]|\\right(?:\\[a-zA-Z]+|\\.|.)(?:\\!(?=\\right))?)/);
  if(!close)break;
  i+=close[0].length
 }
 return i
}
function insert(before,after=''){
 if(timer)snapshot();
 if(code.selectionStart!==code.selectionEnd&&!after&&/^\\(?:displaystyle|Huge|huge|Large|large|normalsize|small|tiny)\s*$/.test(before)){
  before='{'+before.trim()+' ';after='}'
 }
 const a=code.selectionStart,b=code.selectionEnd,selected=after?code.value.slice(a,b):'';
 const text=before+selected+after;
 code.setRangeText(text,a,b,'end');code.focus();
 const first=after?fields(text)[0]:undefined;
 const earlier=first!==undefined&&first<before.length;
 const caret=a+(earlier?first:before.length);
 code.setSelectionRange(caret,caret+(earlier?0:selected.length));
 autoAlign();record()
}
let wrapped=null;
code.addEventListener('input',e=>{
 wrapped=null;
 if(!e.isComposing)autoAlign();
 clearTimeout(timer);serial++;svgText='';persist();timer=setTimeout(()=>{snapshot();render()},180)
});
// Pair typed delimiters only; pasting and input-method composition stay intact.
function flushTyping(){snapshot()}
function eraseEmptyPair(e){
 const i=code.selectionStart;
 if(i!==code.selectionEnd||!i||code.value[i-2]==='\\'||
    !['()','{}','[]'].includes(code.value.slice(i-1,i+1)))return false;
 e.preventDefault();flushTyping();code.setRangeText('',i-1,i+1,'end');record();return true
}
code.addEventListener('beforeinput',e=>{
 if(!e.isComposing&&e.cancelable&&e.inputType==='deleteContentBackward'&&eraseEmptyPair(e))return;
 if(e.isComposing||e.inputType!=='insertText'||!e.data||e.data.length!==1)return;
 const a=code.selectionStart,b=code.selectionEnd,key=e.data;
 const pair=wrapped;wrapped=null;
 if(pair&&key===pair.key&&a===pair.a&&b===pair.b&&code.value===pair.source){
  e.preventDefault();code.setSelectionRange(b+1,b+1);return
 }
 // Explicit TeX escapes (\{, \[, \() must remain under the author's control.
 let slashes=0;for(let i=a-1;i>=0&&code.value[i]==='\\';i--)slashes++;
 if(slashes%2)return;
 const pairs={'(':')','{':'}','[':']'};
 if(pairs[key]){
  e.preventDefault();flushTyping();
  const selected=code.value.slice(a,b),inside=selected;
  code.setRangeText(key+inside+pairs[key],a,b,'end');
  code.setSelectionRange(a+1,a+1+selected.length);
  if(selected)wrapped={a:a+1,b:b+1,key:pairs[key],source:code.value};
  record();return;
 }
 if(a===b&&')}]'.includes(key)){
  let next=a;if(code.value[next]===' ')next++;
  if(code.value[next]===key){e.preventDefault();code.setSelectionRange(next+1,next+1)}
 }
});
code.addEventListener('keydown',e=>{
 if(e.isComposing)return;
 if(e.key==='Backspace'&&eraseEmptyPair(e))return;
 if(e.key==='Enter' && !e.ctrlKey && !e.metaKey && !e.altKey){
  e.preventDefault();flushTyping();
  const left=code.value.slice(0,code.selectionStart);
  const line=left.slice(left.lastIndexOf('\n')+1);
  // Consume escaped characters in pairs so that \% never starts a comment.
  const comment=line.match(/^(?:\\.|[^\\%])*?(?=%)/);
  const split=comment?left.length-line.length+comment[0].trimEnd().length:left.length;
  const hasBreak=/\\\\(?:\[[^\]\n]*\])?[ \t]*$/.test(left.slice(0,split));
  const separator=e.shiftKey||hasBreak?'':'\\\\';
  code.setRangeText(separator+left.slice(split)+'\n',split,code.selectionEnd,'end');
  record();return;
 }
 if(e.key==='Tab'){
  requestAnimationFrame(()=>highlightSelection(true));
  const stops=fields(code.value);
  const target=e.shiftKey?stops.filter(i=>i<code.selectionStart).pop():stops.find(i=>i>code.selectionEnd);
  if(target!==undefined){
   e.preventDefault();code.setSelectionRange(target,target);
  }else if(!e.shiftKey){
   const i=code.selectionEnd;
   const next=exitField(code.value,i);
   if(next>i){e.preventDefault();code.setSelectionRange(next,next)}

  }
  return
 }
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();flushTyping();e.shiftKey?redo():undo()}
});
document.addEventListener('keydown',e=>{if($('dialog').open)return;if(e.ctrlKey&&e.key==='s'){e.preventDefault();native('save',{text:code.value})}if(e.ctrlKey&&e.key==='o'){e.preventDefault();native('open')}});
function expression(value=code.value){return '\\displaystyle{\\displaylines{'+value.trim()+'\n}}'}
// MathJax 3.2.2 otherwise retains user definitions across conversions.
// Each TeX compile (including a copy or palette preview) gets a clean scope.
function isolateDefinitions(){
 const tex=MathJax.startup.document.inputJax.find(j=>j.name==='TeX');
 installSourceTracking(tex);
 const maps=['new-Command','new-Delimiter','new-Environment'].map(name=>tex.parseOptions.handlers.retrieve(name).map);
 tex.preFilters.add(()=>{for(const map of maps)map.clear()});
}
function visibleMath(svg){
 for(const item of svg.querySelectorAll('path,rect,text,line,polygon,polyline,circle,ellipse,use')){
  if(item.localName==='path'&&!item.getAttribute('d')?.trim())continue;
  if(item.localName==='text'&&!item.textContent.trim())continue;
  if(item.closest('[opacity="0"]'))continue;
  if(item.closest('[fill]')?.getAttribute('fill')==='transparent'&&
     item.closest('[stroke]')?.getAttribute('stroke')==='transparent')continue;
  return true
 }
 return false
}
function contrastWarning(src){
 if($('transparent').checked)return '';
 const white=/\\(?:textcolor|color)\s*\{(?:white|#fff(?:fff)?|snow|ivory|lightyellow|yellow)\}/i;
 if(!white.test(src)||/\\(?:bbox\[|colorbox\{)/.test(src))return '';
 return 'Light text may disappear on white. Use transparency or a darker color.'
}
// Check source boundaries before adding the display wrapper. Ignore escaped
// punctuation and comments. A nested alignment owns its own row separators.
function structuralError(source,cell=false){
 let depth=0;const env=[];
 for(const m of source.matchAll(/\\(?:begin|end)\s*\{[^{}]*\}|\\(?:[A-Za-z]+|.)|%[^\n]*|[{}&]/g)){
  const t=m[0];
  if(t[0]==='%'){
   if(cell&&!source.includes('\n',m.index))return 'Use \\% for a percent sign.';
   continue
  }
  if(t==='{')depth++;
  if(t==='}'&&--depth<0)return 'Extra closing brace. Check the braces in the source.';
  if(t.startsWith('\\begin')&&t.endsWith('}'))env.push(t.slice(t.indexOf('{')));
  if(t.startsWith('\\end')&&t.endsWith('}')&&env.pop()!==t.slice(t.indexOf('{')))return 'Check the matching begin and end commands.';
  if(!env.length&&!depth){
   if(t==='&')return cell?'Use \\& for a literal ampersand. Enter each column separately.':'Use Align by relation instead of a bare &. Type \\& for a literal ampersand.';
   if(cell&&['\\\\','\\cr','\\crcr','\\tabularnewline'].includes(t))return 'Enter each row in separate cells.'
  }
 }
 if(depth)return 'Missing closing brace. Check the braces in the source.';
 if(env.length)return 'Missing end command for '+env.at(-1)+'.';
 return ''
}
function cellError(value){return structuralError(value,true)}
function checkColour(svg){
 for(const el of svg.querySelectorAll('[fill],[stroke]')){
  for(const key of ['fill','stroke']){
   const paint=el.getAttribute(key);
   if(paint&&paint!=='none'&&!CSS.supports('color',paint))
    return 'Unknown colour '+paint.slice(0,32)+'. Choose a colour from Colors.'
  }
 }
 return ''
}
// Keep combining marks with the preceding Bengali letters for native shaping.
function shapeText(svg){
 for(const group of svg.querySelectorAll('[data-mml-node="mtext"]')){
  let run=null;
  for(const el of [...group.children]){
   if(el.localName!=='text'||!/^[\u0980-\u09ff\u200c\u200d]+$/.test(el.textContent)){run=null;continue}
   if(!run){run=el;continue}
   run.textContent+=el.textContent;el.remove()
  }
 }
}
function outputWarning(){
 return [activeSelection()?.plan.holes.length?'Incomplete equation. Empty fields are omitted.':'',contrastWarning(code.value)].filter(Boolean).join(' ')
}
function previewHint(src){
 if(contrastWarning(src))return contrastWarning(src);
 if(/(^|[^\\])%/.test(src))return 'A % starts a comment. Type \\% for a percent sign.';
 if(/^\$/.test(src))return 'You can omit the surrounding $ signs in EqTeX.';
 if(/\\(?:d?frac|tfrac|sqrt)(?:\[[^\]]*\])?\{\s*\}|\\(?:d?frac|tfrac)\{[^{}]*\}\{\s*\}/.test(src))
  return 'An empty field remains. Click inside it or use Tab.';
 if(/[+=*/-]$/.test(src))return 'Check the end of the equation.';
 return 'Ready · rendered locally'
}
function picture(svg,r){
 let out=svg.cloneNode(true);out.setAttribute('xmlns','http://www.w3.org/2000/svg');out.setAttribute('width',Math.ceil(r.width)+16);out.setAttribute('height',Math.ceil(r.height)+16);let vb=out.getAttribute('viewBox').split(/\s+/).map(Number),pad=8*vb[2]/Math.max(1,r.width);out.setAttribute('viewBox',[vb[0]-pad,vb[1]-pad,vb[2]+2*pad,vb[3]+2*pad].join(' '));out.setAttribute('color','black');if(!$('transparent').checked)out.setAttribute('data-background','white');out.style.color='black';if(!$('transparent').checked){const bg=document.createElementNS('http://www.w3.org/2000/svg','rect');bg.setAttribute('x',vb[0]-pad);bg.setAttribute('y',vb[1]-pad);bg.setAttribute('width',vb[2]+2*pad);bg.setAttribute('height',vb[3]+2*pad);bg.setAttribute('fill','white');out.prepend(bg)}return new XMLSerializer().serializeToString(out)
}
let drawingSource=null,drawingMarkers=null;
async function render(){if(!ready)return;showAlignment();const ticket=++serial;svgText='';
 if(!code.value.trim()){
  $('preview').replaceChildren();status('Enter an equation');persist();return;
 }
 try{ const problem=structuralError(code.value);
 if(problem)throw Error(problem);
 let size=Math.max(8,Math.min(120,Number($('size').value)||28));$('size').value=size;const node=await MathJax.tex2svgPromise(expression(),{display:true});if(ticket!==serial)return;
 const error=node.querySelector('[data-mml-node="merror"]');
 if(error)throw Error(error.getAttribute('data-mjx-error')||error.textContent||'Invalid LaTeX');const svg=node.querySelector('svg');
 const src=code.value,plan=structurePlan(src);
 const colour=checkColour(svg);
 if(colour)throw Error(colour);
 shapeText(svg);
 const cleanVisible=visibleMath(svg);
 previewPane.style.fontSize=size+'px';previewPane.replaceChildren(node);
 let r=svg.getBoundingClientRect();
 if(cleanVisible)svgText=picture(svg,r);
 let display=svg,decorated=decorate(plan);
 if(decorated){
  try{
   drawingSource=decorated.text;drawingMarkers=decorated.ids;
   const extra=MathJax.tex2svg(expression(drawingSource),{display:true});
   if(extra.querySelector('[data-mml-node="merror"]'))decorated=null;
   else{
    display=extra.querySelector('svg');shapeText(display);previewPane.replaceChildren(extra);r=display.getBoundingClientRect()
   }
  }catch{decorated=null}finally{drawingSource=null;drawingMarkers=null}
 }
 if(!decorated&&!cleanVisible){
  previewPane.replaceChildren();status('No visible equation');persist();return
 }
 const img=new Image();img.alt=src;
 img.dataset.size=String(size);img.dataset.transparent=String($('transparent').checked);
 bindPreview(img,display,r,plan,decorated);
 const shown=decorated?picture(display,r):svgText;
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(shown);
 previewPane.replaceChildren(img);
 status(decorated?'Click an empty square to fill it.':previewHint(src.trim()));persist()
 }catch(e){if(ticket===serial){
  if(completion?.source===code.value){
   completion.error=e.message;previewPane.replaceChildren();status('Tab completes the command · ↑ ↓ choose · Esc dismisses')
  }else{previewPane.textContent='Check your LaTeX source';status(e.message,true)}
 }}}
function copySource(){
 if(!code.value.trim())return status('Enter an equation first',true);
 native('copy',{text:code.value})
}
// Reuse the clean graphic from the active preview, avoiding a fresh layout
// (and a possible one-pixel size change) for each copy or download.
function currentGraphic(){
 const img=activeSelection()?.img;
 return !!svgText && img?.dataset.size===$('size').value &&
  img.dataset.transparent===String($('transparent').checked)
}
async function exportEquation(op,kind){
 if(!currentGraphic())await render();
 if(!currentGraphic())return;
 if(op==='image')status('Copying image…');
 native(op,{kind,warning:outputWarning(),svg:svgText,scale:Number($('scale').value)})
}
function copyMathML(){return copyOfficeMath(true)}
async function copyOfficeMath(mathOnly=false){
 try{
  if(!currentGraphic())await render();
  if(!currentGraphic())return;
  const source=code.value.trim();
  // Wrap only outer equation rows. Matrices and aligned blocks have their own rows.
  let nested=0,rows=false;
  for(const m of source.matchAll(/\\(?:begin|end)\{[^{}]+\}|\\[a-zA-Z]+|\\[\s\S]|%[^\n]*|[^\s]/g)){
   const t=m[0];
   if(t.startsWith('\\begin{')||t==='{')nested++;
   else if(t.startsWith('\\end{')||t==='}')nested--;
   else if(!nested&&t==='\\\\')rows=true;
  }
  const math=await MathJax.tex2mmlPromise(rows?expression():source+'\n',{display:true});
  if(source!==code.value.trim())return;
  const xml=new DOMParser().parseFromString(math,'application/xml');
  if(xml.querySelector('parsererror,merror'))return status('Check the equation before copying. The clipboard is unchanged.',true);
  status('Copying equation…');
  if(mathOnly)native('copy',{text:math,format:'mathml',warning:outputWarning()});
  else {
   const limited=xml.querySelector('mpadded[width],mstyle[displaystyle="false"],mspace')||/\\(?:textstyle|tfrac|enspace)\b/.test(source);
   native('office',{math,warning:outputWarning()||(limited?'Office may change spacing. Use SVG for exact layout.':'')});
  }
 }catch(e){status(e.message,true)}
}
function button(text,fn,parent,cls=''){let b=document.createElement('button');b.textContent=text;b.className=cls;b.onclick=fn;parent.append(b);return b}
// WebKit sends backdrop clicks to the dialog itself, including its padding.
const paletteDialog=$('dialog');
paletteDialog.addEventListener('click',event=>{
 if(event.target!==paletteDialog)return;
 const bounds=paletteDialog.getBoundingClientRect();
 if(event.clientX<bounds.left||event.clientX>=bounds.right||
    event.clientY<bounds.top||event.clientY>=bounds.bottom)paletteDialog.close();
});
function showMenu(open){
 $('appOptions').hidden=!open;
 $('more').setAttribute('aria-expanded',String(open));
 if(open)closePalette();
}
$('more').onclick=()=>showMenu($('appOptions').hidden);
$('appMenu').addEventListener('keydown',e=>{
 if(e.key==='Escape'){showMenu(false);$('more').focus();e.stopPropagation()}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault();showMenu(true);
  const down=e.key==='ArrowDown';
  const first=e.target===$('more')?down:e.target===$('help');
  $(first?'about':'help').focus();
 }
});
for(const event of ['click','focusin'])document.addEventListener(event,e=>{
 if(!$('appMenu').contains(e.target))showMenu(false)
});
for(const name of ['about','help'])$(name).onclick=()=>{
 showMenu(false);$('more').focus();
 modal(name==='about'?'About EqTeX':'Help').append($(name+'Page').content.cloneNode(true));
 for(const el of $('dialogBody').querySelectorAll('.helpMath')){
  if(ready)el.replaceChildren(mathIcon(el.textContent))
 }
 $('dialog').scrollTop=0;
};
function modal(title){$('dialogBody').onkeydown=null;showMenu(false);closePalette();$('dialogTitle').textContent=title;$('dialogBody').replaceChildren();$('dialog').showModal();return $('dialogBody')}
let activePaletteButton=null;
function closePalette(restoreFocus=false){hideDetail();$('paletteTray').hidden=true;if(activePaletteButton){activePaletteButton.setAttribute('aria-expanded','false');if(restoreFocus)activePaletteButton.focus()}activePaletteButton=null}
function previewFor(item){
 let latex=item.preview||(item.before+(item.after?'a':'')+item.after);
 if(!item.preview)latex=latex.replace(/\{\}/g,'{b}');
 if(latex.startsWith('^')||latex.startsWith('_'))latex='a'+latex;
 return latex;
}
function mathIcon(latex){const node=MathJax.tex2svg(latex,{display:false});node.setAttribute('aria-hidden','true');return node}
// Only top-level relations participate. Keep matrix cells, groups and comments intact.
const relationTokens=new Set([
 ...paletteGroups.find(g=>g.name==='Relations').items.map(i=>i.before.trim()),
 ...'≤≥≠≈≡∼≃≅≪≫∝∈∉⊂⊃⊆⊇→⇒⇔'.split(''),
 ...'leq geq ne in notin subset supset subseteq supseteq to rightarrow leftarrow implies iff not'.split(' ').map(t=>'\\'+t)
]);
function rowLayout(source){
 const m=source.trim().match(/^\\begin\{(aligned|array)\}(\{[lr]\})?\s*([\s\S]*?)\s*\\end\{\1\}$/);
 if(m && ((m[1]==='aligned')===!m[2])){
  return {mode:m[2]?(m[2]==='{l}'?'left':'right'):'relation',body:m[3]};
 }
 return {mode:'center',body:source};
}
function showAlignment(){
 const {mode}=rowLayout(code.value);
 for(const b of document.querySelectorAll('[data-align]'))b.setAttribute('aria-pressed',String(b.dataset.align===mode));
}
// Reuse the top-level token scanner for edits inside an aligned environment.
function autoAlign(){
 if(code.value.trimStart().startsWith('\\begin{aligned}'))alignRows('relation',true)
}
function alignRows(mode,automatic=false){
 const join=mode==='join';
 if(!automatic)flushTyping();
 const source=code.value, layout=rowLayout(source), body=layout.body;
 if(automatic&&layout.mode!=='relation')return;
 const additions=[];
 const side=mode==='left'||mode==='right';
 if(!source.trim())return;
 let depth=0,env=0,row=0,result='',point=-1,marks=[],found=false;
 function finish(end){
  let part=body.slice(row,end);
  if(mode!=='relation'){
   for(const i of marks.reverse())part=part.slice(0,i-row)+part.slice(i-row+1);
  }else if(marks.length){found=true}
  else if(point!==-1){
   additions.push(point);
   part=body.slice(row,point)+'&'+body.slice(point,end);
   found=true;
  }
  if(layout.mode==='left'||layout.mode==='right')part=part.replace(/^(\s*)\\displaystyle[ \t]*/, '$1');
  if(side&&part.trim())part=part.replace(/^(\s*)/,'$1\\displaystyle ');
  result+=part;marks=[];point=-1;
 }
 for(const m of body.matchAll(/\\(?:begin|end)\{[^{}]+\}|\\[a-zA-Z]+|\\[\s\S]|%[^\n]*|[^\s]/g)){
  const t=m[0];
  if(t.startsWith('\\begin{')){env++;continue}
  if(t.startsWith('\\end{')){env--;if(env<0)return automatic?undefined:status('Check the equation environment before aligning.',true);continue}
  if(env)continue;
  if(t==='{')depth++;
  if(t==='}')depth--;
  if(depth)continue;
  if(t==='\\\\'){finish(m.index);result+=join?' ':t;row=m.index+2;if(join){const gap=body.slice(row).match(/^\[[^\]\n]*\]/);if(gap&&/^\[[ \t]*[+-]?(?:\d+(?:\.\d*)?|\.\d+)[ \t]*(?:pt|em|ex|mu|mm|cm|in|px|pc|bp|dd|cc|sp)[ \t]*\]$/.test(gap[0]))row+=gap[0].length}}
  else if(t==='&')marks.push(m.index);
  else if(point<0&&relationTokens.has(t))point=m.index;
 }
 if(env||depth)return automatic?undefined:status('Complete the equation before aligning.',true);
 finish(body.length);
 if(automatic){
  if(!additions.length)return;
  const start=source.indexOf(body,source.indexOf('\\begin{aligned}')+'\\begin{aligned}'.length);
  if(start<0)return;
  const a=code.selectionStart,b=code.selectionEnd;
  let next=source,da=0,db=0;
  for(const offset of additions.reverse()){
   const pos=start+offset;
   // Never split an unfinished control word, such as \in on its way to \int.
   if(/^\\[a-zA-Z]+$/.test(source.slice(pos,b))&&a===b)continue;
   next=next.slice(0,pos)+'&'+next.slice(pos);
   if(pos<=a)da++;
   if(pos<=b)db++;
  }
  if(next!==source){code.value=next;code.setSelectionRange(a+da,b+db)}
  return
 }
 if(mode==='relation'&&!found)return status('Add a relation such as =, ≤ or ≠ to align equations.');
 const start=side?'\\begin{array}{'+mode[0]+'}\n':'\\begin{aligned}\n';
 const end=side?'\n\\end{array}':'\n\\end{aligned}';
 const next=join?result.replace(/(\\[\s\S]|%[^\n]*\n)|[ \t]*\n[ \t]*/g,(text,keep)=>keep||' '):mode==='center'?result:start+result.trim()+end;
 if(next!==source)setCode(next);
 code.focus();const cursor=join||mode==='center'?next.length:next.length-end.length;
 code.setSelectionRange(cursor,cursor);
}
for(const b of document.querySelectorAll('[data-align]'))b.onclick=()=>alignRows(b.dataset.align);
function alignAtCursor(){
 const start=code.selectionStart, end=code.selectionEnd, source=code.value;
 const layout=rowLayout(source);
 if((layout.mode==='left'||layout.mode==='right') && start>=source.indexOf(layout.body) && start<=source.indexOf(layout.body)+layout.body.length){
  const offset=start-source.indexOf(layout.body);
  const clean=t=>t.replace(/\\displaystyle[ \t]*/g,'');
  const before=clean(layout.body.slice(0,offset));
  setCode('\\begin{aligned}\n'+before+'&'+clean(layout.body.slice(offset))+'\n\\end{aligned}');
  code.focus();const pos='\\begin{aligned}\n'.length+before.length+1;code.setSelectionRange(pos,pos);return;
 }
 const stack=[];
 for(const m of source.slice(0,start).matchAll(/\\(begin|end)\{([^}]+)\}/g)){
  if(m[1]==='begin')stack.push(m[2]);else stack.pop();
 }
 if(stack.length){insert('&');return}
 const prefix='\\begin{aligned}\n',suffix='\n\\end{aligned}';
 flushTyping();
 code.value=prefix+source.slice(0,start)+'&'+source.slice(start)+suffix;
 code.focus();
 code.setSelectionRange(prefix.length+start+1,prefix.length+end+1);
 record();
}
const icons={
 'Functions':'\\sin','Functions 2':'\\lim','Size':'\\mathrm{A}',
 'Scripts & annotations':'a^b','Fractions':'\\frac{a}{b}','Roots':'\\sqrt{a}',
 'Derivatives & limits':'\\partial','Large operators':'\\sum','Sets':'\\in',
 'Logic':'\\forall','Integrals':'\\int','Operators':'\\pm','Relations':'\\leq',
 'Symbols':'\\infty','Spacing & dots':'\\cdots','Greek letters':'\\alpha',
 'Arrows':'\\rightarrow','Annotated arrows':'\\xrightarrow{a}',
 'Accents':'\\hat{a}','Brackets':'[a]','Fonts':'\\mathbb{A}'
};
// Columns, cell width and height. Preserve the five limit layouts on each row.
const layouts={
 'Scripts & annotations':[4,60,42],Fractions:[5,59,44],Roots:[4,62,44],
 'Derivatives & limits':[4,72,46],'Large operators':[5,61,36],Sets:[4,55,36],
 Logic:[3,48,34],Integrals:[5,69,38],Operators:[5,48,36],Relations:[6,40,34],
 Symbols:[7,40,34],'Spacing & dots':[3,62,39],'Greek letters':[8,40,34],
 Arrows:[8,45,35],'Annotated arrows':[5,64,43],Accents:[8,44,39],
 Brackets:[8,48,39],Fonts:[5,52,36]
};
// One tooltip for the main window and the active modal dialog.
const detail=document.createElement('aside');
detail.id='detail';
detail.setAttribute('role','tooltip');
detail.hidden=true;
document.body.append(detail);
let detailTimer,tipOwner;
function hideDetail(){
 clearTimeout(detailTimer);
 detail.hidden=true;
 tipOwner=null;
}
function showDetail(target){
 if(!target.matches('button[aria-label],[data-tip]')||drag)return;
 hideDetail();
 tipOwner=target;
 detailTimer=setTimeout(()=>{
  if(!target.isConnected||!target.getClientRects().length)return hideDetail();
  const dialog=target.closest('dialog');
  if(paletteDialog.open&&!dialog)return hideDetail();
  (dialog||document.body).append(detail);
  const caption=document.createElement('div');
  caption.textContent=target.dataset.tip||target.getAttribute('aria-label');
  detail.replaceChildren(caption);
  const symbol=target.matches('.palette-choice')&&target.firstElementChild;
  if(symbol)detail.prepend(symbol.cloneNode(true));
  detail.style.left=detail.style.top='0px';
  detail.hidden=false;
  const cell=target.getBoundingClientRect(),w=detail.offsetWidth,h=detail.offsetHeight;
  const width=document.documentElement.clientWidth;
  let x=cell.left+(cell.width-w)/2,y=cell.top-h-8;
  if(y<5)y=cell.bottom+8;
  if(target.closest('header .actionstrip')){
   const edge=document.querySelector('#appMenu').previousElementSibling.getBoundingClientRect().right;
   if(edge+w+16<width){x=edge+12;y=cell.top+(cell.height-h)/2}
  }
  if(symbol){
   const tray=$('paletteTray').getBoundingClientRect();
   if(tray.right+w+12<=width||tray.left>=w+12){
    x=tray.right+w+12<=width?tray.right+8:tray.left-w-8;
    y=cell.top+(cell.height-h)/2;
   }
  }
  detail.style.left=Math.max(4,Math.min(x,width-w-4))+'px';
  detail.style.top=Math.max(4,Math.min(y,innerHeight-h-4))+'px';
 },260);
}
document.addEventListener('mouseenter',e=>showDetail(e.target),true);
document.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))showDetail(e.target)});
for(const event of ['mouseleave','focusout']){
 document.addEventListener(event,e=>{if(e.target===tipOwner)hideDetail()},true);
}
for(const event of ['scroll','resize','pointerdown','keydown','click','blur']){
 window.addEventListener(event,hideDetail,event!=='blur');
}
paletteDialog.addEventListener('close',()=>{if(paletteDialog.contains(tipOwner))hideDetail()});
function placePalette(){
 const tray=$('paletteTray'),trigger=activePaletteButton,grid=$('paletteGrid');
 if(!trigger||tray.hidden)return;
 const editor=tray.offsetParent,rect=trigger.getBoundingClientRect();
 tray.style.left=Math.max(8,Math.min(trigger.offsetLeft,editor.clientWidth-tray.offsetWidth-8))+'px';
 const chrome=tray.offsetHeight-grid.offsetHeight;
 const below=innerHeight-rect.bottom-12,above=rect.top-12;
 const flip=below<grid.scrollHeight+chrome&&above>below;
 grid.style.maxHeight=Math.max(48,(flip?above:below)-chrome)+'px';
 tray.style.top=(flip?trigger.offsetTop-tray.offsetHeight-8:trigger.offsetTop+trigger.offsetHeight)+'px';
}
window.addEventListener('resize',placePalette);
function applyItem(item){
 if(item.action==='align')alignAtCursor();else insert(item.before,item.after)
}
function makePaletteButton(name,items,parent,textLabels=false){
 for(const item of items)addEntry(name,item.label,item.before+item.after,
  ()=>applyItem(item),textLabels?'':previewFor(item));
 const trigger=button('',()=>{
  if(activePaletteButton===trigger){closePalette();return}
  closePalette();activePaletteButton=trigger;trigger.setAttribute('aria-expanded','true');
  $('paletteTitle').textContent=name;$('paletteTray').dataset.palette=name;$('paletteGrid').replaceChildren();
  $('paletteGrid').className='palette-grid'+(name==='Integrals'?' integral-grid':'')+(textLabels?' text-grid':'');
  const [cols,w,h]=layouts[name]||[4,88,31];
  const tray=$('paletteTray');
  tray.style.width=(14+cols*(w+2))+'px';
  $('paletteGrid').style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))';
  tray.style.setProperty('--cell',h+'px');
  for(const item of items){
   const choice=button('',()=>{closePalette();applyItem(item)},$('paletteGrid'),'palette-choice');
   choice.setAttribute('aria-label',item.label);
   if(item.label.startsWith('Small integral'))choice.classList.add('smallIntegral');
   if(textLabels)choice.textContent=item.label;
   else choice.append(mathIcon(previewFor(item)));
   choice.dataset.before=item.before;choice.dataset.after=item.after;
  }
  tray.hidden=false;
  placePalette();
  $('paletteGrid').firstElementChild?.focus({preventScroll:true});
 },parent,'palette-trigger');
 trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls','paletteTray');trigger.setAttribute('aria-label',name);
 
 const icon=document.createElement('span');icon.className='palette-icon';
 icon.append(mathIcon(icons[name]||previewFor(items[0])));
 trigger.append(icon);
 return trigger;
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&activePaletteButton){e.preventDefault();closePalette(true)}});
document.addEventListener('click',e=>{if(activePaletteButton&&!e.target.closest('.palette-trigger')&&!$('paletteTray').contains(e.target))closePalette()});
function selectOption(id,value,container){$(id).value=value;for(const b of container.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.value===value));if(id==='scale')persist()}
function navigateGrid(container,selector){
 container.onkeydown=e=>{
  const current=e.target.closest(selector);
  if(!current||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
  const choices=[...container.querySelectorAll(selector)],i=choices.indexOf(current);
  const first=choices.findIndex(c=>c.offsetTop>choices[0].offsetTop);
  const cols=first<0?choices.length:first;
  const next={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-cols,ArrowDown:i+cols,Home:0,End:choices.length-1}[e.key];
  e.preventDefault();
  choices[Math.min(choices.length-1,Math.max(0,next))].focus()
 }
}
navigateGrid($('paletteGrid'),'button');
function optionButtons(id,values,parent){const row=document.createElement('span');row.className='option-buttons';row.setAttribute('role','group');row.setAttribute('aria-label',id==='scale'?'Image scale':'Matrix brackets');parent.append(row);for(const [v,label] of values){const b=button(label,()=>selectOption(id,v,row),row);b.dataset.value=v;if(id==='scale')b.setAttribute('aria-label','Image scale '+label);b.setAttribute('aria-pressed',String($(id).value===v))}return row}
function applyBackground(t){
 if(code.selectionStart===code.selectionEnd)return insert(t);
 // Text boxes require math delimiters around a selected expression.
 if(t.includes('Example of text'))return insert(t.split('Example of text')[0]+'$','$}');
 const sample=t.includes('x^{2}+1')?'x^{2}+1':'\\log(x) + \\sqrt{1+x^2}';
 const [before,after]=t.split(sample);
 insert(before,after)
}
function samples(body,items){let grid=document.createElement('div');grid.className='samples';body.append(grid);for(let t of items){let btn=button('',()=>{applyBackground(t);$('dialog').close()},grid);try{btn.append(MathJax.tex2svg(t,{display:false}))}catch{}btn.setAttribute('aria-label',t)}}
function matrix(){let body=modal('Matrices');body.innerHTML='<div class="row"><label>Rows <input id="rows" type="number" min="1" max="12" value="2"></label><label>Columns <input id="cols" type="number" min="1" max="12" value="2"></label><input id="delim" type="hidden" value="pmatrix"><span id="matrixOptions"></span><button id="resize">Resize</button></div><div class="matrix-grid" id="cells"></div>';
 optionButtons('delim',[['pmatrix','( )'],['bmatrix','[ ]'],['Bmatrix','{ }'],['vmatrix','| |'],['Vmatrix','‖ ‖'],['matrix','None'],['cases','Cases']],$('matrixOptions'));
 const values=new Map([['0,0',code.value.slice(code.selectionStart,code.selectionEnd)]]);
 let width=0,height=0;
 function resize(){
  const dimension=id=>Math.max(1,Math.min(12,Math.trunc(Number($(id).value)||1)));
  const rows=dimension('rows'),cols=dimension('cols');
  $('rows').value=rows;$('cols').value=cols;
  if(rows===height&&cols===width)return false;
  const grid=$('cells');
  [...grid.children].forEach((cell,i)=>values.set(Math.floor(i/width)+','+i%width,cell.value));
  height=rows;width=cols;
  grid.replaceChildren();grid.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))';
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
   const input=document.createElement('input');
   input.value=values.get(y+','+x)||'';input.placeholder='0';
   input.setAttribute('aria-label','Cell '+(y+1)+', '+(x+1));grid.append(input);
  }
  return true;
 }
 const hint=document.createElement('div');hint.setAttribute('role','alert');hint.className='error';body.append(hint);
 $('resize').onclick=resize;resize();
 button('Apply',()=>{
  if(resize())return;
  const cells=[...$('cells').children];
  for(const [i,cell] of cells.entries()){
   const problem=cellError(cell.value);
   if(problem){
    hint.textContent='Cell '+(1+Math.floor(i/width))+', '+(1+i%width)+'. '+problem;
    cell.focus();cell.select();return
   }
  }
  const c=width,v=cells.map(x=>x.value||'0'),rows=[];
  for(let i=0;i<v.length;i+=c)rows.push(v.slice(i,i+c).join(' & '));insert('\\begin{'+$('delim').value+'}\n'+rows.join(' \\\\\n')+'\n\\end{'+$('delim').value+'}');$('dialog').close()},body,'primary')}
function backgrounds(){
 samples(modal('Backgrounds'),inventory.examples.slice(0,7));navigateGrid($('dialogBody').firstElementChild,'button')
}
 const basic=['white','black','violet','indigo','blue','green','yellow','orange','red'];
 const others=['Apricot','Aquamarine','brown','cyan','darkgray','Emerald','ForestGreen','Goldenrod',
  'gray','Lavender','lightgray','lime','magenta','Maroon','NavyBlue','olive','pink','Plum',
  'purple','RoyalBlue','Salmon','SkyBlue','teal','Turquoise'];
function colors(){
 const body=modal('Colors');
 const colorsByName=new Map(inventory.colors);
 colorsByName.set('indigo','#4B0082');
 function swatches(names,cls){
  const grid=document.createElement('div');
  grid.className='colors '+cls;
  body.append(grid);
  for(const name of names){
   const btn=button(name[0].toUpperCase()+name.slice(1),()=>{insert('\\textcolor{'+name+'}{','}');$('dialog').close()},grid);
   btn.style.borderLeft='12px solid '+colorsByName.get(name);
  }
 }
 swatches(basic,'basic-colors');
 swatches(others.sort((a,b)=>a.localeCompare(b,'en',{sensitivity:'base'})),'other-colors');
 navigateGrid(body,'.colors button');
 const custom=document.createElement('input');
 custom.type='color';custom.setAttribute('aria-label','Custom color');body.append(custom);
 button('advance colors',()=>{insert('\\textcolor{'+custom.value+'}{','}');$('dialog').close()},body);
}
function toolButton(label,action){
 const paths={
  Matrices:'<path d="M8 4H4v24h4M24 4h4v24h-4"/><path stroke-width="4" d="M12 11h1m6 0h1m-8 10h1m6 0h1"/>',
  Colors:'<path d="M17 28a12 12 0 1 1 11-12c0 7-11 1-9 7q2 5-2 5Z"/><circle cx="10" cy="12" r="2" fill="#2691c4"/><circle cx="17" cy="9" r="2" fill="#d37138"/><circle cx="23" cy="14" r="2" fill="#279675"/>',
  Backgrounds:'<rect x="4" y="4" width="24" height="24" rx="3"/><path d="M5 26 26 5v21Z" fill="#aaa" stroke="none"/><path d="M5 27 27 5"/>'
 };
 const b=button('',action,$('toolbar'),'palette-trigger tool-button');
 b.setAttribute('aria-label',label);
 b.innerHTML='<svg aria-hidden="true" viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">'+paths[label]+'</svg>';
}
async function init(){await MathJax.startup.promise;isolateDefinitions();ready=true;for(const menu of inventory.menus.filter(menu=>menu[0][1]!=='Color'))makePaletteButton(menu[0][1],menu.slice(1).map(([value,label])=>({before:value+' ',after:'',label:label.trim()})),$('toolbar'),true);toolButton('Matrices',matrix);
 for(const group of paletteGroups)makePaletteButton(group.name,group.items,$('toolbar'));
 toolButton('Colors',colors);
 toolButton('Backgrounds',backgrounds);indexTools();
 optionButtons('scale',[['1','1×'],['2','2×'],['3','3×'],['4','4×']],$('scaleOptions'));if(!restored)restore({});await render();window.appReady=true}

