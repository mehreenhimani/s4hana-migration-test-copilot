// S/4HANA Migration Test Copilot — deterministic analysis core.
// No SAP system integration: works on uploaded/sample test data only.

export const MODULES = ["FI","CO","MM","SD","PP","QM","EWM","HCM"];
export const CRITICAL_PROCESSES = [
  {module:"FI",process:"Period-end closing"},{module:"FI",process:"Vendor payment run"},
  {module:"CO",process:"Cost centre settlement"},{module:"MM",process:"Purchase-to-pay"},
  {module:"MM",process:"Goods receipt & invoice verification"},{module:"SD",process:"Order-to-cash"},
  {module:"SD",process:"Billing & revenue recognition"},{module:"PP",process:"MRP run"},
  {module:"PP",process:"Production order confirmation"},{module:"QM",process:"Quality inspection lot"},
  {module:"EWM",process:"Warehouse outbound delivery"},{module:"HCM",process:"Payroll posting to FI"},
];

const mk=(id,module,process,title,status,priority,defect="")=>({id,module,process,title,status,priority,defect,owner:"QA Lead"});
export const SAMPLE = [
 mk("TC-001","FI","Period-end closing","Close Dec period, balances reconcile ECC vs S/4HANA","passed","critical"),
 mk("TC-002","FI","Vendor payment run","F110 payment run with SEPA file generation","failed","critical","Payment file rejected: IBAN format error in migrated vendor master"),
 mk("TC-003","FI","Vendor payment run","Duplicate payment check blocks second run","passed","high"),
 mk("TC-004","CO","Cost centre settlement","Settlement cycle posts to FI without variance","blocked","high","Blocked: CO period not open in test client"),
 mk("TC-005","MM","Purchase-to-pay","PR to PO to GR end-to-end with release strategy","passed","critical"),
 mk("TC-006","MM","Goods receipt & invoice verification","MIRO invoice with price variance tolerance","failed","high","Tolerance key BD not migrated, posting blocked"),
 mk("TC-007","SD","Order-to-cash","Sales order, delivery, PGI, billing happy path","passed","critical"),
 mk("TC-008","SD","Order-to-cash","Credit block release by authorised role only","passed","high"),
 mk("TC-009","SD","Billing & revenue recognition","Revenue posts to correct GL account (new account determination)","failed","critical","Revenue posted to legacy GL account, account determination table not converted"),
 mk("TC-010","PP","MRP run","MRP Live run completes within batch window","passed","high"),
 mk("TC-011","PP","Production order confirmation","Backflush confirmation updates stock and CO","not-run","high"),
 mk("TC-012","QM","Quality inspection lot","Inspection lot auto-created on goods receipt","passed","medium"),
 mk("TC-013","EWM","Warehouse outbound delivery","Wave picking and loading confirmation","not-run","critical"),
 mk("TC-014","FI","Period-end closing","Asset depreciation run AFAB posts correctly","passed","high"),
 mk("TC-015","MM","Purchase-to-pay","Intercompany PO with STO delivery","passed","medium"),
 mk("TC-016","SD","Order-to-cash","Output determination sends invoice PDF via email","blocked","medium","Blocked: SMTP relay not configured in QA system"),
 mk("TC-017","CO","Cost centre settlement","Internal order settlement to asset under construction","not-run","medium"),
 mk("TC-018","FI","Vendor payment run","Payment run excludes blocked vendors","passed","medium"),
];

export function normaliseRow(r,i){
  const g=(...ks)=>{for(const k of ks){const v=r[k]??r[k.toLowerCase()]??r[k.toUpperCase()];if(v!==undefined&&v!=="")return String(v).trim()}return ""};
  let status=g("status","result","Status","Result").toLowerCase();
  if(/pass|ok|success/.test(status))status="passed";else if(/fail|error/.test(status))status="failed";
  else if(/block/.test(status))status="blocked";else status="not-run";
  let priority=g("priority","Priority").toLowerCase(); if(!["critical","high","medium","low"].includes(priority))priority="medium";
  return {id:g("id","ID","testId","Test ID")||`TC-${String(i+1).padStart(3,"0")}`,
    module:(g("module","Module")||"FI").toUpperCase(),process:g("process","Process")||"General",
    title:g("title","Title","testCase","Test Case","name")||"Untitled test",status,priority,
    defect:g("defect","Defect","error","Error","notes","Notes"),owner:g("owner","Owner")||"QA Lead"};
}

export function parseCSV(text){
  const lines=text.trim().split(/\r?\n/).filter(Boolean); if(lines.length<2)return[];
  const delim=lines[0].includes(";")&&!lines[0].includes(",")?";":",";
  const split=l=>{const out=[];let cur="",q=false;for(const c of l){if(c==='"')q=!q;else if(c===delim&&!q){out.push(cur);cur=""}else cur+=c}out.push(cur);return out.map(s=>s.trim().replace(/^"|"$/g,""))};
  const head=split(lines[0]);
  return lines.slice(1).map((l,i)=>{const v=split(l);const o={};head.forEach((h,j)=>o[h]=v[j]||"");return normaliseRow(o,i)});
}

