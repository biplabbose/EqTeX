'use strict';

// MathJax 3.2.2 adapter. Keep ranges in side tables, never in exported markup.
// TeX parsing and SVG construction are synchronous within each MathJax pass.
// Correspondence is by object identity, even if drawing reorders the children.
const previewOrigins=new WeakMap();
function installSourceTracking(tex){
 const Parser=MathJax._?.input?.tex?.TexParser?.default?.prototype;
 const Wrapper=MathJax._?.output?.svg?.Wrapper?.SVGWrapper?.prototype;
 const factory=tex.parseOptions.nodeFactory;
 if(!Parser?.Parse||!Wrapper?.createSVGnode||!factory?.create)return;
 const origins=new WeakMap(),states=new WeakMap();
 let active=null;
 const originalParse=Parser.Parse;
 Parser.Parse=function(){
  const text=this.string;
  let state;
  if(!active){
   const source=drawingSource??code.value;
   if(source.length<=10000&&text===expression(source)&&!/\\(?:def|newcommand|renewcommand|mathchoice|require)\b/.test(source)){
    const start=source.length-source.trimStart().length-'\\displaystyle{\\displaylines{'.length;
    state={source,text,start,brackets:[]}
   }
  }else{
   // ParseArg creates a fresh parser. In particular sqrt parses the body
   // BEFORE its optional degree, even when both have identical contents.
   const args=active.args;
   for(let i=args.length-1;i>=0;i--){
    if(args[i].text!==text)continue;
    const arg=args.splice(i,1)[0];
    const grouped=/^\\(?:[dt]?frac|[dt]?binom|sqrt)$/.test(active.command)&&
     !/[_^]|\\(?:[dt]?frac|[dt]?binom|sqrt|begin|left|right)\b/.test(text);
    state={source:active.state.source,text,start:arg.range[0],brackets:[],
     field:grouped?arg.range:active.state.field};
    break
   }
  }
  if(state)states.set(this,state);
  // A generated TeX fragment with no exact argument belongs to its
  // generating command. Never look up similarly spelled source elsewhere.
  const parent=active;
  if(state)active=null;
  try{return originalParse.call(this)}finally{active=parent;states.delete(this)}
 };
 // TeX inserts a space after an unbraced script digit, and macros can
 // rewrite the input. Preserve offsets only in unchanged runs of text.
 function sync(state,text){
  const old=state.text;
  if(text===old)return;
  if(text.length>24000||(state.rewrites=(state.rewrites||0)+1)>512){state.disabled=true;return}
  const prev=state.offsets;
  let a=0,b=0;
  while(a<old.length&&a<text.length&&old[a]===text[a])a++;
  while(b<old.length-a&&b<text.length-a&&old[old.length-1-b]===text[text.length-1-b])b++;
  const map=new Int32Array(text.length).fill(-1);
  for(let i=0;i<a;i++)map[i]=prev?prev[i]:state.start+i;
  for(let i=1;i<=b;i++)map[text.length-i]=prev?prev[old.length-i]:state.start+old.length-i;
  state.offsets=map;state.text=text
 }
 function span(state,i,j){
  if(state.disabled||j<=i)return;
  const offset=state.offsets?state.offsets[i]:state.start+i;
  if(!(offset>=0&&offset+j-i<=state.source.length))return;
  if(state.offsets)for(let k=i;k<j;k++)if(state.offsets[k]!==offset+k-i)return;
  return [offset,offset+j-i]
 }
 for(const name of ['GetArgument','GetBrackets']){
  const original=Parser[name];
  Parser[name]=function(...args){
   const from=this.i,value=original.apply(this,args);
   if(active?.parser===this&&this.i>from)active.consumed=Math.max(active.consumed,this.i);
   if(active&&active.parser===this&&typeof value==='string'&&value.length){
    const text=this.string,end=this.i;
    const last=text[end-1],wrapped=last==='}'||name==='GetBrackets'&&last===']';
    const stop=wrapped?end-1:end,start=stop-value.length;
    if(start>=from&&text.slice(start,stop)===value){
     const range=span(active.state,start,stop);
     if(range)active.args.push({text:value,range})
    }
   }
   return value
  }
 }
 const markerNodes=new WeakMap();
 let marker;
 const create=factory.create;
 factory.create=function(type,kind,...args){
  const index=type==='text'?drawingMarkers?.get(kind):undefined;
  const node=create.call(this,type,index===undefined?kind:'□',...args);
  if(index!==undefined)markerNodes.set(node,{source:drawingSource,range:[index,index+1]});
  if(marker&&type==='node'&&['mi','mn','mo','mtext'].includes(kind))markerNodes.set(node,marker);
  if(active&&type==='node'&&['msqrt','mroot','mfrac'].includes(kind))active.structures.push(node);
  if(active&&type==='node'&&['mi','mn','mo','mtext','ms'].includes(kind))active.nodes.push(node);
  return node
 };
 const parse=Parser.parse;
 Parser.parse=function(kind,args){
  const index=kind==='character'?drawingMarkers?.get(args[1]):undefined;
  if(index!==undefined){
   const prior=marker;
   marker={source:drawingSource,range:[index,index+1]};
   try{return parse.call(this,kind,[this,'□'])}finally{marker=prior}
  }
  const state=states.get(this);
  if(kind!=='character'||!state||state.disabled)return parse.call(this,kind,args);
  sync(state,this.string);
  const start=this.i-args[1].length;
  const command=args[1]==='\\'?this.string.slice(start).match(/^\\(?:[a-zA-Z]+|.)/)?.[0]:'';
  const parent=active,frame={parser:this,state,command,args:[],nodes:[],structures:[],consumed:start+(command?.length||1)};
  active=frame;
  let result;
  try{result=parse.call(this,kind,args)}finally{active=parent}
  if(this.string!==state.text){
   // The physics package inserts the expansion after the original \eval.
   // Retain exact offsets inside its argument, and map the generated bar
   // to the full evaluation expression.
   if(command==='\\eval'&&frame.args.length===1&&this.i===frame.consumed){
    const original=state.text,arg=frame.args[0],stop=this.i+this.string.length-original.length;
    const range=span(state,start,this.i),inserted=this.string.slice(this.i,stop);
    const inner=inserted.indexOf(arg.text);
    if(range&&inner>=0&&this.string.slice(stop)===original.slice(this.i)){
     sync(state,this.string);
     if(!state.disabled){
      state.macro={start:this.i,boundary:stop,range};
      if(inner===inserted.lastIndexOf(arg.text)){
       for(let i=0;i<arg.text.length;i++)state.offsets[this.i+inner+i]=arg.range[0]+i
      }
     }
     return result
    }
   }
   // Macro expansion replaces the consumed prefix and resets the cursor.
   // Bind synthetic symbols to the complete command only if we can prove
   // where the original suffix starts. Keep the original argument offsets.
   if(this.i===0&&command){
    const old=state.text,prev=state.offsets;
    const end=frame.consumed,tail=old.slice(end).trimStart();
    const range=span(state,start,end);
    if(range&&this.string.endsWith(tail)&&this.string.length<=24000){
     const boundary=this.string.length-tail.length;
     const map=new Int32Array(this.string.length).fill(-1);
     for(let i=1;i<=tail.length;i++)map[map.length-i]=prev?prev[old.length-i]:state.start+old.length-i;
     state.text=this.string;state.offsets=map;
     state.macro={start:0,boundary,range};
     for(const node of frame.nodes)origins.set(node,{source:state.source,range});
     return result
    }
   }
   return result
  }
  let end=this.i;
  while(end>start&&/\s/.test(this.string[end-1]))end--;
  const token=this.string.slice(start,end);
  let range=span(state,start,end);
  const attach=(node,r)=>{if(node&&r)origins.set(node,{source:state.source,range:r})};
  if(!range&&state.macro&&start>=state.macro.start&&end<=state.macro.boundary){
   for(const node of frame.nodes)attach(node,state.macro.range);
   return result
  }
  if(range&&/^\\(?:sqrt|[dt]?frac)$/.test(command)){
   for(const node of frame.structures)attach(node,range)
  }
  // Physics functions can swallow the opening parenthesis and generate
  // both fence glyphs only when the closing delimiter arrives.
  if(range&&command&&token.endsWith('(')&&token!==command&&command!=='\\left'){
   (state.autoOpen??=[]).push([range[1]-1,range[1]]);
   range=span(state,start,this.string.slice(start,end-1).trimEnd().length+start)
  }
  if(token===')'&&frame.nodes.some(n=>n.getText()==='(')){
   const open=state.autoOpen?.pop();
   for(const node of frame.nodes){
    if(node.getText()==='(')attach(node,open);
    if(node.getText()===')')attach(node,range)
   }
   return result
  }
  if(command==='\\left'||command==='\\right'){
   const delim=token.slice(command.length).trimStart();
   const part=span(state,end-delim.length,end);
   if(command==='\\left')state.brackets.push(part);
   else{
    const left=state.brackets.pop();
    if(frame.nodes.length===2){
     attach(frame.nodes[0],left);attach(frame.nodes[1],part)
    }
   }
   return result
  }
  if(!range||!frame.nodes.length||/^[{}_^&%]|^\\(?:begin|end|displaylines)\b/.test(token))return result;
  if(state.field)range=state.field;
  else if(/^\\(?:text|textrm|textit|textbf|mbox|operatorname)$/.test(command)&&frame.args.length===1)range=frame.args[0].range;
  for(const node of frame.nodes)attach(node,range);
  return result
 };
 const createSVG=Wrapper.createSVGnode;
 Wrapper.createSVGnode=function(...args){
  const el=createSVG.apply(this,args),origin=markerNodes.get(this.node)||(['mi','mn','mo','mtext'].includes(this.node.kind)&&markerNodes.get(this.node.childNodes?.[0]))||origins.get(this.node);
  if(origin)previewOrigins.set(el,origin);
  return el
 }
}
function fieldMap(svg,src){
 const targets=[];
 for(const el of svg.querySelectorAll('g[data-mml-node]')){
  const origin=previewOrigins.get(el);
  if(origin?.source!==src)continue;
  const range=origin.range,kind=el.dataset.mmlNode;
  if(['msqrt','mroot','mfrac'].includes(kind)){
   // Only the radical or bar owns the whole construct, never its contents.
   for(const child of el.children){
    if(child.localName==='rect'||(kind!=='mfrac'&&child.dataset.mmlNode==='mo'&&!previewOrigins.has(child)))
     targets.push({el:child,range})
   }
  }else targets.push({el,range})
 }
 return targets
}
// The source model and click targets live only as long as this preview.
let currentSelection=null;
const selectionOfCode=()=>[code.selectionStart,code.selectionEnd];
function activeSelection(){
 const s=currentSelection;
 return s&&s.plan.src===code.value&&previewPane.firstChild===s.img?s:null
}
function outline(s,mark,range){
 mark.hidden=true;
 if(!range)return;
 const group=s.targets.filter(t=>containsRange(range,t.range));
 if(!group.length)return;
 const x=Math.min(...group.map(t=>t.x)),y=Math.min(...group.map(t=>t.y));
 const w=Math.max(...group.map(t=>t.x+t.w))-x,h=Math.max(...group.map(t=>t.y+t.h))-y;
 if(!mark.isConnected)previewPane.append(mark);
 Object.assign(mark.style,{left:s.img.offsetLeft+x-2+'px',top:s.img.offsetTop+y-2+'px',width:w+4+'px',height:h+4+'px'});
 mark.hidden=false
}
function highlightSelection(reveal=false){
 const s=activeSelection();if(!s)return;
 const range=selectionOfCode();
 if(range[0]===range[1]&&!s.plan.holes.includes(range[0]))s.selected.hidden=true;
 else {
  outline(s,s.selected,range);
  if(reveal===true&&!s.selected.hidden&&document.activeElement===code){
   const mark=s.selected.getBoundingClientRect(),pane=previewPane.getBoundingClientRect();
   if(mark.height<pane.height&&(mark.top<pane.top||mark.bottom>pane.bottom))
    previewPane.scrollTop+=(mark.top+mark.bottom-pane.top-pane.bottom)/2;
   if(mark.width<pane.width&&(mark.left<pane.left||mark.right>pane.right))
    previewPane.scrollLeft+=(mark.left+mark.right-pane.left-pane.right)/2
  }
 }
}
document.addEventListener('selectionchange',highlightSelection);
code.addEventListener('select',highlightSelection);
code.addEventListener('input',()=>{if(currentSelection)currentSelection.selected.hidden=true});
window.addEventListener('resize',()=>highlightSelection(true));
function selectSource(s,range){
 dismissCommands();code.focus();code.setSelectionRange(...range);
 s.hover.hidden=true;highlightSelection();
 const style=getComputedStyle(code),line=parseFloat(style.lineHeight)||parseFloat(style.fontSize)*1.25;
 const row=s.plan.src.slice(0,range[0]).split('\n').length-1;
 if(row*line<code.scrollTop||row*line>code.scrollTop+code.clientHeight-line)code.scrollTop=Math.max(0,row*line-code.clientHeight/2)
}
code.addEventListener('keydown',e=>{
 if(!e.ctrlKey||e.altKey||e.shiftKey||e.isComposing||!['ArrowUp','ArrowDown'].includes(e.key))return;
 const s=activeSelection();if(!s)return;
 e.preventDefault();dismissCommands();
 const range=selectionOfCode();
 if(!sameRange(s.last,range))s.path=[];
 if(e.key==='ArrowUp'){
  const next=s.parents.find(r=>!sameRange(r,range)&&containsRange(r,range));
  if(!next)return;
  s.path.push(range);s.last=next
 }else{
  if(!s.path.length)return;
  s.last=s.path.pop()
 }
 selectSource(s,s.last)
},true);
function bindPreview(img,svg,r,plan,decorated){
 const hover=document.createElement('div'),selected=document.createElement('div');
 hover.id='fieldMark';selected.id='selectionMark';hover.hidden=selected.hidden=true;
 const targets=[],mapped=new Map(),spans=plan.spans.slice();
 const add=(el,range,hole=false)=>{
  const b=el.getBoundingClientRect();if(!b.width||!b.height)return;
  const x=8+b.left-r.left,y=8+b.top-r.top;
  targets.push({range,x,y,w:b.width,h:b.height,hole,bar:el.localName==='rect'&&el.parentElement.dataset.mmlNode==='mfrac'});mapped.set(el,range);spans.push(range)
 };
 for(const {el,range:raw} of fieldMap(svg,decorated?.text??plan.src)){
  const range=decorated?decorated.range(raw):raw;
  if(!Number.isInteger(range[0])||!Number.isInteger(range[1]))continue;
  if(decorated?.markers.has(raw[0])&&raw[1]===raw[0]+1){
   el.setAttribute('fill','#9daab6');el.setAttribute('stroke','#9daab6');
   el.setAttribute('data-empty-field','true');
   add(el,range,true);continue
  }
  const operator=plan.operators.get(range[0]);
  add(el,operator||range)
 }
 // Identify the environment by the mapped cells inside each MathJax table.
 // Generated fences have no source token of their own.
 if(plan.matrices.length)for(const table of svg.querySelectorAll('g[data-mml-node="mtable"]')){
  if(!table.parentElement.closest('g[data-mml-node="mtd"]'))continue;
  const cells=[...table.querySelectorAll('g[data-mml-node]')].map(el=>mapped.get(el)).filter(Boolean);
  if(!cells.length)continue;
  const matrix=plan.matrices.find(m=>cells.every(c=>containsRange(m,c)));
  if(!matrix)continue;
  for(const el of [table.previousElementSibling,table.nextElementSibling]){
   if(el?.dataset.mmlNode==='mo'&&!mapped.has(el))add(el,matrix)
  }
 }
 targets.sort((a,b)=>Number(b.hole)-Number(a.hole)||a.w*a.h-b.w*b.h);
 const s={img,plan,hover,selected,targets,parents:spans.sort(byLength),path:[]};
 currentSelection=s;
 function hit(e){
  if(activeSelection()!==s)return;
  const box=img.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
  let best,dist=5;
  for(const t of targets){
   const dx=Math.max(t.x-x,0,x-t.x-t.w),dy=Math.max(t.y-y,0,y-t.y-t.h);
   const d=dx*dx+dy*dy;
   // WebKit rounds mouse coordinates. A thin fraction bar in a root
   // index can be less than a pixel high and overlap the radical box.
   if(!d||(t.bar&&!dx&&dy<1))return t;
   if(d<dist){dist=d;best=t}
  }
  return best
 }
 function hide(){hover.hidden=true;img.style.cursor=''}
 img.addEventListener('load',()=>{if(activeSelection()===s)highlightSelection()});
 img.addEventListener('pointerleave',hide);
 img.addEventListener('pointermove',e=>{
  const t=hit(e);if(!t)return hide();
  outline(s,hover,t.range);img.style.cursor='pointer'
 });
 img.addEventListener('click',e=>{
  const t=hit(e);if(!t)return;
  hide();s.path=[];s.last=t.range;selectSource(s,t.range)
 })
}
init().catch(e=>status(e.message,true));
