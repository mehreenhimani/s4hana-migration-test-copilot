"use client";
import {useMemo,useState} from "react";
import {SAMPLE,analyse,generateRegression,explainFailure,parseCSV,normaliseRow,toCSV} from "../lib/analysis.js";
import {normaliseAdvice} from "../lib/advice.js";

const dl=(name,text,type="text/plain")=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click()};
export default function Page(){
 const [cases,setCases]=useState(SAMPLE);
 const [source,setSource]=useState("Sample S/4HANA migration data (fictional)");
 const [regression,setRegression]=useState([]);
 const [advice,setAdvice]=useState(null);
 const [busy,setBusy]=useState(false);
 const a=useMemo(()=>analyse(cases),[cases]);
 const failures=cases.filter(c=>["failed","blocked"].includes(c.status)).map(explainFailure);

 async function upload(e){
  const f=e.target.files[0]; if(!f)return;
  try{
   let rows=[];
   if(/\.xlsx?$/i.test(f.name)){const XLSX=await import("xlsx");const wb=XLSX.read(await f.arrayBuffer());
     rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]).map(normaliseRow);}
   else if(/\.json$/i.test(f.name)){const j=JSON.parse(await f.text());rows=(Array.isArray(j)?j:j.cases||[]).map(normaliseRow);}
   else rows=parseCSV(await f.text());
   if(!rows.length)throw new Error("No rows found");
   setCases(rows);setRegression([]);setAdvice(null);setSource(`Uploaded: ${f.name} (${rows.length} cases)`);
  }catch(err){alert("Could not read file: "+err.message)}
 }
 async function aiAdvice(){
  setBusy(true);
  const mock={mode:"mock",summary:`${a.verdict}. ${a.critFail} critical failures, ${a.gaps.length} uncovered critical processes, pass rate ${a.passRate}%.`,
   risks:[...a.gaps.map(g=>`Uncovered: ${g.module} ${g.process}`),...failures.slice(0,3).map(f=>f.rootCause)],
   nextSteps:["Fix critical failures and retest with evidence","Generate and execute regression pack for gaps","Re-run readiness gates before cutover board"]};
  try{const r=await fetch("/api/copilot",{method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({score:a.score,verdict:a.verdict,passRate:a.passRate,gaps:a.gaps,failures})});
   const j=await r.json(); setAdvice(j&&j.mode==="claude"?normaliseAdvice(j,mock):{...mock,note:j&&j.note});
  }catch{setAdvice(mock)} setBusy(false);
 }
 const report=`# S/4HANA Migration Test Copilot — Cutover Readiness\n\nScore: ${a.score}/100 — ${a.verdict}\nPass rate: ${a.passRate}% (${a.passed}/${a.executed} executed)\nCritical failures: ${a.critFail}\n\n## Gates\n${a.gates.map(g=>`- ${g.pass?"PASS":"FAIL"} ${g.name} (${g.detail})`).join("\n")}\n\n## Coverage gaps\n${[...a.gaps,...a.weak].map(g=>`- ${g.module} ${g.process}: ${g.reason}`).join("\n")||"- None"}\n\n## Failure triage\n${failures.map(f=>`- ${f.id} ${f.title}\n  Root cause: ${f.rootCause}\n  Next: ${f.nextStep}`).join("\n")}\n\nHonest note: analysis of uploaded/sample data only. No live SAP system integration.\n`;

 const safeAdvice=advice?normaliseAdvice(advice):null;
 return <main>
  <header className="hero">
   <div className="eyebrow">⬢ MIGRATION QA · CUTOVER INTELLIGENCE</div>
   <h1>S/4HANA Migration<br/><span>Test Copilot</span></h1>
   <p>Know if your S/4HANA migration is cutover-ready — before go-live weekend finds out. Coverage gaps, regression packs, failure root causes and a go / no-go score from your own test data.</p>
   <div className="cta">
    <label className="btn primary">Upload test cases<input type="file" accept=".csv,.json,.xlsx,.xls" hidden onChange={upload}/></label>
    <button className="btn" onClick={()=>{setCases(SAMPLE);setRegression([]);setSource("Sample S/4HANA migration data (fictional)")}}>Load sample data</button>
    <button className="btn" onClick={()=>dl("s4hana-sample-test-cases.csv",toCSV(SAMPLE),"text/csv")}>Download sample CSV</button>
   </div>
   <p className="src">{source} · CSV / Excel / JSON · columns: id, module, process, title, status, priority, defect</p>
  </header>

  <section className="grid kpis">
   <div className="card score"><small>CUTOVER READINESS</small><b>{a.score}<i>/100</i></b><span className={a.score>=85?"ok":a.score>=65?"warn":"bad"}>{a.verdict}</span></div>
   {[["Pass rate",a.passRate+"%"],["Passed",a.passed],["Failed",a.failed],["Blocked",a.blocked],["Not run",a.notRun],["Critical failures",a.critFail]].map(([k,v])=>
    <div className="card" key={k}><small>{k}</small><b>{v}</b></div>)}
  </section>

  <section className="grid two">
   <div className="card"><h2>Coverage by module</h2>
    {a.coverage.map(c=><div className="bar" key={c.module}><span>{c.module}</span>
     <div><i style={{width:c.pct+"%"}}/></div><em>{c.passed}/{c.total} passed</em></div>)}
    <h3>Coverage gaps — cutover-critical</h3>
    {[...a.gaps,...a.weak].length?[...a.gaps,...a.weak].map((g,i)=><p key={i} className="gap"><b>{g.module} · {g.process}</b><br/>{g.reason}</p>):<p className="ok">All critical processes covered and passing.</p>}
   </div>
   <div className="card"><h2>Cutover gates</h2>
    {a.gates.map(g=><p key={g.name} className="gate"><span className={g.pass?"pill ok":"pill bad"}>{g.pass?"PASS":"FAIL"}</span> {g.name} <em>{g.detail}</em></p>)}
    <button className="btn primary" disabled={busy} onClick={aiAdvice}>{busy?"Analysing…":"Ask AI copilot for risks & next steps"}</button>
    {safeAdvice&&<div className="advice"><small>{safeAdvice.mode==="claude"?"CLAUDE (YOUR KEY)":"MOCK AI — LABELLED"}{safeAdvice.note?" · "+safeAdvice.note:""}</small>
     {safeAdvice.summary&&<p>{safeAdvice.summary}</p>}{safeAdvice.risks.length>0&&<><b>Risks</b><ul>{safeAdvice.risks.map((r,i)=><li key={i}>{r}</li>)}</ul></>}
     {safeAdvice.nextSteps.length>0&&<><b>Next steps</b><ol>{safeAdvice.nextSteps.map((r,i)=><li key={i}>{r}</li>)}</ol></>}</div>}
   </div>
  </section>

  <section className="card"><h2>Failure triage — root cause & next step</h2>
   {failures.length?failures.map(f=><div className="fail" key={f.id}><b>{f.id} · {f.title}</b> <span className="pill bad">{f.severity}</span>
    <p><em>Defect:</em> {f.defect}</p><p><em>Likely root cause:</em> {f.rootCause}</p><p><em>Next step:</em> {f.nextStep}</p></div>)
    :<p className="ok">No failed or blocked tests.</p>}
  </section>

  <section className="card"><h2>Regression pack generator</h2>
   <p>Generates retest cases for every failure plus new cases for every coverage gap.</p>
   <button className="btn primary" onClick={()=>setRegression(generateRegression(cases,a))}>Generate regression cases</button>
   {regression.length>0&&<><p><b>{regression.length} cases generated</b></p>
    <div className="table"><table><thead><tr><th>ID</th><th>Module</th><th>Process</th><th>Test</th><th>Source</th></tr></thead>
    <tbody>{regression.map(r=><tr key={r.id}><td>{r.id}</td><td>{r.module}</td><td>{r.process}</td><td>{r.title}</td><td>{r.source}</td></tr>)}</tbody></table></div></>}
  </section>

  <section className="card"><h2>Downloads</h2><div className="cta">
   <button className="btn" onClick={()=>dl("cutover-readiness-report.md",report)}>Readiness report (.md)</button>
   <button className="btn" disabled={!regression.length} onClick={()=>dl("regression-pack.csv",toCSV(regression),"text/csv")}>Regression pack (.csv)</button>
   <button className="btn" onClick={()=>dl("analysis.json",JSON.stringify({analysis:a,failures,regression},null,2),"application/json")}>Full analysis (.json)</button>
  </div></section>

  <section className="grid two">
   <div className="card"><h2>How it works</h2><ol>
    <li>Upload test cases/results from Excel, CSV or JSON — or use sample data.</li>
    <li>Coverage is checked against 12 cutover-critical S/4HANA processes.</li>
    <li>Gaps and failures become a generated regression pack.</li>
    <li>Failures get root-cause hypotheses and next steps.</li>
    <li>Five gates produce a go / conditional / no-go readiness score.</li></ol></div>
   <div className="card"><h2>Architecture & honesty</h2>
    <p>Next.js app · deterministic analysis engine · optional Claude Haiku tool-use for advice (your key, server-side) · labelled mock AI without a key.</p>
    <p><b>No live SAP integration is claimed.</b> This copilot analyses exported test data; it does not connect to an S/4HANA system, Solution Manager or Cloud ALM yet — that is the roadmap.</p>
    <p><b>Pricing hypothesis:</b> €490 per migration readiness report · €149/month per programme. Not charging yet — validating with migration QA leads.</p></div>
  </section>
  <footer>S/4HANA Migration Test Copilot · portfolio product · sample data is fictional · human QA lead makes the final go/no-go call</footer>
 </main>;
}