export function analyse(cases){
  const total=cases.length, by=s=>cases.filter(c=>c.status===s).length;
  const passed=by("passed"),failed=by("failed"),blocked=by("blocked"),notRun=by("not-run");
  const executed=passed+failed, passRate=executed?Math.round(passed/executed*100):0;
  const coverage=MODULES.map(m=>{const cs=cases.filter(c=>c.module===m);
    return {module:m,total:cs.length,passed:cs.filter(c=>c.status==="passed").length,
      failed:cs.filter(c=>c.status==="failed").length,
      pct:cs.length?Math.round(cs.filter(c=>c.status==="passed").length/cs.length*100):0}});
  const covered=new Set(cases.map(c=>`${c.module}|${c.process.toLowerCase()}`));
  const gaps=CRITICAL_PROCESSES.filter(p=>!covered.has(`${p.module}|${p.process.toLowerCase()}`))
    .map(p=>({...p,severity:"critical",reason:"No test case covers this cutover-critical process"}));
  const weak=CRITICAL_PROCESSES.filter(p=>{const cs=cases.filter(c=>c.module===p.module&&c.process.toLowerCase()===p.process.toLowerCase());
    return cs.length&&!cs.some(c=>c.status==="passed")}).map(p=>({...p,severity:"high",reason:"Tests exist but none passing yet"}));
  const critFail=cases.filter(c=>c.priority==="critical"&&c.status==="failed").length;
  const critOpen=cases.filter(c=>c.priority==="critical"&&c.status!=="passed").length;
  let score=Math.round(passRate*0.45 + (total?passed/total*100:0)*0.25 + (1-gaps.length/CRITICAL_PROCESSES.length)*20 + (critFail?0:10) - blocked*1.5);
  score=Math.max(0,Math.min(100,score));
  const gates=[
    {name:"No critical failures open",pass:critFail===0,detail:`${critFail} critical failed`},
    {name:"Critical processes covered",pass:gaps.length===0,detail:`${gaps.length} uncovered`},
    {name:"Pass rate ≥ 90%",pass:passRate>=90,detail:`${passRate}% of executed`},
    {name:"No blocked critical/high tests",pass:!cases.some(c=>c.status==="blocked"&&["critical","high"].includes(c.priority)),detail:`${blocked} blocked total`},
    {name:"Execution ≥ 90% complete",pass:total&&executed/total>=0.9,detail:`${executed}/${total} executed`},
  ];
  const verdict=score>=85&&gates.every(g=>g.pass)?"GO":score>=65?"CONDITIONAL GO — fix blockers first":"NO-GO — not cutover ready";
  return {total,passed,failed,blocked,notRun,executed,passRate,coverage,gaps,weak,critFail,critOpen,score,gates,verdict};
}

const TEMPLATES={
 "Payroll posting to FI":["Run payroll simulation and post results to FI, verify symbolic accounts map to migrated GL accounts","Negative: payroll posting with locked FI period fails gracefully with clear error"],
 "Warehouse outbound delivery":["Create outbound delivery, wave pick, confirm loading and PGI in EWM","Negative: short pick creates exception and blocks PGI until resolved"],
 "Production order confirmation":["Confirm production order with backflush, verify component stock and CO actuals","Negative: confirmation with missing batch is rejected with traceable message"],
};
export function generateRegression(cases,a){
  const out=[];let n=1;
  for(const g of [...a.gaps,...a.weak]){
    const ts=TEMPLATES[g.process]||[`End-to-end ${g.process} in S/4HANA matches ECC baseline output`,`Negative/boundary case for ${g.process}: invalid master data is rejected safely`];
    for(const t of ts)out.push({id:`REG-${String(n++).padStart(3,"0")}`,module:g.module,process:g.process,title:t,status:"not-run",priority:"critical",defect:"",owner:"QA Lead",source:g.severity==="critical"?"coverage gap":"no passing test"});
  }
  for(const c of cases.filter(c=>c.status==="failed"))
    out.push({id:`REG-${String(n++).padStart(3,"0")}`,module:c.module,process:c.process,title:`Retest after fix: ${c.title}`,status:"not-run",priority:c.priority,defect:"",owner:c.owner,source:`failed ${c.id}`});
  return out;
}

export function explainFailure(c){
  const d=(c.defect||"").toLowerCase();let root="Likely configuration or master-data conversion gap from ECC to S/4HANA.",next="Reproduce in QA client, compare ECC vs S/4HANA config/data, fix, retest with evidence.";
  if(/iban|vendor master|master data/.test(d)){root="Migrated business-partner/vendor master data is incomplete or invalid after CVI conversion.";next="Validate BP master data (IBAN, payment details) for migrated vendors, correct via mass maintenance, rerun payment proposal."}
  else if(/tolerance|not migrated|config/.test(d)){root="Customising object was not transported/converted during migration.";next="Compare tolerance keys in ECC vs S/4HANA, transport missing customising, retest invoice posting."}
  else if(/gl account|account determination/.test(d)){root="Account determination still points to legacy GL accounts after chart-of-accounts conversion.";next="Review VKOA/account determination mapping to new GL accounts, correct, reverse wrong posting, retest billing."}
  else if(/period not open|blocked/.test(d)){root="Test environment readiness issue, not necessarily a product defect.";next="Open CO/FI periods in QA client, document environment checklist, unblock and execute."}
  else if(/smtp|relay/.test(d)){root="Infrastructure integration not configured in QA landscape.";next="Configure SMTP relay (SCOT), send test output, then execute output determination test."}
  return {id:c.id,title:c.title,defect:c.defect||"No defect text provided",rootCause:root,nextStep:next,severity:c.priority};
}
export const toCSV=rows=>{const h=Object.keys(rows[0]||{id:""});return [h.join(","),...rows.map(r=>h.map(k=>`"${String(r[k]??"").replace(/"/g,'""')}"`).join(","))].join("\n")};
