import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';

const app = express();
const port = Number(process.env.PORT || 8787);
app.use(cors({origin: process.env.ALLOWED_ORIGIN || 'http://localhost:5173'}));
app.use(express.json({limit:'10mb'}));
app.get('/api/health', (_req,res)=>res.json({ok:true,service:'um-studio-api',onlyofficeConfigured:Boolean(process.env.ONLYOFFICE_URL && process.env.ONLYOFFICE_DOCUMENT_URL && process.env.ONLYOFFICE_JWT_SECRET)}));

function findingsFor(text){
 const findings=[]; const add=(category,severity,rule,excerpt,suggestion,explanation)=>findings.push({category,severity,rule,excerpt,suggestion,explanation,source:'Backend rule check'});
 const repeated=text.match(/\b(\w+)\s+\1\b/i); if(repeated)add('Proofreading','error','Repeated word',repeated[0],'Remove the duplicated word.','The same word appears twice in succession.');
 const spacing=text.match(/\s+[,.!?;:]/); if(spacing)add('Proofreading','error','Space before punctuation',spacing[0],'Remove the space before punctuation.','Avoid a space before punctuation marks.');
 const vague=text.match(/\b(click here|please do the needful|kindly do the needful)\b/i); if(vague)add('MSTP style','suggestion','Vague instruction',vague[0],'Use a descriptive action or destination.','Write concise, user-focused instructions.');
 const filler=text.match(/\b(very|really|basically|actually)\b/i); if(filler)add('MSTP style','suggestion','Potential filler word',filler[0],'Remove it if it does not add meaning.','Prefer concise wording.');
 return findings;
}
app.post('/api/proofread',(req,res)=>{const text=String(req.body?.text||'');if(!text.trim())return res.status(400).json({error:'Text is required.',findings:[]});return res.json({findings:findingsFor(text),mode:'backend-rule-based',notice:'These checks are deterministic rules, not a full grammar engine or AI review.'});});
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
