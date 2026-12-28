import { NextResponse } from "next/server";
import { normaliseAdvice, isUsableAdvice } from "../../../lib/advice.js";
export const runtime="nodejs";
// Optional Claude (Haiku) via tool-use. No key -> client uses labelled mock.
const TOOL={name:"migration_advice",description:"S/4HANA migration test advice",input_schema:{type:"object",properties:{
 summary:{type:"string"},risks:{type:"array",items:{type:"string"}},nextSteps:{type:"array",items:{type:"string"}}},
 required:["summary","risks","nextSteps"],additionalProperties:false}};
export async function POST(req){
 const key=process.env.ANTHROPIC_API_KEY;
 if(!key)return NextResponse.json({mode:"mock",note:"No ANTHROPIC_API_KEY — labelled mock advice used."});
 try{
  const body=await req.json();
  const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",
   headers:{"content-type":"application/json","x-api-key":key,"anthropic-version":"2023-06-01"},
   body:JSON.stringify({model:process.env.ANTHROPIC_MODEL||"claude-haiku-5-5",max_tokens:900,
    system:"You are an S/4HANA migration QA lead. Be specific, never invent SAP data beyond what is given.",
    tools:[TOOL],tool_choice:{type:"tool",name:"migration_advice"},
    messages:[{role:"user",content:`Analyse this S/4HANA migration test summary and give risks/next steps:\n${JSON.stringify(body).slice(0,6000)}`}]})});
  if(!res.ok)throw new Error(`Anthropic API ${res.status}`);
  const data=await res.json();
  const block=(data.content||[]).find(c=>c.type==="tool_use"&&c.name==="migration_advice");
  if(!block||!block.input||typeof block.input!=="object")throw new Error("No tool output");
  // Model output is not trusted to match the schema exactly: coerce
  // summary to a string and risks/nextSteps to arrays of strings.
  const advice=normaliseAdvice({...block.input,mode:"claude"});
  if(!isUsableAdvice(advice))throw new Error("Empty tool output");
  return NextResponse.json(advice);
 }catch(e){return NextResponse.json({mode:"mock",note:`Claude unavailable (${String(e.message).slice(0,100)}), labelled mock used.`})}
}
