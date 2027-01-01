'use strict';
// Index the same buttons that the toolbar uses. No network lookup or history.
const entries=[];
const aliases={
 le:'≤ less than or equal to',ge:'≥ greater than or equal to',neq:'≠ not equal to',ne:'≠ not equal to',
 infty:'∞ infinity',pm:'± plus minus',times:'× multiply multiplication cross',div:'÷ divide division',
 cdot:'· multiply dot',approx:'≈ approximately equal to',in:'∈ element of belongs to',
 cap:'∩ intersection',cup:'∪ union',partial:'∂ partial derivative',sum:'∑ sum summation',
 prod:'∏ product',int:'∫ integral',iint:'∬ double integral',iiint:'∭ triple integral',
 rightarrow:'→ right arrow',leftarrow:'← left arrow',rightarrowtail:'right arrow tail',
 binom:'binomial coefficient choose',sqrt:'square root radical',frac:'fraction numerator denominator',
 nabla:'∇ gradient del',mathbb:'blackboard bold',mathbf:'bold',mathit:'italic',
 vec:'vector',hat:'hat accent',overline:'bar overline',forall:'∀ for all',exists:'∃ there exists'
};
function addEntry(name,label,latex,apply,preview=''){
 const command=latex.match(/^\\([a-zA-Z]+)/)?.[1]||'';
 const plain=label===latex.trim()&&aliases[command]?aliases[command].replace(/^[^a-z]+\s+/i,''):'';
 if(plain)label=plain[0].toUpperCase()+plain.slice(1)+'  '+label;
 const words=[label,latex,aliases[command]||'',name].join(' ').toLowerCase();
 entries.push({name,label,latex,apply,preview,words,command})
}
function indexTools(){
 for(const color of [...basic,...others]){
  const before='\\textcolor{'+color+'}{';
  addEntry('Colors',color[0].toUpperCase()+color.slice(1),before+'}',()=>insert(before,'}'),before+'A}')
 }
 for(const trigger of document.querySelectorAll('.tool-button')){
  const name=trigger.getAttribute('aria-label');
  addEntry('Tools',name,name==='Matrices'?'matrix determinant cases':name.toLowerCase(),()=>trigger.click())
 }
 inventory.examples.slice(0,7).forEach(t=>addEntry('Backgrounds',t,t,()=>applyBackground(t),t));
 addEntry('Roots','Cube root','\\sqrt[3]{}',()=>insert('\\sqrt[3]{','}'),'\\sqrt[3]{a}');
 addEntry('Relations','Less than','<',()=>insert('<'),'<');
 addEntry('Relations','Greater than','>',()=>insert('>'),'>');
 addEntry('Relations','Equals','=',()=>insert('='),'=');
}
function findEntries(query){
 const q=query.trim().toLowerCase(),terms=q.split(/\s+/);
 const rank=entry=>entry.latex.trim().toLowerCase()===q||entry.label.toLowerCase()===q?0:
  entry.command.toLowerCase()===q||entry.label.toLowerCase().startsWith(q)?1:
  entry.latex.toLowerCase().startsWith(q)?2:3;
 return entries.filter(entry=>terms.every(t=>entry.words.includes(t))).sort((a,b)=>rank(a)-rank(b))
}
function openSearch(){
 dismissCommands();
 const body=modal('Search palettes');
 body.innerHTML='<input type="search" id="query" aria-label="Search palettes" placeholder="Try cube root, alpha or a LaTeX command"><div id="found" role="status"></div><div id="matches"></div>';
 const input=$('query'),list=$('matches');
 let results=[],limit=0;
 function append(){
  const end=Math.min(limit+24,results.length);
  for(const entry of results.slice(limit,end)){
   const b=button('',()=>{paletteDialog.close();entry.apply()},list);
   const icon=document.createElement('span'),label=document.createElement('span'),group=document.createElement('small');
   if(entry.preview)try{icon.append(mathIcon(entry.preview))}catch{}
   if(!icon.childElementCount)icon.textContent=entry.command||'…';
   label.textContent=entry.label;group.textContent=entry.name;b.append(icon,label,group)
  }
  limit=end;
  if(limit<results.length)button('More results',e=>{const i=limit;e.target.remove();append();list.children[i]?.focus()},list)
 }
 function refresh(){
  results=findEntries(input.value);limit=0;list.replaceChildren();list.scrollTop=0;
  $('found').textContent=results.length?results.length+' matches':'No matches. Try a shorter name.';
  append()
 }
 input.oninput=refresh;
 body.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Enter'&&e.target===input){e.preventDefault();list.firstElementChild?.click()}
  if(['ArrowDown','ArrowUp'].includes(e.key)){
   e.preventDefault();
   const i=[...list.children].indexOf(e.target)+(e.key==='ArrowDown'?1:-1);
   (i<0?input:list.children[i])?.focus()
  }
 };
 refresh();input.focus();
 
}
$('search').onclick=openSearch;
document.addEventListener('keydown',e=>{
 if(!paletteDialog.open&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
  e.preventDefault();openSearch()
 }
});
const suggestions=$('suggestions');
let completion=null;
function dismissCommands(){
 if(completion?.error&&completion.source===code.value){
  previewPane.textContent='Check your LaTeX source';status(completion.error,true)
 }
 completion=null;suggestions.hidden=true;suggestions.replaceChildren();
 code.removeAttribute('aria-activedescendant')
}
function commandChoices(prefix){
 const options=new Set(['\\frac{}{}','\\sqrt{}','\\sqrt[]{}','\\sum_{}^{}','\\int_{}^{}','\\lim_{}',
  '\\binom{}{}','\\text{}','\\textcolor{}{}','\\bbox[]{}','\\begin{aligned}\n\n\\end{aligned}',
  '\\begin{pmatrix} & \\\\ \n & \\end{pmatrix}','\\left(\\right)','\\dfrac{}{}','\\tfrac{}{}',
  '\\framebox{}','\\mathit{}','\\textit{}','\\operatorname{}','\\overline{}','\\underline{}']);
 for(const item of entries){
  const t=item.latex.trim();
  if(/^\\[A-Za-z]+(?:\{\}){0,2}$/.test(t))options.add(t)
 }
 const matches=[...options].filter(t=>t.startsWith(prefix));
 // Suggest a transposition without silently modifying the input.
 if(!matches.length&&prefix.length>=5&&prefix.length<=25){
  for(let i=1;i<prefix.length-1;i++){
   const fixed=prefix.slice(0,i)+prefix[i+1]+prefix[i]+prefix.slice(i+2);
   for(const t of options)if(t.match(/^\\[a-zA-Z]+/)?.[0]===fixed)matches.push(t)
  }
 }
 const exact=t=>t.match(/^\\[a-zA-Z]+/)?.[0]===prefix;
 return matches.sort((a,b)=>Number(exact(b))-Number(exact(a))).slice(0,7)
}
function acceptCommand(index){
 const c=completion;dismissCommands();
 if(!c||c.source!==code.value||code.selectionEnd!==c.end||code.selectionStart!==c.end)return;
 snapshot();
 let t=c.items[index],tail=code.value.slice(c.end);
 if(/^[{[]/.test(tail))t=t.match(/^\\[a-zA-Z]+/)[0];
 if(/^\\[A-Za-z]+$/.test(t)&&/^[A-Za-z]/.test(tail))t+=' ';
 code.setRangeText(t,c.start,c.end,'end');
 const offset=fields(t)[0]??(t.includes('\n')?t.indexOf('}')+1+(t.includes('aligned')?1:0):t.length);
 code.setSelectionRange(c.start+offset,c.start+offset);code.focus();autoAlign();record()
}
function offerCommands(e){
 dismissCommands();
 if(e.isComposing||!['insertText','deleteContentBackward'].includes(e.inputType)||code.selectionStart!==code.selectionEnd)return;
 const end=code.selectionEnd,left=code.value.slice(0,end),line=left.slice(left.lastIndexOf('\n')+1);
 const match=line.match(/(?:^|[^\\])(?:\\\\)*(\\[A-Za-z]+)$/);
 if(!match||/^(?:\\.|[^\\%])*%/.test(line))return;
 const prefix=match[1],items=commandChoices(prefix);
 if(!items.length||items[0]===prefix)return;
 completion={start:end-prefix.length,end,source:code.value,items,index:0,explicit:false};
 items.forEach((t,i)=>{
  const b=button(t,()=>acceptCommand(i),suggestions);
  const item=entries.find(item=>item.preview&&item.latex.trim()===t);
  const sample=item?.preview||(t==='\\framebox{}'?'\\framebox{a}':'');
  if(sample){
   const icon=document.createElement('span');
   try{icon.append(mathIcon(sample));b.prepend(icon)}catch{}
  }
  b.id='cmd'+i;b.tabIndex=-1;
  b.setAttribute('role','option');b.setAttribute('aria-selected',String(i===0));
  b.onmousedown=ev=>ev.preventDefault()
 });
 suggestions.hidden=false;code.setAttribute('aria-activedescendant','cmd0');
 const r=code.getBoundingClientRect();
 // Keep the popup adjacent to the active line even when the textarea scrolls.
 const mirror=document.createElement('div'),style=getComputedStyle(code);
 for(const prop of ['font','lineHeight','padding','letterSpacing','tabSize'])mirror.style[prop]=style[prop];
 Object.assign(mirror.style,{position:'fixed',visibility:'hidden',width:code.clientWidth+'px',whiteSpace:'pre-wrap',overflowWrap:'break-word'});
 mirror.textContent=left;const mark=document.createElement('span');mark.textContent='|';mirror.append(mark);document.body.append(mirror);
 const x=r.left+mark.offsetLeft-code.scrollLeft,y=r.top+mark.offsetTop-code.scrollTop,h=mark.offsetHeight;
 mirror.remove();
 suggestions.style.left=Math.max(4,Math.min(x,innerWidth-suggestions.offsetWidth-8))+'px';
 suggestions.style.top=Math.max(4,y+h+suggestions.offsetHeight<innerHeight?y+h+3:y-suggestions.offsetHeight-3)+'px'
}
code.addEventListener('input',offerCommands);
code.addEventListener('keydown',e=>{
 if(!completion||e.isComposing||e.ctrlKey)return;
 if(completion.source!==code.value||completion.end!==code.selectionEnd||code.selectionStart!==code.selectionEnd)return dismissCommands();
 const c=completion;
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  c.index=(c.index+(e.key==='ArrowDown'?1:-1)+c.items.length)%c.items.length;c.explicit=true;
  [...suggestions.children].forEach((b,i)=>b.setAttribute('aria-selected',String(i===c.index)));
  code.setAttribute('aria-activedescendant','cmd'+c.index);suggestions.children[c.index].scrollIntoView({block:'nearest'})
 }else if(!e.shiftKey&&!e.ctrlKey&&(e.key==='Tab'||(e.key==='Enter'&&c.explicit)))acceptCommand(c.index);
 else if(e.key==='Escape')dismissCommands();
 else {dismissCommands();return}
 e.preventDefault();e.stopImmediatePropagation()
},true);
for(const event of ['blur','scroll','pointerdown'])code.addEventListener(event,dismissCommands);
window.addEventListener('resize',dismissCommands);
window.addEventListener('scroll',dismissCommands);
