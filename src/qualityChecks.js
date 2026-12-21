const makeId = () => globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);

function add(findings, category, severity, ruleId, rule, excerpt, suggestion, explanation, paragraph, confidence = "high") {
  findings.push({ id: makeId(), category, severity, ruleId, rule, excerpt, suggestion, explanation, paragraph, confidence, status: "open" });
}
function paragraphsOf(text) {
  return String(text || "").split(/\r?\n/).map((text, i) => ({ text, paragraph: i + 1 })).filter(x => x.text.trim());
}

export function runProofread(text) {
  const findings = [];
  for (const p of paragraphsOf(text)) {
    const t = p.text.trim();
    let m;
    if ((m = t.match(/\b([A-Za-z]+)\s+\1\b/i))) add(findings,"Proofreading","error","PROOF-001","Repeated word",m[0],"Remove the duplicated word.","The same word appears twice consecutively.",p.paragraph);
    if ((m = t.match(/\s+[,.!?;:]/))) add(findings,"Proofreading","error","PROOF-002","Space before punctuation",m[0],"Remove the space before the punctuation mark.","Do not insert a space before punctuation marks.",p.paragraph);
    if ((m = t.match(/[,.!?;:]{2,}/))) add(findings,"Proofreading","warning","PROOF-003","Repeated punctuation",m[0],"Keep only the intended punctuation mark.","Repeated punctuation may be accidental; check the intended meaning.",p.paragraph);
    if ((m = t.match(/\s{2,}/))) add(findings,"Proofreading","suggestion","PROOF-004","Multiple consecutive spaces",m[0],"Use a single space unless the layout requires otherwise.","Multiple spaces can create inconsistent alignment.",p.paragraph);
    if ((m = t.match(/\b(teh|recieve|seperate|occured|definately|accomodate|begining|enviroment|untill|wich)\b/i))) add(findings,"Proofreading","error","PROOF-005","Possible spelling error",m[0],"Check the spelling and replace it with the intended word.","Limited common-misspelling dictionary; verify the correction in context.",p.paragraph);
    if ((m = t.match(/\b(very|really|basically|actually|quite|just)\b/i))) add(findings,"Proofreading","suggestion","PROOF-006","Potential filler word",m[0],"Remove the word if it does not add necessary meaning.","Concise wording is usually easier to scan. These words are not always incorrect.",p.paragraph,"medium");
    const words = t.split(/\s+/).length;
    if (words > 35 && /[.!?]$/.test(t)) add(findings,"Proofreading","suggestion","PROOF-007","Long sentence",t.slice(0,180)+(t.length>180?"…":""),"Consider splitting the sentence while preserving its meaning.","Long sentences can make instructions harder to follow.",p.paragraph,"medium");
    if ((m = t.match(/\b(click here|please do the needful|kindly do the needful)\b/i))) add(findings,"Proofreading","suggestion","PROOF-008","Vague instruction",m[0],"Name the action or destination explicitly.","Readers should understand the action without vague wording.",p.paragraph);
    if ((m = t.match(/\b(is|are|was|were)\s+\w+(?:ed|en)\b/i))) add(findings,"Proofreading","review","PROOF-009","Possible passive construction",m[0],"Consider active voice if the actor is important and known.","Passive voice can be appropriate; review rather than changing automatically.",p.paragraph,"medium");
    if ((m = t.match(/\b(a|an)\s+[aeiou][a-z]+\b/i)) && /\ba\s+[aeiou]/i.test(t)) add(findings,"Proofreading","review","PROOF-010","Article agreement",m[0],"Check whether the article should be “an”.","Use the spoken sound, not only the first letter; for example, “a user” is correct.",p.paragraph,"medium");

    if ((m = t.match(/\b(this|that|it|he|she|the system|the application|the customer)\s+are\b/i))) add(findings,"Proofreading","error","PROOF-011","Subject–verb agreement",m[0],m[1]+" is","A singular subject normally takes “is”, not “are”. Verify the subject and meaning before applying the correction.",p.paragraph);
    if ((m = t.match(/\b(these|those|they|we)\s+is\b/i))) add(findings,"Proofreading","error","PROOF-012","Subject–verb agreement",m[0],m[1]+" are","A plural subject normally takes “are”, not “is”.",p.paragraph);
    if ((m = t.match(/\b(he|she|it|the system|the application|the customer)\s+(do|have)\b/i))) add(findings,"Proofreading","error","PROOF-013","Subject–verb agreement",m[0],m[1]+" "+(m[2].toLowerCase()==="do"?"does":"has"),"A singular third-person subject normally uses “does” or “has”. Review the sentence in context.",p.paragraph);
    if ((m = t.match(/\b(did not|does not|do not)\s+([a-z]+(?:ed|s))\b/i))) add(findings,"Proofreading","warning","PROOF-014","Verb form after auxiliary",m[0],m[1]+" "+m[2].replace(/(?:ed|s)$/i,""),"After “do”, “does” or “did”, use the base form of the verb.",p.paragraph);
    if ((m = t.match(/\b(a)\s+(apple|application|error|image|option|account|entry|update)\b/i))) add(findings,"Proofreading","warning","PROOF-015","Article usage",m[0],"an "+m[2],"Use “an” before a vowel sound. Check proper nouns and abbreviations separately.",p.paragraph);
    if ((m = t.match(/\b(an)\s+(user|unit|university|unique|one)\b/i))) add(findings,"Proofreading","warning","PROOF-016","Article usage",m[0],"a "+m[2],"Use “a” before a consonant sound, as in “a user”.",p.paragraph);
    if ((m = t.match(/\b(could|should|would|might|must)\s+of\b/i))) add(findings,"Proofreading","error","PROOF-017","Incorrect modal verb phrase",m[0],m[1]+" have","Use the auxiliary “have”, not “of”, after a modal verb.",p.paragraph);
    if ((m = t.match(/\b(he|she|it|the system|the application)\s+(go|show|display|provide|allow|save|open|close|submit)\b/i))) add(findings,"Proofreading","warning","PROOF-018","Possible third-person verb form",m[0],m[1]+" "+m[2]+"s","A singular third-person subject usually takes an -s verb form in the present tense. Check whether the sentence is in the present tense.",p.paragraph,"medium");
    if ((m = t.match(/\b(more better|more easier|most fastest|most easiest)\b/i))) add(findings,"Proofreading","error","PROOF-019","Double comparative or superlative",m[0],"Use either the comparative form or “more”, not both.","Avoid combining “more” with an -er form or “most” with an -est form.",p.paragraph);

  }
  const all = String(text || "");
  if (!all.trim()) add(findings,"Proofreading","error","PROOF-000","No content to review","","Add document content before running proofreading.","The check received an empty document.",1);
  return findings;
}

