import React, {useEffect, useMemo, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import mammoth from 'mammoth';
import {Document, Packer, Paragraph, TextRun, ImageRun, HeadingLevel, AlignmentType, Footer, Header, PageNumber, TableOfContents, BorderStyle, ShadingType} from 'docx';
import {jsPDF} from 'jspdf';
import {BookOpen,LayoutDashboard,FolderKanban,FileText,Plus,Upload,ChevronRight,ShieldCheck,Save,CheckCircle2,AlertCircle,ArrowLeft,ListChecks,X,Search,FileUp,Settings,Download,Sparkles,SpellCheck,Cloud,ExternalLink,RefreshCw,PanelLeftClose,PanelLeftOpen,Trash2,Image as ImageIcon} from 'lucide-react';
import './styles.css';
import { runProofread as runProofreadRules, runMstpV4Check } from './qualityChecks.js';

const KEY='um-studio-phase6';
const API=(import.meta.env.VITE_API_BASE_URL||'').replace(/\/$/,'');
const ONLYOFFICE_URL=(import.meta.env.VITE_ONLYOFFICE_URL||'').replace(/\/$/,'');
const uid=()=>crypto.randomUUID();
const seed=()=>({projects:[{id:'retail',name:'Retail Housing Loan',code:'RTL-HL'},{id:'msme',name:'MSME Loan',code:'MSME'},{id:'agri',name:'Agriculture Loan',code:'AGRI'}],manuals:[]});
function load(){try{const d=JSON.parse(localStorage.getItem(KEY));if(d?.projects&&d?.manuals)return d;}catch{}return seed();}
function textOfManual(m, active, body){return [m.title,m.product,'',...m.sections.flatMap(s=>[s.title,s.id===active?body:s.body,''])].join('\n');}
function runLocalChecks(text){
 const findings=[]; const add=(category,severity,rule,excerpt,suggestion,explanation)=>findings.push({id:uid(),category,severity,rule,excerpt,suggestion,explanation,source:'Local rule-based check'});
 if(/\b(\w+)\s+\1\b/i.test(text)) add('Proofreading','error','Repeated word',text.match(/\b(\w+)\s+\1\b/i)?.[0],'Remove the duplicated word.','The same word appears twice in succession.');
 if(/\s+[,.!?;:]/.test(text)) add('Proofreading','error','Space before punctuation','word ,','Remove the space before the punctuation mark.','Punctuation normally follows the preceding word without a space.');
 if(/\b(is|are|was|were)\s+\w+ed\b/i.test(text)) add('Proofreading','suggestion','Possible passive construction',text.match(/\b(?:is|are|was|were)\s+\w+ed\b/i)?.[0],'Consider an active construction when it makes the actor and action clearer.','Passive voice is not always incorrect; review whether the active voice is more direct.');
 if(/\b(click here|please do the needful|kindly do the needful)\b/i.test(text)) add('MSTP style','suggestion','Vague or non-descriptive instruction',text.match(/\b(click here|please do the needful|kindly do the needful)\b/i)?.[0],'Name the action or destination, for example, “Select Details to view the information.”','Use clear, task-focused wording and descriptive link or control text.');
 if(/\b(very|really|basically|actually)\b/i.test(text)) add('MSTP style','suggestion','Potential filler word',text.match(/\b(very|really|basically|actually)\b/i)?.[0],'Remove the word if it does not add useful meaning.','Prefer concise wording.');
 const long=text.split(/[.!?]+/).filter(s=>s.trim().split(/\s+/).length>32);
 if(long.length) add('Proofreading','suggestion','Long sentence',long[0].trim().slice(0,180),'Consider splitting this sentence into shorter, focused sentences.','Long sentences can make procedures and requirements harder to follow.');
 if(/\b(the system shall display the)\b/i.test(text)) add('MSTP style','suggestion','Repetitive requirement phrasing','The system shall display the','Start with the user action or the information being described where appropriate.','Vary repetitive sentence openings while keeping requirements precise.');
 if(/\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/.test(text) && /\b(click|select|choose)\b/i.test(text)) add('MSTP style','review','UI terminology review','UI element names','Verify that UI labels match the application exactly and are formatted consistently.','This automated check cannot inspect the actual application UI.');
 const steps=text.split('\n').filter(l=>/^\s*\d+[.)]\s+/.test(l));
 steps.forEach(step=>{if(!/[.!?]$/.test(step.trim())) add('MSTP style','suggestion','Procedure step punctuation',step.trim().slice(0,160),'End the complete step with a period.','Use consistent punctuation for complete procedural sentences.');});
 if(!text.trim()) add('Proofreading','error','Empty content','','Add content before running checks.','There is no text available to review.');
 return findings;
}
function headingForLevel(level){return ({1:HeadingLevel.HEADING_1,2:HeadingLevel.HEADING_2,3:HeadingLevel.HEADING_3,4:HeadingLevel.HEADING_4})[Number(level)||1]||HeadingLevel.HEADING_1;}
function makeBodyParagraph(line){
 const t=line.trim();
 if(!t) return null;
 if(t.startsWith('[STEP]')) return new Paragraph({text:t.replace(/^\[STEP\]\s*/,''),numbering:{reference:'procedureSteps',level:0},spacing:{after:120,line:276}});
 const callout=[['[NOTE]','Note','D9EAF7'],['[WARNING]','Warning','FCECC9'],['[ALERT]','Alert','F8D7DA']].find(([tag])=>t.startsWith(tag));
 if(callout){const [tag,label,fill]=callout;return new Paragraph({children:[new TextRun({text:label+': ',bold:true,color:'1F3B57'}),new TextRun(t.slice(tag.length).trim())],indent:{left:180,right:180},spacing:{before:100,after:120},shading:{type:ShadingType.CLEAR,fill},border:{left:{style:BorderStyle.SINGLE,size:18,color:tag==='[NOTE]'?'3476A8':tag==='[WARNING]'?'C58A28':'B54747',space:8}}});}
 if(/^[-•]\s+/.test(t)) return new Paragraph({text:t.replace(/^[-•]\s+/,''),bullet:{indent:540},spacing:{after:80}});
 return new Paragraph({text:t,spacing:{after:120,line:276},widowControl:true});
}
const creationMethods = [
 {id:'scratch',title:'Start from scratch',description:'Build a manual from a blank, structured workspace.',icon:FileText},
 {id:'existing',title:'Upload existing manual',description:'Import a DOCX manual and create sections from its headings.',icon:Upload},
 {id:'srs',title:'Upload SRS',description:'Add an SRS DOCX as a reference for preparing the user manual.',icon:FileUp},
 {id:'screenshots',title:'Upload screenshots',description:'Register application screenshots as visual reference material.',icon:ImageIcon},
 {id:'references',title:'Reference documents',description:'Add supporting DOCX documents such as BRD, FSD or process notes.',icon:FolderKanban},
 {id:'instructions',title:'AI-assisted instructions',description:'Start a manual workspace from a written authoring brief.',icon:Sparkles}
];
function escapeHtml(value) {
 return String(value||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function sectionToHtml(section) {
 if(!section)return '<p><br></p>';
 if(section.html)return section.html;
 const text=plainTextToHtml(section.body||'');
 const legacy=(section.images||[]).map(img=>'<p><img class="inline-editor-image" contenteditable="false" alt="'+escapeHtml(img.name||'Screenshot')+'" src="'+img.dataUrl+'" data-width="'+(img.width||420)+'" data-height="'+(img.height||280)+'" style="max-width:100%;max-height:420px;width:auto;height:auto;display:inline-block;vertical-align:middle;margin:2px 5px"></p>').join('');
 return text+legacy;
}
function plainTextToHtml(value) {
 const text=String(value||'');
 if(!text.trim()) return '<p><br></p>';
 return text.split(/\r?\n/).map(line=>line.trim()?'<p>'+escapeHtml(line)+'</p>':'<p><br></p>').join('');
}
function htmlToPlainText(value) {
 const doc=new DOMParser().parseFromString(String(value||''),'text/html');
 return (doc.body.innerText||doc.body.textContent||'').replace(/\u00a0/g,' ').trim();
}
function dataUrlToBytes(value) {
 const base64=String(value||'').split(',')[1]||'';
 return Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
}
function imageRunFromElement(node) {
 const src=node.getAttribute('src')||'';
 if(!src.startsWith('data:image/')) return null;
 const width=Number(node.getAttribute('width')||node.dataset.width||420);
 const height=Number(node.getAttribute('height')||node.dataset.height||280);
 const targetWidth=Math.min(520,width);
 const targetHeight=Math.min(680,targetWidth*(height/Math.max(1,width)));
 return new ImageRun({data:dataUrlToBytes(src),transformation:{width:targetWidth,height:targetHeight}});
}
function inlineNodesToDocxRuns(node, options={}) {
 const runs=[];
 const walk=(child,style={})=>{
  if(child.nodeType===Node.TEXT_NODE){
   if(child.textContent) runs.push(new TextRun({text:child.textContent,bold:style.bold||false,italics:style.italics||false,underline:style.underline?{}:undefined}));
   return;
  }
  if(child.nodeType!==Node.ELEMENT_NODE)return;
  const tag=child.tagName.toLowerCase();
  if(tag==='img'){const image=imageRunFromElement(child);if(image)runs.push(image);return;}
  if(tag==='br'){runs.push(new TextRun({text:'',break:1}));return;}
  const next={bold:style.bold||['b','strong'].includes(tag),italics:style.italics||['i','em'].includes(tag),underline:style.underline||tag==='u'};
  Array.from(child.childNodes).forEach(n=>walk(n,next));
 };
 Array.from(node.childNodes||[]).forEach(n=>walk(n,options));
 return runs;
}
function htmlToDocxParagraphs(html,fallbackText) {
 if(!html) return String(fallbackText||'').split(/\r?\n/).map(makeBodyParagraph).filter(Boolean);
 const doc=new DOMParser().parseFromString(String(html),'text/html');
 const nodes=Array.from(doc.body.childNodes);
 const out=[];
 nodes.forEach(node=>{
  if(node.nodeType===Node.TEXT_NODE && !node.textContent.trim()) return;
  if(node.nodeType===Node.TEXT_NODE){
   const p=makeBodyParagraph(node.textContent);
   if(p)out.push(p);
   return;
  }
  if(node.nodeType!==Node.ELEMENT_NODE)return;
  const tag=node.tagName.toLowerCase();
  if(tag==='img'){
   const image=imageRunFromElement(node);
   if(image)out.push(new Paragraph({children:[image],spacing:{before:100,after:100}}));
   return;
  }
  const runs=inlineNodesToDocxRuns(node);
  if(!runs.length)return;
  const isList=tag==='li';
  const text=(node.textContent||'').trim();
  const isCallout=/^\[(NOTE|WARNING|ALERT)\]/i.test(text);
  if(isList) out.push(new Paragraph({children:runs,bullet:{indent:540},spacing:{after:80}}));
  else if(isCallout){
   const plain=text;
   out.push(makeBodyParagraph(plain));
  } else out.push(new Paragraph({children:runs,spacing:{after:120,line:276},widowControl:true}));
 });
 return out.length?out:String(fallbackText||'').split(/\r?\n/).map(makeBodyParagraph).filter(Boolean);
}
function collectHtmlTokens(node,tokens=[]) {
 node.childNodes && Array.from(node.childNodes).forEach(child=>{
  if(child.nodeType===Node.TEXT_NODE){if(child.textContent)tokens.push({type:'text',value:child.textContent});return;}
  if(child.nodeType!==Node.ELEMENT_NODE)return;
  const tag=child.tagName.toLowerCase();
  if(tag==='img'){
   const src=child.getAttribute('src')||'';
   if(src.startsWith('data:image/'))tokens.push({type:'image',src,width:Number(child.getAttribute('width')||child.dataset.width||420),height:Number(child.getAttribute('height')||child.dataset.height||280)});
   return;
  }
  if(tag==='br'){tokens.push({type:'break'});return;}
  collectHtmlTokens(child,tokens);
  if(['p','div','li','h1','h2','h3','h4'].includes(tag))tokens.push({type:'break'});
 });
 return tokens;
}
function drawPdfInlineContent(pdf,html,fallbackText,startY) {
 const doc=new DOMParser().parseFromString(html||plainTextToHtml(fallbackText),'text/html');
 const tokens=collectHtmlTokens(doc.body,[]);
 let x=18,y=startY,lineHeight=5.2;
 const maxX=192;
 const nextLine=()=>{x=18;y+=lineHeight;if(y>278){pdf.addPage();y=20;}};
 const ensureLine=()=>{if(y>278){pdf.addPage();y=20;x=18;}};
 tokens.forEach(token=>{
  if(token.type==='break'){if(x!==18){nextLine();}else{y+=2;}ensureLine();return;}
  if(token.type==='image'){
   const width=Math.min(72,Math.max(24,token.width*0.12));
   const height=Math.min(54,width*(token.height/Math.max(1,token.width)));
   if(x+width>maxX)nextLine();
   if(y+height>278){pdf.addPage();y=20;x=18;}
   const format=token.src.startsWith('data:image/png')?'PNG':'JPEG';
   pdf.addImage(token.src,format,x,y,width,height);
   x+=width+2;lineHeight=Math.max(lineHeight,height);
   return;
  }
  const words=token.value.split(/(\s+)/);
  words.forEach(word=>{
   if(!word)return;
   const width=pdf.getTextWidth(word);
   if(x+width>maxX && x>18)nextLine();
   if(word.trim())pdf.text(word,x,y);
   x+=width;
  });
  ensureLine();
 });
 if(x!==18) y+=lineHeight;
 return y+2;
}

const MAX_IMAGE_FILE_SIZE = 15 * 1024 * 1024;
const MAX_SINGLE_IMAGE_CHARS = 900000;
const MAX_MANUAL_IMAGE_CHARS = 2700000;

async function imageFileToDataUrl(file) {
  if (!file || !file.type || !file.type.startsWith('image/')) throw new Error('Choose an image file.');
  if (file.size > MAX_IMAGE_FILE_SIZE) throw new Error('Image is larger than 15 MB. Resize it and try again.');
  const readAsDataUrl = () => new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.readAsDataURL(file);
  });
  const original = await readAsDataUrl();
  if (original.length <= MAX_SINGLE_IMAGE_CHARS) {
    const dim = await new Promise(resolve => {
      const image = new Image();
      image.onload = () => resolve({width:image.naturalWidth,height:image.naturalHeight});
      image.onerror = () => resolve({width:1200,height:800});
      image.src = original;
    });
    return {dataUrl:original,width:dim.width,height:dim.height};
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bitmap.width,bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1,Math.round(bitmap.width*scale));
  canvas.height = Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  if (bitmap.close) bitmap.close();
  let dataUrl = canvas.toDataURL('image/jpeg',0.88);
  if (dataUrl.length > MAX_SINGLE_IMAGE_CHARS) dataUrl = canvas.toDataURL('image/jpeg',0.72);
  if (dataUrl.length > MAX_SINGLE_IMAGE_CHARS) throw new Error('Image is still too large after optimisation. Crop or resize it and try again.');
  return {dataUrl,width:canvas.width,height:canvas.height};
}

