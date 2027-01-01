'use strict';
// All intervals use UTF-16 offsets into the unmodified textarea value.
const bigOperators=new Set(['Integrals','Large operators'].flatMap(name=>
 paletteGroups.find(g=>g.name===name).items.map(item=>item.before.replace('{\\textstyle','').match(/^\\[a-zA-Z]+/)[0])));
const sameRange=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1];
const containsRange=(a,b)=>a[0]<=b[0]&&a[1]>=b[1];
const byLength=(a,b)=>(a[1]-a[0])-(b[1]-b[0]);
function fenceStops(src){
 const positions=[];
 for(const m of src.matchAll(/\\left(?:\\[A-Za-z]+|\\.|[^\s])([ \t]*)(?=\\(?:right|middle)\b)|\\(?:[a-zA-Z]+|.)|%[^\n]*/g)){
  if(m[1]!==undefined)positions.push(m.index+m[0].length-Math.floor(m[1].length/2))
 }
 return positions
}
function structurePlan(src){
 const spans=[],operators=new Map(),fences=new Map(),matrices=[],holes=[];
 const result={src,spans,operators,fences,matrices,holes};
 if(!src.trim()||src.length>10000||/\\(?:def|newcommand|renewcommand|require|mathchoice)\b/.test(src))return result;
 const ts=[];
 for(const m of src.matchAll(/\\(?:begin|end)\{[A-Za-z*]+\}|\\(?:left|right|middle)(?![A-Za-z])\s*(?:\\[a-zA-Z]+|\\.|[^\s])|\\[a-zA-Z]+|\\.|%[^\n]*|[^\s]/gu)){
  if(m[0][0]!=='%')ts.push({v:m[0],a:m.index,b:m.index+m[0].length})
 }
 const add=(a,b)=>{if(b>a)spans.push([a,b])};
 const open=[],env=[],paired=[],plain=[];
 const at=i=>ts[i]?.v;
 const after=i=>(ts[i]?.end??i)+1;
 const stop=i=>ts[i-1]?.b;
 function pair(stack,j){
  if(!stack.length)return;
  const i=stack.pop(),l=ts[i],r=ts[j];
  l.end=j;r.start=i;
  if(j>i+1&&!l.v.startsWith("\\begin"))add(ts[i+1].a,ts[j-1].b);
  return i
 }
 for(let j=0;j<ts.length;j++){
  const t=ts[j],v=t.v;
  if(v==='{')open.push(j);
  else if(v==='}')pair(open,j);
  else if(/^\\begin\{/.test(v))env.push(j);
  else if(/^\\end\{/.test(v)){
   const i=pair(env,j);
   if(i==null)continue;
   const range=[ts[i].a,t.b];spans.push(range);
   if(/^\\begin\{(?:[pbBvV]?matrix|cases|array)\}/.test(ts[i].v))matrices.push(range)
  }else if(/^\\left(?![A-Za-z])/.test(v))paired.push(j);
  else if(/^\\right(?![A-Za-z])/.test(v)){
   const i=pair(paired,j);
   if(i==null)continue;
   const l=ts[i],range=[l.a,t.b];spans.push(range);
   fences.set(l.b-l.v.slice(5).trimStart().length,range);
   fences.set(t.b-v.slice(6).trimStart().length,range)
  }else if(v==='('||v==='[')plain.push(j);
  else if((v===')'&&at(plain.at(-1))==='(')||(v===']'&&at(plain.at(-1))==='[')){
   const i=pair(plain,j);
   if(j===i+1&&at(i-1)!=='\\\\'&&!/^\\(?:begin|bbox|color|textcolor|framebox|enclose|rule|hspace)/.test(at(i-1)||''))holes.push(ts[i].b);
   if(at(i-1)!=='\\sqrt')add(ts[i].a,t.b)
  }
 }
 // Resolve command arguments, including nested fractions, before their parents.
 const commandEnds=new Map();
 function arg(i){return commandEnds.get(i)??after(i)}
 for(let i=ts.length-1;i>=0;i--){
  const t=ts[i],v=t.v;
  let j=i+1;
  if(/^\\(?:[dt]?frac|[dt]?binom|overset|underset|stackrel|braket|comm|acomm|textcolor|colorbox|enclose)$/.test(v)){
   j=arg(arg(j))
  }else if(/^\\(?:sqrt|bbox|framebox|xleftarrow|xrightarrow|xleftrightarrow)$/.test(v)){
   if(at(j)==='[')j=after(j);
   j=arg(j)
  }else if(v.startsWith('\\')&&at(j)==='{'&&!bigOperators.has(v)){
   j=after(j)
  }
  if(j>i+1&&j<=ts.length){commandEnds.set(i,j);add(t.a,stop(j))}
 }
 function scripts(i){
  while(i<ts.length&&(at(i)==='^'||at(i)==='_')&&ts[i+1])i=arg(i+1);
  return i
 }
 for(let i=0;i<ts.length;i++){
  const t=ts[i],v=t.v;
  if(bigOperators.has(v)){
   let j=i+1;
   if(['\\limits','\\nolimits','\\displaylimits'].includes(at(j)))j++;
   j=scripts(j);
   // A template has an explicit grouped operand. In handwritten input,
   // stop at a top-level term, relation, cell or line boundary.
   if(at(j)==='{')j=after(j);
   else {
    const first=j;
    while(j<ts.length){
     const next=at(j);
     if(/^(?:[+\-=,;&:<>)}\]]|\\\\|\\(?:end\{|right(?![a-zA-Z])|(?:leq?|geq?|neq?|approx|equiv|to|pm|mp|in|quad|qquad)\b))/.test(next))break;
     if(ts[j].start!=null)break;
     j=arg(j)
    }
    if(j>first)add(ts[first].a,stop(j))
   }
   if(j>ts.length)continue;
   let a=t.a,b=stop(j);
   if(at(i-1)==='\\textstyle'&&at(i-2)==='{'&&ts[i-2].end===j){
    a=ts[i-2].a;b=ts[j].b
   }
   const range=[a,b];operators.set(t.a,range);spans.push(range);
  }else if(!['^','_'].includes(v)&&!['^','_'].includes(at(i-1))&&t.start==null){
   const base=arg(i),end=scripts(base);
   if(end>base&&end<=ts.length)add(t.a,stop(end))
  }
 }
 if(ts.length)add(ts[0].a,ts.at(-1).b);
 // Leave TeX's invisible script bases alone. Insert markers only in the
 // private preview expression. Literal user-entered squares stay untouched.
 const positions=new Set([...fields(src),...holes]);
 holes.length=0;
 for(const p of [...positions].sort((a,b)=>a-b)){
  if(/\\(?:begin|end|label|tag|hspace|vspace|phantom|vphantom|hphantom|kern|unicode|color|require)\{$/.test(src.slice(0,p)))continue;
  holes.push(p)
 }
 return result
}
function decorate(plan){
 const {src,holes}=plan;
 if(!holes.length||holes.length>400)return null;
 let text='',last=0;const offsets=[],markers=new Map(),ids=new Map();
 // Give each blank a distinct private character during this render only.
 // TeX macros may reorder, duplicate or reparse their arguments.
 let id=0xe000;
 for(const p of holes){
  text+=src.slice(last,p);
  for(let i=last;i<p;i++)offsets.push(i);
  while(id<=0xf8ff&&src.includes(String.fromCharCode(id)))id++;
  if(id>0xf8ff)return null;
  const mark=String.fromCharCode(id++);
  last=p;ids.set(mark,text.length);markers.set(text.length,p);offsets.push(p);text+=mark
 }
 text+=src.slice(last);
 for(let i=last;i<=src.length;i++)offsets.push(i);
 return {text,markers,ids,range:([a,b])=>[offsets[a],offsets[b]]}
}
