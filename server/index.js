import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { runProofread, runMstpV4Check } from '../src/qualityChecks.js';

const app = express();
const port = Number(process.env.PORT || 8787);
app.use(cors({origin: process.env.ALLOWED_ORIGIN || 'http://localhost:5173'}));
app.use(express.json({limit:'10mb'}));
app.get('/api/health', (_req,res)=>res.json({ok:true,service:'um-studio-api',onlyofficeConfigured:Boolean(process.env.ONLYOFFICE_URL && process.env.ONLYOFFICE_DOCUMENT_URL && process.env.ONLYOFFICE_JWT_SECRET)}));

app.post('/api/proofread',async(req,res)=>{
 const text=String(req.body?.text||'');
 const language=String(req.body?.language||process.env.LANGUAGETOOL_LANGUAGE||'en-US');
 if(!text.trim()) return res.status(400).json({error:'Text is required.',findings:[]});
 const serviceUrl=process.env.LANGUAGETOOL_API_URL;
 if(!serviceUrl) return res.status(503).json({
  error:'A LanguageTool grammar service is not configured on the backend.',
  findings:runProofread(text),
  mode:'local-rules',
  notice:'Only local pattern checks ran. Configure LANGUAGETOOL_API_URL to a private or licensed LanguageTool server for full grammar checking.'
 });
 if(text.length>20000) return res.status(413).json({error:'Proofreading requests are limited to 20,000 characters. Check the document in smaller sections.',findings:[]});
 try{
  const endpoint=serviceUrl.replace(/\/+$/,'').endsWith('/check')?serviceUrl.replace(/\/+$/,''):serviceUrl.replace(/\/+$/,'')+'/v2/check';
  const form=new URLSearchParams({text,language});
  const upstream=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:form});
  if(!upstream.ok) throw new Error('LanguageTool returned HTTP '+upstream.status);
  const result=await upstream.json();
  const findings=(result.matches||[]).map(match=>{
   const offset=Number(match.offset||0), length=Number(match.length||0);
   const before=text.slice(0,offset);
   const paragraph=before.split(/\r?\n/).length;
   const excerpt=text.slice(offset,offset+length);
   const replacements=(match.replacements||[]).slice(0,3).map(x=>x.value).filter(Boolean);
   const category=match.rule?.category?.id||'LANGUAGE';
   const severity=/TYPO|GRAMMAR|PUNCTUATION/i.test(category)?'error':/STYLE|CASING|REDUNDANCY/i.test(category)?'suggestion':'warning';
   return {id:'lt-'+offset+'-'+(match.rule?.id||'rule'),category:'Grammar and spelling',severity,ruleId:match.rule?.id||'LANGUAGETOOL',rule:match.rule?.description||match.shortMessage||match.message||'Language issue',excerpt:excerpt||match.context?.text||'',suggestion:replacements.length?replacements.join(' / '):'Review the highlighted text.',explanation:match.message||'LanguageTool identified a possible language issue.',paragraph,confidence:'service',offset,length,source:'LanguageTool'};
  });
  return res.json({findings,mode:'languagetool',language:result.language?.name||language,notice:'Grammar and spelling findings returned by the configured LanguageTool service. Review every suggestion in context.'});
 }catch(error){
  return res.status(502).json({error:'The configured LanguageTool service could not be reached: '+error.message,findings:runProofread(text),mode:'local-rules',notice:'Only local pattern checks ran because the grammar service was unavailable.'});
 }
});
app.post('/api/mstp-v4-check',(req,res)=>{
 const text=String(req.body?.text||'');
 const sections=Array.isArray(req.body?.sections)?req.body.sections:[];
 if(!text.trim()) return res.status(400).json({error:'Text is required.',findings:[]});
 return res.json({findings:runMstpV4Check(text,sections),mode:'rule-based',notice:'These checks cover selected MSTPv4 patterns and do not certify full style-guide compliance.'});
});
app.post('/api/onlyoffice/config',(req,res)=>{
 const {manualId,title}=req.body||{};
 const {ONLYOFFICE_URL,ONLYOFFICE_DOCUMENT_URL,ONLYOFFICE_JWT_SECRET,PUBLIC_API_URL}=process.env;
 if(!ONLYOFFICE_URL||!ONLYOFFICE_DOCUMENT_URL||!ONLYOFFICE_JWT_SECRET||!PUBLIC_API_URL)return res.status(503).json({error:'Configure ONLYOFFICE_URL, ONLYOFFICE_DOCUMENT_URL, ONLYOFFICE_JWT_SECRET and PUBLIC_API_URL on the backend.'});
 const documentKey=String(manualId||'manual').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,40)+'-'+Date.now();
 const config={document:{fileType:'docx',key:documentKey,title:(title||'User manual')+'.docx',url:ONLYOFFICE_DOCUMENT_URL,permissions:{edit:true,download:true}},documentType:'word',editorConfig:{mode:'edit',callbackUrl:`${PUBLIC_API_URL.replace(/\/$/,'')}/api/onlyoffice/callback`,user:{id:'um-writer',name:'UM Studio Writer'}},height:'100%',width:'100%'};
 config.token=jwt.sign(config,ONLYOFFICE_JWT_SECRET,{expiresIn:'10m'});
 res.json({documentServerUrl:ONLYOFFICE_URL,config});
});
app.post('/api/onlyoffice/callback',(req,res)=>{
 // Production implementation must download and persist the saved document from body.url.
 // This endpoint is deliberately explicit rather than claiming that browser-local data is cloud-saved.
 const status=Number(req.body?.status||0);
 if(status===2||status===6) console.warn('ONLYOFFICE save callback received; persistence adapter is not configured.');
 res.json({error:0});
});
app.listen(port,()=>console.log(`UM Studio API listening on :${port}`));