function App(){
 const [data,setData]=useState(load),[page,setPage]=useState('Dashboard'),[projectId,setProjectId]=useState('retail'),[manualId,setManualId]=useState(''),[modal,setModal]=useState(''),[pName,setPName]=useState(''),[pCode,setPCode]=useState(''),[mTitle,setMTitle]=useState(''),[product,setProduct]=useState(''),[picked,setPicked]=useState([]),[createMethod,setCreateMethod]=useState('scratch'),[instructionText,setInstructionText]=useState(''),[active,setActive]=useState(''),[body,setBody]=useState(''),[editorHtml,setEditorHtml]=useState(''),[toast,setToast]=useState(''),[query,setQuery]=useState(''),[proofOpen,setProofOpen]=useState(false),[proofResults,setProofResults]=useState([]),[proofBusy,setProofBusy]=useState(false),[proofMode,setProofMode]=useState('proofread'),[proofNotice,setProofNotice]=useState(''),[navOpen,setNavOpen]=useState(true),[deleteTarget,setDeleteTarget]=useState(null),[onlyOpen,setOnlyOpen]=useState(false),[onlyStatus,setOnlyStatus]=useState('ONLYOFFICE server is not configured.'),[serverHealth,setServerHealth]=useState('Not checked'),[settings,setSettings]=useState(false);
 useEffect(()=>localStorage.setItem(KEY,JSON.stringify(data)),[data]);
 const say=t=>{setToast(t);setTimeout(()=>setToast(''),3500)};
 const project=data.projects.find(p=>p.id===projectId)||data.projects[0],manual=data.manuals.find(m=>m.id===manualId),section=manual?.sections.find(s=>s.id===active);
 const editorRef=useRef(null),savedRangeRef=useRef(null);
 useEffect(()=>{if(page==='Editor'&&editorRef.current){const current=data.manuals.find(m=>m.id===manualId)?.sections.find(sec=>sec.id===active);editorRef.current.innerHTML=sectionToHtml(current);}},[manualId,active,page]);
 const updateManual=(id,fn)=>setData(d=>({...d,manuals:d.manuals.map(m=>m.id===id?fn(m):m)}));
 const confirmDeleteManual=()=>{if(!deleteTarget)return;const id=deleteTarget.id;setData(d=>({...d,manuals:d.manuals.filter(m=>m.id!==id)}));if(manualId===id){setManualId('');setActive('');setBody('');setPage('Manuals');}setDeleteTarget(null);say('Manual deleted from this browser workspace.');};
 const save=()=>{if(!manual)return;const html=editorRef.current?.innerHTML||editorHtml;const currentBody=editorRef.current?.innerText||body;setEditorHtml(html);setBody(currentBody);updateManual(manual.id,m=>({...m,updatedAt:Date.now(),sections:m.sections.map(s=>s.id===active?{...s,body:currentBody,html}:s)}));say('Changes saved in this browser.');};
 const createProject=()=>{if(!pName.trim()){say('Enter a project name.');return;}const p={id:uid(),name:pName.trim(),code:pCode.trim()||'NEW'};setData(d=>({...d,projects:[p,...d.projects]}));setProjectId(p.id);setPName('');setPCode('');setModal('');setPage('Projects');say('Project created.');};
 const openCreateManual=(method='scratch')=>{setCreateMethod(method);setMTitle('');setProduct(project?.name||'');setPicked([]);setInstructionText('');setModal('manual');};
 const createManual=async()=>{
  if(!mTitle.trim()){say('Enter a manual title.');return;}
  let sections=[{id:uid(),title:'Introduction',level:1,body:'Describe the purpose and scope of this user manual.'},{id:uid(),title:'Access the application',level:1,body:'Describe how an authorised user accesses the application.'}];
  const sources=picked.map(f=>({name:f.name,type:f.type||'Unknown',size:f.size,method:createMethod}));
  try{
   if(['existing','srs','references'].includes(createMethod)){
    if(!picked.length){say('Select at least one DOCX file.');return;}
    const unsupported=picked.find(f=>!f.name.toLowerCase().endsWith('.docx'));
    if(unsupported){say('This import currently supports DOCX files only.');return;}
    const imported=[];
    for(const f of picked){
     const result=await mammoth.convertToHtml({arrayBuffer:await f.arrayBuffer()});
     const dom=new DOMParser().parseFromString(result.value,'text/html');
     let current=null;
     const before=imported.length;
     Array.from(dom.body.children).forEach(node=>{
      if(/^H[1-4]$/.test(node.tagName)){
       current={id:uid(),title:node.textContent.trim()||'Untitled section',level:Number(node.tagName.slice(1)),body:''};
       imported.push(current);
      }else{
       const value=(node.textContent||'').trim();
       if(value){
        if(!current){current={id:uid(),title:f.name,level:1,body:''};imported.push(current);}
        current.body+=(current.body?'\n\n':'')+value;
       }
      }
     });
     if(imported.length===before) imported.push({id:uid(),title:f.name,level:1,body:'No extractable paragraph text was found in this file. Use the uploaded source as a reference while preparing the manual.'});
    }
    if(imported.length) sections=imported;
   } else if(createMethod==='screenshots'){
    if(!picked.length){say('Select at least one screenshot image.');return;}
    if(picked.some(f=>!f.type.startsWith('image/'))){say('Select image files for the screenshot method.');return;}
    sections=[{id:uid(),title:'Screenshot references',level:1,body:picked.map((f,i)=>`Screenshot ${i+1}: ${f.name}`).join('\n')}];
   } else if(createMethod==='instructions'){
    if(!instructionText.trim()){say('Enter the authoring instructions.');return;}
    sections=[{id:uid(),title:'Authoring brief',level:1,body:instructionText.trim()}];
   }
   const m={id:uid(),projectId,title:mTitle.trim(),product,method:createMethod,instructions:instructionText,sections,sources,settings:{footer:'Confidential – For authorised use only',pageNumbers:true},status:'Draft',updatedAt:Date.now()};
   setData(d=>({...d,manuals:[m,...d.manuals]}));setManualId(m.id);setActive(sections[0].id);setBody(sections[0].body);setEditorHtml(sectionToHtml(sections[0]));setModal('');setPage('Editor');
   const successMessage=createMethod==='instructions'?'Manual workspace created from your authoring brief. AI generation is not connected yet.':createMethod==='screenshots'?'Workspace created; screenshot filenames are registered as references.':createMethod==='srs'?'SRS reference imported into the manual workspace.':'Manual workspace created.';
   say(successMessage);
  }catch(e){say('Import failed: '+e.message);}
 };
 const syncEditorState=(element=editorRef.current)=>{
  if(!element)return;
  const html=element.innerHTML,plain=element.innerText||element.textContent||'';
  setEditorHtml(html);setBody(plain.replace(/\u00a0/g,' '));
 };
 const rememberEditorSelection=()=>{
  const editor=editorRef.current,selection=window.getSelection();
  if(!editor||!selection||!selection.rangeCount)return;
  const range=selection.getRangeAt(0);
  if(editor.contains(range.startContainer))savedRangeRef.current=range.cloneRange();
 };
 const insertTextAtCaret=(text)=>{
  const editor=editorRef.current;if(!editor)return;
  editor.focus();
  let range=savedRangeRef.current;
  if(!range||!editor.contains(range.startContainer)){range=document.createRange();range.selectNodeContents(editor);range.collapse(false);}
  const node=document.createTextNode(text);
  range.deleteContents();range.insertNode(node);
  const next=document.createRange();next.setStartAfter(node);next.collapse(true);
  const selection=window.getSelection();selection.removeAllRanges();selection.addRange(next);
  savedRangeRef.current=next.cloneRange();syncEditorState(editor);
 };
 const insertNodeAtSavedCaret=(node)=>{
  const editor=editorRef.current;if(!editor)return;
  editor.focus();
  let range=savedRangeRef.current;
  if(!range||!editor.contains(range.startContainer)){
   range=document.createRange();range.selectNodeContents(editor);range.collapse(false);
  }
  range.deleteContents();range.insertNode(node);
  const spacer=document.createTextNode('\u00a0');
  node.parentNode.insertBefore(spacer,node.nextSibling);
  const next=document.createRange();next.setStartAfter(spacer);next.collapse(true);
  const selection=window.getSelection();selection.removeAllRanges();selection.addRange(next);
  savedRangeRef.current=next.cloneRange();syncEditorState(editor);
 };
 const addImagesToSection=async(fileList,initialRange=null)=>{
  if(!manual||!active||!editorRef.current)return;
  const files=Array.from(fileList||[]).filter(file=>file.type.startsWith('image/'));
  if(!files.length){say('Choose an image file.');return;}
  if(initialRange)savedRangeRef.current=initialRange;
  try{
   let inserted=0;
   for(const file of files){
    const processed=await imageFileToDataUrl(file);
    const editor=editorRef.current;
    const used=manual.sections.reduce((sum,sec)=>{
     const html=sec.id===active?editor.innerHTML:(sec.html||'');
     const matches=html.match(/data:image\/[^"]+;base64,[^"]+/g)||[];
     return sum+matches.reduce((n,value)=>n+value.length,0);
    },0);
    if(used+processed.dataUrl.length>MAX_MANUAL_IMAGE_CHARS){say('The manual image storage limit has been reached. Use a smaller screenshot or remove an existing image.');break;}
    const image=document.createElement('img');
    image.src=processed.dataUrl;image.alt=file.name||'Pasted screenshot';
    image.dataset.width=String(processed.width);image.dataset.height=String(processed.height);
    image.dataset.fileName=file.name||'Pasted screenshot';image.className='inline-editor-image';
    image.setAttribute('contenteditable','false');
    image.style.maxWidth='100%';image.style.maxHeight='420px';image.style.width='auto';image.style.height='auto';
    image.style.display='inline-block';image.style.verticalAlign='middle';image.style.margin='2px 5px';
    insertNodeAtSavedCaret(image);inserted++;
   }
   if(inserted)say(inserted===1?'Image inserted at the cursor position.':'Images inserted at the cursor position.');
  }catch(error){say(error.message||'Could not insert the image.');}
 };
 const removeSelectedImage=(image)=>{
  if(!image||!editorRef.current)return;
  image.remove();syncEditorState(editorRef.current);say('Image removed from the section.');
 };
 const handleEditorPaste=event=>{
  const items=Array.from(event.clipboardData?.items||[]);
  const images=items.filter(item=>item.type.startsWith('image/')).map(item=>item.getAsFile()).filter(Boolean);
  if(images.length){
   event.preventDefault();
   const selection=window.getSelection();
   const range=selection&&selection.rangeCount?selection.getRangeAt(0).cloneRange():null;
   addImagesToSection(images,range);
  }
 };
 const handleEditorDrop=event=>{
  const images=Array.from(event.dataTransfer?.files||[]).filter(file=>file.type.startsWith('image/'));
  if(images.length){
   event.preventDefault();
   const range=document.caretRangeFromPoint?document.caretRangeFromPoint(event.clientX,event.clientY):null;
   addImagesToSection(images,range);
  }
 };
 const choose=s=>{
  const currentHtml=editorRef.current?.innerHTML||editorHtml,currentBody=editorRef.current?.innerText||body;
  if(section)updateManual(manual.id,m=>({...m,sections:m.sections.map(x=>x.id===active?{...x,body:currentBody,html:currentHtml}:x)}));
  setActive(s.id);setBody(s.body||'');setEditorHtml(sectionToHtml(s));savedRangeRef.current=null;
 };
 const addSection=()=>{
  if(!manual)return;
  const currentHtml=editorRef.current?.innerHTML||editorHtml,currentBody=editorRef.current?.innerText||body;
  const next={id:uid(),title:'New section',level:1,body:'',html:'<p><br></p>'};
  updateManual(manual.id,m=>({...m,sections:[...m.sections.map(sec=>sec.id===active?{...sec,body:currentBody,html:currentHtml}:sec),next]}));
  setActive(next.id);setBody('');setEditorHtml(next.html);savedRangeRef.current=null;
 };
 const content=textOfManual(manual||{title:'',product:'',sections:[]},active,body);
 const runQualityCheck=async(mode='proofread')=>{
  if(!manual)return;
  setProofBusy(true);setProofMode(mode);setProofNotice('');
  const latestBody=editorRef.current?.innerText||body;
  const latestHtml=editorRef.current?.innerHTML||editorHtml;
  setBody(latestBody);setEditorHtml(latestHtml);
  const latestText=textOfManual(manual,active,latestBody);
  if(mode==='mstp'){
   setProofResults(runMstpV4Check(latestText,manual.sections));
   setProofNotice('MSTPv4 review uses the enabled editorial rules and review prompts. It does not certify compliance with every rule in the complete style guide.');
   setProofOpen(true);setProofBusy(false);return;
  }
  if(API){
   try{
    const response=await fetch(API+'/api/proofread',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:latestText,language:'en-US'})});
    const result=await response.json();
    if(!response.ok)throw new Error(result.error||'Grammar service unavailable.');
    setProofResults(Array.isArray(result.findings)?result.findings:[]);
    setProofNotice(result.notice|| (result.mode==='languagetool'?'Grammar service check completed.':'Only local rule checks were available.'));
   }catch(error){
    setProofResults(runProofreadRules(latestText));
    setProofNotice('Grammar service unavailable: '+error.message+' Local pattern checks are shown instead.');
   }
  }else{
   setProofResults(runProofreadRules(latestText));
   setProofNotice('The full grammar engine is not connected. These are local pattern checks only. Configure and deploy the backend with a private or licensed LanguageTool server to detect broader grammar issues.');
  }
  setProofOpen(true);setProofBusy(false);
 };
 const runProofread=()=>runQualityCheck('proofread');
 const runMstp=()=>runQualityCheck('mstp');
 const checkHealth=async()=>{if(!API){setServerHealth('Backend URL not configured');return;}try{const r=await fetch(API+'/api/health');setServerHealth(r.ok?'Connected':'Unavailable');}catch{setServerHealth('Unavailable');}};
 const openOnlyOffice=async()=>{setOnlyOpen(true);if(!API){setOnlyStatus('Backend URL is not configured. Set VITE_API_BASE_URL and configure ONLYOFFICE Docs on the backend.');return;}try{const r=await fetch(API+'/api/onlyoffice/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({manualId,title:manual.title})});const d=await r.json();if(!r.ok)throw new Error(d.error||'ONLYOFFICE configuration unavailable');setOnlyStatus('Server configuration received. The document URL and callback must be reachable by ONLYOFFICE Docs.');}catch(e){setOnlyStatus(e.message);}};
 const download=(blob,name)=>{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);};
 const exportDocx=async()=>{try{
  const children=[new Paragraph({text:manual.title,heading:HeadingLevel.TITLE,alignment:AlignmentType.CENTER,spacing:{after:120}}),new Paragraph({text:manual.product||'',alignment:AlignmentType.CENTER,spacing:{after:360}}),new Paragraph({text:'Contents',heading:HeadingLevel.HEADING_1}),new TableOfContents('Contents',{hyperlink:true,headingStyleRange:'1-4'}),new Paragraph({text:'',pageBreakBefore:true})];
  manual.sections.forEach(s=>{children.push(new Paragraph({text:s.title,heading:headingForLevel(s.level||1),keepNext:true,spacing:{before:260,after:120}}));const raw=(s.id===active?body:s.body)||'';raw.split(/\r?\n/).forEach(line=>{const para=makeBodyParagraph(line);if(para)children.push(para);});(s.images||[]).forEach(img=>{try{const binary=Uint8Array.from(atob(img.dataUrl.split(',')[1]),c=>c.charCodeAt(0));let width=Math.min(img.width||1200,520);let height=width*((img.height||800)/(img.width||1200));if(height>680){width*=680/height;height=680;}children.push(new Paragraph({children:[new ImageRun({data:binary,transformation:{width,height}})],alignment:AlignmentType.CENTER,spacing:{before:120,after:80}}));if(img.name)children.push(new Paragraph({children:[new TextRun({text:img.name,italics:true,size:18,color:'666666'})],alignment:AlignmentType.CENTER,spacing:{after:140}}));}catch(error){console.warn('Skipping image during DOCX export',img.name,error);}});});
  const doc=new Document({styles:{default:{document:{run:{font:'Cambria',size:22,color:'222222'},paragraph:{spacing:{after:120,line:276}}}},paragraphStyles:[{id:'Heading1',name:'Heading 1',basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:'Cambria',size:32,bold:true,color:'2F75A5'},paragraph:{spacing:{before:360,after:180},keepNext:true}},{id:'Heading2',name:'Heading 2',basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:'Cambria',size:28,bold:true,color:'2F75A5'},paragraph:{spacing:{before:260,after:120},keepNext:true}},{id:'Heading3',name:'Heading 3',basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:'Cambria',size:24,bold:true,color:'365F7D'},paragraph:{spacing:{before:200,after:100},keepNext:true}},{id:'Heading4',name:'Heading 4',basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:'Cambria',size:22,bold:true,color:'365F7D'},paragraph:{spacing:{before:160,after:80},keepNext:true}}]},numbering:{config:[{reference:'procedureSteps',levels:[{level:0,format:'decimal',text:'%1.',alignment:'left',style:{paragraph:{indent:{left:720,hanging:360}}}}]}]},sections:[{properties:{page:{margin:{top:1440,right:1080,bottom:1440,left:1080}}},headers:{default:new Header({children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:manual.title+'  |  '+(manual.product||''),bold:true,color:'365F7D',size:18})]})]})},children,footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:manual.settings.footer||'Confidential – For authorised use only',size:16}),new TextRun('  |  Page '),PageNumber.CURRENT]})]})}}]});
  download(await Packer.toBlob(doc),(manual.title||'manual')+'.docx');say('Formatted DOCX generated. Open it in Word and update the TOC.');
 }catch(e){say('DOCX export failed: '+e.message);}};
 const exportPdf=()=>{try{const pdf=new jsPDF({unit:'mm',format:'a4'});let y=20;const add=(txt,size,bold=false)=>{pdf.setFont('helvetica',bold?'bold':'normal');pdf.setFontSize(size);const lines=pdf.splitTextToSize(txt,174);lines.forEach(line=>{if(y>275){pdf.addPage();y=20;}pdf.text(line,18,y);y+=size*.42+2;});};add(manual.title,18,true);add(manual.product||'',11);manual.sections.forEach(s=>{y+=5;add(s.title,14,true);(s.id===active?body:s.body).split('\n').forEach(t=>{if(t.trim())add(t,10);});(s.images||[]).forEach(img=>{try{const width=170,height=width*((img.height||800)/(img.width||1200));if(y+height>278){pdf.addPage();y=20;}const format=img.dataUrl.startsWith('data:image/png')?'PNG':'JPEG';pdf.addImage(img.dataUrl,format,20,y,width,height);y+=height+5;if(img.name)add(img.name,8,false);}catch(error){console.warn('Skipping image during PDF export',img.name,error);}});});pdf.setFontSize(8);pdf.text(manual.settings.footer||'Confidential',18,287);pdf.save((manual.title||'manual')+'.pdf');}catch(e){say('PDF export failed: '+e.message);}};
 const nav=(name,Icon)=><button className={'nav '+(page===name?'active':'')} onClick={()=>setPage(name)}><Icon size={18}/>{name}</button>;
 return <div className={`shell ${navOpen?'':'nav-hidden'}`}><aside className="side"><div className="brand"><BookOpen/><span><b>UM Studio</b><small>ENTERPRISE WORKSPACE</small></span></div><label>WORKSPACE</label>{nav('Dashboard',LayoutDashboard)}{nav('Projects',FolderKanban)}{nav('Manuals',FileText)}<div className="sidebottom"><div className="secure"><ShieldCheck/> Local prototype · browser storage</div><div className="user"><b>SJ</b><span>Workspace owner<small>Administrator · Prototype</small></span></div></div></aside>
 <main><header><div className="header-left"><button className="nav-toggle" type="button" title={navOpen?'Hide left navigation':'Show left navigation'} aria-label={navOpen?'Hide left navigation':'Show left navigation'} aria-expanded={navOpen} onClick={()=>setNavOpen(v=>!v)}>{navOpen?<PanelLeftClose size={18}/>:<PanelLeftOpen size={18}/>}<span>{navOpen?'Hide menu':'Show menu'}</span></button><span>Workspace　›　<b>{page==='Editor'?'Manual editor':page}</b></span></div><span className="userchip">SJ</span></header>
 {page==='Dashboard'&&<section className="content"><div className="hero"><div><small>DOCUMENTATION WORKSPACE</small><h1>Good morning, Surya</h1><p>Prepare, review and manage enterprise user manuals.</p></div><button className="primary" onClick={()=>setModal('project')}><Plus/> New project</button></div><div className="stats">{[['Projects',data.projects.length,FolderKanban],['Manuals',data.manuals.length,FileText],['Proofreading', 'Ready',SpellCheck],['ONLYOFFICE',ONLYOFFICE_URL?'Configured':'Setup required',Cloud]].map(([l,v,I])=><article><span>{l}<I size={17}/></span><b>{v}</b><small>Workspace status</small></article>)}</div><div className="banner"><Sparkles/><span><b>Review quality before publishing</b><small>Run proofreading and Microsoft writing-style checks from each manual.</small></span><button onClick={()=>setPage('Manuals')}>Open manuals</button></div></section>}
 {page==='Projects'&&<section className="content"><div className="hero"><div><small>WORKSPACE</small><h1>Projects</h1><p>Organise manuals by product or module.</p></div><button className="primary" onClick={()=>setModal('project')}><Plus/> New project</button></div><div className="list">{data.projects.filter(p=>p.name.toLowerCase().includes(query.toLowerCase())).map(p=><div onClick={()=>{setProjectId(p.id);setPage('Manuals')}}><FolderKanban/><b>{p.name}</b><small>{p.code} · {data.manuals.filter(m=>m.projectId===p.id).length} manuals</small><ChevronRight/></div>)}</div></section>}
 {page==='Manuals'&&<section className="content"><div className="hero"><div><small>{project?.code} · PROJECT</small><h1>{project?.name}</h1><p>Choose how you want to create a user manual.</p></div><button className="primary" onClick={()=>openCreateManual('scratch')}><Plus/> Create manual</button></div><div className="creation-methods">{creationMethods.map(({id,title,description,icon:Icon})=><button className="creation-method" key={id} onClick={()=>openCreateManual(id)}><span className="creation-icon"><Icon size={19}/></span><b>{title}</b><small>{description}</small><span className="creation-action">Choose method <ChevronRight size={14}/></span></button>)}</div><div className="manual-list-heading"><h2>Project manuals</h2><span>{data.manuals.filter(m=>m.projectId===projectId).length} manual(s)</span></div><div className="manualcards">{data.manuals.filter(m=>m.projectId===projectId).map(m=><article className="manualcard"><FileText/><div><b>{m.title}</b><small>{m.sections.length} sections · {m.sources.length} sources</small></div><span className="status">{m.status}</span><button className="open-manual" onClick={()=>{setManualId(m.id);setActive(m.sections[0]?.id||'');setBody(m.sections[0]?.body||'');setPage('Editor');}}>Open editor　›</button><button className="delete-manual" type="button" title={`Delete ${m.title}`} aria-label={`Delete ${m.title}`} onClick={()=>setDeleteTarget(m)}><Trash2 size={16}/><span>Delete</span></button></article>)}</div></section>}
 {page==='Editor'&&manual&&<section className="editor"><div className="edtop"><button onClick={()=>setPage('Manuals')}><ArrowLeft/> Manuals</button><span><b>{manual.title}</b><small>Draft · browser storage</small></span><button onClick={save}><Save/> Save</button><button onClick={runProofread}><ListChecks/> Proofread</button><button onClick={runMstp}><ShieldCheck/> MSTPv4 check</button><button onClick={openOnlyOffice}><ExternalLink/> ONLYOFFICE</button><button onClick={exportDocx}><Download/> DOCX</button><button onClick={exportPdf}><Download/> PDF</button><button onClick={()=>setSettings(!settings)}><Settings/> Settings</button></div><div className="edgrid"><aside className="outline"><b>Document outline</b>{manual.sections.map((s,i)=><button className={active===s.id?'sel':''} onClick={()=>choose(s)}>{i+1}.　{s.title}</button>)}<button onClick={addSection}><Plus/> Add section</button><div className="guide"><ShieldCheck/><b>Writing guide</b><small>Microsoft Manual of Style, Fourth Edition</small></div></aside><div className="paper"><div className="docheader"><span><b>{manual.title}</b><small>{manual.product}</small></span></div><div className="docbody"><small className="kicker">{project?.name?.toUpperCase()} · USER MANUAL</small><input className="sectiontitle" value={section?.title||''} onChange={e=>updateManual(manual.id,m=>({...m,sections:m.sections.map(s=>s.id===active?{...s,title:e.target.value}:s)}))}/><div className="formatbar"><label>Heading level <select value={section?.level||1} onChange={e=>updateManual(manual.id,m=>({...m,sections:m.sections.map(s=>s.id===active?{...s,level:Number(e.target.value)}:s)}))}><option value="1">Heading 1</option><option value="2">Heading 2</option><option value="3">Heading 3</option><option value="4">Heading 4</option></select></label><button onClick={()=>insertTextAtCaret('[STEP] Enter the procedure step here.')}>+ Step</button><button onClick={()=>insertTextAtCaret('[NOTE] Enter the note here.')}>+ Note</button><button onClick={()=>insertTextAtCaret('[WARNING] Enter the warning here.')}>+ Warning</button><button onClick={()=>insertTextAtCaret('[ALERT] Enter the alert here.')}>+ Alert</button><label className="image-upload-button"><ImageIcon size={14}/> Add image<input type="file" accept="image/*" multiple onChange={e=>{addImagesToSection(e.target.files);e.target.value='';}}/></label></div><p className="editorhint">Click where the screenshot should appear, then press Ctrl+V. You can also paste at a point between sentences or procedure steps.</p><div className="editor-drop-area"><div ref={editorRef} className="rich-editor" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Manual content editor" data-placeholder="Write manual content here..." onInput={e=>syncEditorState(e.currentTarget)} onKeyUp={rememberEditorSelection} onMouseUp={rememberEditorSelection} onFocus={rememberEditorSelection} onPaste={handleEditorPaste} onDragOver={e=>{if(Array.from(e.dataTransfer?.items||[]).some(item=>item.type.startsWith('image/')))e.preventDefault();}} onDrop={handleEditorDrop}></div></div><footer>{manual.settings.footer}</footer></div></div><aside className="assistant"><b>Quality and integrations</b><div><small>PROOFREADING</small><p>Rule-based grammar, clarity and terminology checks run locally. Optional server checks can extend these.</p><button onClick={runProofread}>Run proofreading</button><button onClick={runMstp}>Run MSTPv4 check</button></div><div><small>ONLYOFFICE</small><p>{ONLYOFFICE_URL?'Document Server URL configured in build.':'Document Server not configured.'}</p><button onClick={openOnlyOffice}>Open integration status</button></div><div><small>BACKEND</small><p>API: {API||'Not configured'}</p><button onClick={checkHealth}>Check backend</button><small>{serverHealth}</small></div></aside></div>{settings&&<div className="settingspanel"><div className="panelhead"><b>Document settings</b><button onClick={()=>setSettings(false)}><X/></button></div><label>Document title<input value={manual.title} onChange={e=>updateManual(manual.id,m=>({...m,title:e.target.value}))}/></label><label>Product / loan name<input value={manual.product} onChange={e=>updateManual(manual.id,m=>({...m,product:e.target.value}))}/></label><label>Footer<input value={manual.settings.footer} onChange={e=>updateManual(manual.id,m=>({...m,settings:{...m.settings,footer:e.target.value}}))}/></label></div>}</section>}
 </main>
 {modal==='project'&&<div className="overlay"><div className="dialog"><button className="close" onClick={()=>setModal('')}><X/></button><h2>Create project</h2><label>Project name<input value={pName} onChange={e=>setPName(e.target.value)}/></label><label>Project code<input value={pCode} onChange={e=>setPCode(e.target.value)}/></label><div className="actions"><button onClick={()=>setModal('')}>Cancel</button><button className="primary" onClick={createProject}>Create project</button></div></div></div>}
 {modal==='manual'&&<div className="overlay"><div className="dialog wide create-manual-dialog"><button className="close" onClick={()=>setModal('')}><X/></button><h2>Create user manual</h2><p>Select a creation method. All methods open the same manual workspace.</p><div className="method-picker">{creationMethods.map(({id,title,icon:Icon})=><button type="button" key={id} className={createMethod===id?'selected':''} onClick={()=>{setCreateMethod(id);setPicked([]);setInstructionText('');}}><Icon size={16}/><span>{title}</span></button>)}</div><label>Manual title<input value={mTitle} onChange={e=>setMTitle(e.target.value)} placeholder="e.g. Retail Housing Loan – User Manual"/></label><label>Product / loan name<input value={product} onChange={e=>setProduct(e.target.value)} placeholder="Product name"/></label>{['existing','srs','references','screenshots'].includes(createMethod)&&<label>{createMethod==='screenshots'?'Upload screenshots':createMethod==='srs'?'Upload SRS DOCX':createMethod==='references'?'Upload reference DOCX file(s)':'Upload existing manual DOCX'}<input type="file" multiple={createMethod==='references'||createMethod==='screenshots'} accept={createMethod==='screenshots'?'image/*':'.docx'} onChange={e=>setPicked(Array.from(e.target.files||[]))}/><small className="field-help">{picked.length?picked.map(f=>f.name).join(', '):createMethod==='screenshots'?'Select PNG, JPG or other image files. Files are registered as local references.':'DOCX is supported for text extraction. PDF and legacy DOC files are not supported by this importer yet.'}</small></label>}{createMethod==='instructions'&&<label>Authoring instructions<textarea value={instructionText} onChange={e=>setInstructionText(e.target.value)} placeholder="Describe the module, intended users, screens, workflows, fields and topics to document."/><small className="field-help">This creates an authoring brief in the workspace. AI content generation is not connected yet.</small></label>}{createMethod==='srs'&&<div className="method-notice">The SRS will be imported as reference content. It will not be automatically converted into a finished user manual.</div>}{createMethod==='screenshots'&&<div className="method-notice">Screenshot files are registered as references. Automatic OCR, image placement and screen-description generation are not connected yet.</div>}{createMethod==='instructions'&&<div className="method-notice">AI-assisted generation is not connected yet. Your instructions will be saved as an editable authoring brief.</div>}<div className="actions"><button onClick={()=>setModal('')}>Cancel</button><button className="primary" onClick={createManual}>Create workspace</button></div></div></div>}
 {proofOpen&&<div className="overlay"><div className="dialog wide quality-dialog"><button className="close" onClick={()=>setProofOpen(false)}><X/></button> <h2>{proofMode==='mstp'?'Microsoft writing-style check':'Proofreading results'}</h2> <p>{proofMode==='mstp'?'Microsoft Manual of Style, Fourth Edition (MSTPv4) · rule-based review':'Grammar-pattern, spelling-pattern, punctuation, clarity and consistency checks · rule-based review'}</p> <div className="quality-tabs"><button className={proofMode==='proofread'?'chosen':''} onClick={runProofread}>Proofread</button><button className={proofMode==='mstp'?'chosen':''} onClick={runMstp}>MSTPv4 check</button></div> {proofBusy?<p>Checking document…</p>:<><div className="quality-summary">{proofResults.length} finding(s) · {proofResults.filter(f=>f.severity==='error').length} errors · {proofResults.filter(f=>f.severity==='warning').length} warnings</div> {proofResults.length?proofResults.map(f=><div className="finding quality-finding"><div className="finding-head"><b>{f.ruleId||f.category} · {f.rule}</b><span className={'severity '+(f.severity||'review')}>{f.severity||'review'}</span></div><small>Paragraph {f.paragraph||'—'} · Confidence: {f.confidence||'review'}</small><p><b>Found:</b> {f.excerpt||'—'}</p><p><b>Suggested correction:</b> {f.suggestion}</p><small>{f.explanation}</small></div>):<p className="good"><CheckCircle2/> No issues detected by the enabled rule set. This does not certify full style compliance.</p>}</>} <div className="quality-disclaimer">Automated review is advisory. MSTPv4 checks cover selected editorial patterns, not every rule in the full style guide. Verify UI labels and product behaviour against approved sources. No document text is changed automatically.</div> <div className="actions"><button onClick={()=>runQualityCheck(proofMode)}><RefreshCw/> Recheck</button><button className="primary" onClick={()=>setProofOpen(false)}>Close</button></div></div></div>}
 {deleteTarget&&<div className="overlay" role="presentation"><div className="dialog delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-manual-title"><button className="close" onClick={()=>setDeleteTarget(null)} aria-label="Close confirmation"><X/></button><div className="delete-icon"><Trash2/></div><h2 id="delete-manual-title">Delete user manual?</h2><p>You are about to delete <b>{deleteTarget.title}</b> from this workspace.</p><p className="delete-note">This removes the manual and its sections from this browser's local storage. It cannot be undone from UM Studio. The original uploaded file on your computer is not deleted.</p><div className="actions"><button onClick={()=>setDeleteTarget(null)}>Cancel</button><button className="danger-button" onClick={confirmDeleteManual}><Trash2 size={15}/> Delete manual</button></div></div></div>}
 {onlyOpen&&<div className="overlay"><div className="dialog"><button className="close" onClick={()=>setOnlyOpen(false)}><X/></button><h2>ONLYOFFICE integration</h2><p>{onlyStatus}</p><div className="finding"><b>Deployment requirements</b><p>ONLYOFFICE Docs must run on a separate HTTPS server. UM Studio also needs a backend to provide authorised document URLs, issue/verify document tokens and receive save callbacks.</p></div>{ONLYOFFICE_URL&&<p>Configured server: <a href={ONLYOFFICE_URL} target="_blank" rel="noreferrer">{ONLYOFFICE_URL}</a></p>}<p><small>This GitHub Pages build cannot host the ONLYOFFICE Document Server or securely store its signing secret.</small></p><div className="actions"><button className="primary" onClick={()=>setOnlyOpen(false)}>Close</button></div></div></div>}
 {toast&&<div className="toast">{toast}</div>}</div>;
}
createRoot(document.getElementById('root')).render(<App/>);