export function runMstpV4Check(text, sections = []) {
  const findings = [];
  const ps = paragraphsOf(text);
  for (const p of ps) {
    const t = p.text.trim();
    let m;
    if ((m = t.match(/\b(click here|please do the needful|kindly do the needful)\b/i))) add(findings,"MSTPv4","warning","MSTP-001","Vague or non-descriptive instruction",m[0],"Use a descriptive action, such as “Select Details to view the information.”","Use clear, concise, user-focused wording.",p.paragraph);
    if ((m = t.match(/\b(very|really|basically|actually|obviously)\b/i))) add(findings,"MSTPv4","suggestion","MSTP-002","Potentially unnecessary wording",m[0],"Remove the word if it does not add meaning.","Prefer concise wording; context may justify retaining it.",p.paragraph,"medium");
    if ((m = t.match(/\b(the system shall display the)\b/i))) add(findings,"MSTPv4","review","MSTP-003","Repetitive system-centred phrasing",m[0],"Describe the user-visible information or task directly where appropriate.","Preserve formal requirement language where the section is explicitly requirements content.",p.paragraph,"medium");
    if (/^\s*(?:\d+[.)]|Step\s+\d+)\s+/i.test(t) && !/[.!?]$/.test(t)) add(findings,"MSTPv4","suggestion","MSTP-004","Procedure-step punctuation",t,"End a complete procedural sentence with a period.","Use consistent punctuation for complete procedural sentences.",p.paragraph);
    if (/^\s*[A-Z][A-Z\s]{5,}$/.test(t) && t.length < 80) add(findings,"MSTPv4","review","MSTP-006","All-uppercase heading",t,"Use sentence-style capitalization unless this is an official name or UI label.","Verify official product and interface names before changing capitalization.",p.paragraph,"medium");
    if ((m = t.match(/\b(?:click|select|choose)\s+(?:the\s+)?([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3})\b/))) add(findings,"MSTPv4","review","MSTP-007","UI label needs verification",m[0],"Verify that the control name and capitalization match the application.","Automated text review cannot inspect the actual application UI.",p.paragraph,"low");
    if (/^\s*[-•]\s+/.test(t) && !/[.!?]$/.test(t)) add(findings,"MSTPv4","review","MSTP-008","Bullet punctuation consistency",t,"Check punctuation consistency across the list.","Use parallel structure and consistent punctuation.",p.paragraph,"medium");
  }
  sections.forEach((section, index) => {
    const title = String(section.title || "").trim();
    if (/^[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,}$/.test(title) && !/\b(?:API|UI|URL|PDF|DOCX|SRS|MSME|PSB|CERSAI)\b/.test(title)) {
      add(findings,"MSTPv4","review","MSTP-011","Heading may use title-style capitalization",title,"Consider sentence-style capitalization, while preserving official product names and UI labels.","The Fourth Edition generally uses sentence-style capitalization for headings. Confirm that the heading is not an exact screen or control name.",index+1,"medium");
    }
  });
  for (const p of ps) {
    const t = p.text.trim();
    const step = t.match(/^\s*(?:\\d+[.)]|Step\s+\\d+)\s+(.+)$/i);
    if (step && /^(?:the user|the system|after|when|once|if|before|while)\b/i.test(step[1])) {
      add(findings,"MSTPv4","review","MSTP-012","Procedure step may not begin with a direct action",t,"Consider beginning with an imperative verb and moving prerequisite or conditional information into a separate introductory sentence.","Task-oriented procedures are easier to follow when each step states a clear action. This is a review prompt, not an automatic error.",p.paragraph,"medium");
    }
  }
  for (let i=1;i<sections.length;i++) {
    const prev=Number(sections[i-1].level||1), cur=Number(sections[i].level||1);
    if (cur > prev + 1) add(findings,"MSTPv4","warning","MSTP-010","Heading-level sequence skips a level",sections[i].title||"","Review the heading hierarchy and use the next appropriate level.","A heading hierarchy should not normally jump over a level.",i+1);
  }
  if (!paragraphsOf(text).length) add(findings,"MSTPv4","review","MSTP-000","No content available for style review","","Add document content before running MSTPv4 checks.","The check received an empty document.",1);
  return findings;
}

export function runAllQualityChecks(text, sections = []) {
  return [...runProofread(text), ...runMstpV4Check(text, sections)];
}
