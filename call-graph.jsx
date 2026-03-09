import { useState, useEffect, useRef, useCallback } from "react";

const NODE_W = 200;
const NODE_H = 64;

const NODE_DETAILS = {
  A: { description:"Entry point of the workflow. Accepts a brand name and an array of natural-language queries to run.", config:`{\n  "brand": "Quick Stow Storage",\n  "queries": [\n    "Best secure storage near KY",\n    "Affordable self-storage Mt. Sterling"\n  ]\n}`, tool:"n8n Manual Trigger / Webhook" },
  B: { description:"Splits the query array so each query becomes an individual workflow item, enabling parallel execution.", config:`// Splits array into\n// individual items:\n// query[0], query[1], ...`, tool:"n8n Split In Batches" },
  C: { description:"Calls OpenAI Responses API with web_search tool enabled to retrieve live AI-generated answers with citations.", config:`model: gpt-4o\ntools: [web_search]\nquery: <each query>`, tool:"OpenAI Responses API" },
  D: { description:"Parses the raw OpenAI response — extracts the answer text, source URLs, and annotation metadata.", config:`output:\n  text: string\n  sources: URL[]\n  annotations: object[]`, tool:"n8n Code Node" },
  E: { description:"LLM prompt that reads the AI response and extracts every brand mentioned, recording ordinal position.", config:`model: OpenRouter → any\nprompt: "List all brands\nmentioned and their\nordinal position."`, tool:"OpenRouter LLM" },
  F: { description:"LLM that writes a strategic competitor gap analysis — explaining why competitors rank above the target brand.", config:`model: Gemini Flash\nprompt: "Why do these\ncompetitors outrank\n{brand}? Be specific."`, tool:"OpenRouter → Gemini Flash" },
  G: { description:"Passes the raw answer text through unchanged to the Merge node to be logged alongside structured data.", config:`// Passthrough\noutput: raw_text`, tool:"n8n Set Node" },
  H: { description:"Carries the brand name and original query string forward from the Split node to the Merge node.", config:`output:\n  brand: string\n  query: string`, tool:"n8n Set Node" },
  I: { description:"Waits for all 4 upstream branches to complete, then combines their outputs into a single unified object.", config:`inputs:\n  - Brand Extractor\n  - Competitor Analysis\n  - Raw Text\n  - Metadata`, tool:"n8n Merge Node" },
  J: { description:"Computes the visibility score, formats all fields, and stamps the row with today's date for logging.", config:`score = (N - P + 1) × (100/N)\nfields: date, brand,\nquery, score, position,\ntotal_brands, analysis`, tool:"n8n Code Node" },
  K: { description:"Appends a new row to the Results tab with all visibility metrics, brand positions, and competitor analysis.", config:`sheet: Results\ncols: Date, Brand,\nQuery, Score, Position,\nBrands, Analysis, Sources`, tool:"Google Sheets (OAuth2)" },
  L: { description:"Extracts each URL from the annotation objects returned by OpenAI's web search citations.", config:`input: annotations[]\noutput: { url, title }[]`, tool:"n8n Code Node" },
  M: { description:"LLM classifies each URL by source type (news, directory, review site, competitor) and topical category.", config:`model: GPT-4o-mini\nprompt: "Classify this URL\nby source type and\ntopical category."`, tool:"OpenRouter → GPT-4o-mini" },
  N: { description:"Appends classified URLs to the Topical tab for source authority mapping and citation analysis.", config:`sheet: Topical\ncols: Brand, Query,\nURL, Title,\nSource Type, Category`, tool:"Google Sheets (OAuth2)" },
};

const INITIAL_NODES = [
  { id:"A", label:"Trigger",                sub:"Brand + Query Array",         type:"trigger",  icon:"▶", color:"#22c55e", bg:"#031a0e", x:390, y:55  },
  { id:"B", label:"Split Out",              sub:"One item per query",           type:"transform",icon:"⇣", color:"#38bdf8", bg:"#061626", x:390, y:175 },
  { id:"C", label:"OpenAI Web Search",      sub:"Live results per query",       type:"api",      icon:"⬡", color:"#a78bfa", bg:"#1a0a38", x:390, y:305 },
  { id:"D", label:"Extract Text + Sources", sub:"Parse API response",           type:"transform",icon:"⊕", color:"#38bdf8", bg:"#061626", x:390, y:435 },
  { id:"E", label:"Brand Mention Extractor",sub:"LLM: brands + position",       type:"llm",      icon:"◎", color:"#f59e0b", bg:"#1a0f00", x:140, y:565 },
  { id:"F", label:"Competitor Analysis",    sub:"LLM: strategic narrative",     type:"llm",      icon:"◎", color:"#f59e0b", bg:"#1a0f00", x:390, y:565 },
  { id:"G", label:"Raw Text",              sub:"Passthrough to Merge",          type:"data",     icon:"≡", color:"#94a3b8", bg:"#0a1020", x:630, y:565 },
  { id:"H", label:"Brand & Query Metadata",sub:"Passthrough to Merge",          type:"data",     icon:"◈", color:"#94a3b8", bg:"#0a1020", x:710, y:305 },
  { id:"I", label:"Merge Node",            sub:"4 inputs combined",             type:"merge",    icon:"⋈", color:"#ec4899", bg:"#1a0010", x:390, y:710 },
  { id:"J", label:"Combine + Add Date",    sub:"Clean unified row",             type:"transform",icon:"⊞", color:"#38bdf8", bg:"#061626", x:390, y:840 },
  { id:"K", label:"Sheets — Results",      sub:"Visibility scores + mentions",  type:"output",   icon:"▦", color:"#34d399", bg:"#031a0e", x:200, y:970 },
  { id:"L", label:"URL Extractor",         sub:"Annotations + Sources",         type:"transform",icon:"⛓", color:"#38bdf8", bg:"#061626", x:580, y:970 },
  { id:"M", label:"URL Categorizer",       sub:"LLM: classifies each source",   type:"llm",      icon:"◎", color:"#f59e0b", bg:"#1a0f00", x:580, y:1100},
  { id:"N", label:"Sheets — Topical",      sub:"Source authority mapping",      type:"output",   icon:"▦", color:"#34d399", bg:"#031a0e", x:580, y:1230},
];

const EDGES = [
  {from:"A",to:"B"},{from:"B",to:"C"},{from:"B",to:"H"},
  {from:"C",to:"D"},{from:"D",to:"E"},{from:"D",to:"F"},
  {from:"D",to:"G"},{from:"E",to:"I"},{from:"F",to:"I"},
  {from:"G",to:"I"},{from:"H",to:"I"},{from:"I",to:"J"},
  {from:"J",to:"K"},{from:"J",to:"L"},{from:"L",to:"M"},{from:"M",to:"N"},
];

const SIM_STEPS=[["A"],["B"],["C"],["H"],["D"],["E","F","G"],["I"],["J"],["K","L"],["M"],["N"]];

const TYPE_META={
  trigger:  {label:"TRIGGER",   dot:"#22c55e"},
  transform:{label:"TRANSFORM", dot:"#38bdf8"},
  api:      {label:"API CALL",  dot:"#a78bfa"},
  llm:      {label:"LLM NODE",  dot:"#f59e0b"},
  data:     {label:"DATA",      dot:"#94a3b8"},
  merge:    {label:"MERGE",     dot:"#ec4899"},
  output:   {label:"OUTPUT",    dot:"#34d399"},
};

function buildPath(fId,tId,nMap){
  const f=nMap[fId],t=nMap[tId];
  const fx=f.x, fy=f.y+NODE_H/2, tx=t.x, ty=t.y-NODE_H/2;
  if(fId==="B"&&tId==="H") return `M ${fx+NODE_W/2} ${fy} C ${fx+170} ${fy} ${tx+NODE_W/2} ${ty-30} ${tx+NODE_W/2} ${ty}`;
  if(fId==="H"&&tId==="I") return `M ${tx+NODE_W/2} ${fy} C ${tx+NODE_W/2+90} ${fy+80} ${t.x+NODE_W/2+90} ${ty-60} ${t.x+NODE_W/2} ${ty}`;
  const cy=(fy+ty)/2;
  return `M ${fx} ${fy} C ${fx} ${cy} ${tx} ${cy} ${tx} ${ty}`;
}

// Animated packet traveling along a path
function Packet({pathD,color}){
  const [progress,setProgress]=useState(0);
  const rafRef=useRef(null);
  const startRef=useRef(null);
  const pathRef=useRef(null);
  const dur=900;

  useEffect(()=>{
    const run=(ts)=>{
      if(!startRef.current) startRef.current=ts;
      const p=Math.min((ts-startRef.current)/dur,1);
      setProgress(p);
      if(p<1) rafRef.current=requestAnimationFrame(run);
    };
    rafRef.current=requestAnimationFrame(run);
    return()=>cancelAnimationFrame(rafRef.current);
  },[]);

  const [pt,setPt]=useState(null);
  useEffect(()=>{
    if(!pathRef.current) return;
    try{
      const len=pathRef.current.getTotalLength();
      const p=pathRef.current.getPointAtLength(progress*len);
      setPt(p);
    }catch(e){}
  },[progress]);

  return(
    <g>
      <path ref={pathRef} d={pathD} fill="none" stroke="none"/>
      {pt&&progress<1&&(
        <g>
          <circle cx={pt.x} cy={pt.y} r={7} fill={color} opacity={.15}/>
          <circle cx={pt.x} cy={pt.y} r={4} fill={color} opacity={.9} style={{filter:`drop-shadow(0 0 8px ${color})`}}/>
        </g>
      )}
    </g>
  );
}

export default function App(){
  const [nodes,setNodes]=useState(INITIAL_NODES);
  const nMap=Object.fromEntries(nodes.map(n=>[n.id,n]));

  const [selected,setSelected]=useState(null);
  const [hovered,setHovered]=useState(null);
  const [zoom,setZoom]=useState(0.68);
  const [pan,setPan]=useState({x:30,y:20});

  const [simStep,setSimStep]=useState(-1);
  const [simRunning,setSimRunning]=useState(false);
  const [completed,setCompleted]=useState(new Set());
  const [packets,setPackets]=useState([]);
  const simTimers=useRef([]);

  const draggingNode=useRef(null);
  const dragOff=useRef({x:0,y:0});
  const panningCanvas=useRef(false);
  const lastMouse=useRef({x:0,y:0});

  const clearTimers=()=>{simTimers.current.forEach(clearTimeout);simTimers.current=[];};

  const resetSim=useCallback(()=>{
    clearTimers();
    setSimRunning(false);
    setSimStep(-1);
    setCompleted(new Set());
    setPackets([]);
  },[]);

  const runSimulation=useCallback(()=>{
    resetSim();
    setSimRunning(true);
    let delay=0;
    SIM_STEPS.forEach((stepIds,stepIdx)=>{
      const t1=setTimeout(()=>{
        setSimStep(stepIdx);
        // spawn packets for edges leading into this step
        setCompleted(prev=>{
          const newPackets=[];
          EDGES.forEach(e=>{
            if(stepIds.includes(e.to)&&prev.has(e.from)){
              const pathD=buildPath(e.from,e.to,Object.fromEntries(INITIAL_NODES.map(n=>[n.id,n])));
              newPackets.push({id:`${e.from}-${e.to}-${stepIdx}-${Math.random()}`,pathD,color:nMap[e.from]?.color||"#38bdf8"});
            }
          });
          if(newPackets.length) setPackets(p=>[...p,...newPackets]);
          return prev;
        });
      },delay);
      simTimers.current.push(t1);
      delay+=300;
      const t2=setTimeout(()=>{
        setCompleted(prev=>new Set([...prev,...stepIds]));
        setPackets(p=>p); // keep existing, they'll expire by animation
      },delay+700);
      simTimers.current.push(t2);
      delay+=800;
    });
    const tEnd=setTimeout(()=>setSimRunning(false),delay+200);
    simTimers.current.push(tEnd);
  },[nMap,resetSim]);

  useEffect(()=>()=>clearTimers(),[]);

  // Expire packets after animation
  useEffect(()=>{
    if(packets.length===0) return;
    const t=setTimeout(()=>setPackets(p=>p.slice(-20)),1200);
    return()=>clearTimeout(t);
  },[packets]);

  const handleWheel=(e)=>{
    e.preventDefault();
    setZoom(z=>Math.max(.25,Math.min(3,z*(e.deltaY>0?.9:1.1))));
  };

  const onMouseDown=(e)=>{
    if(e.target.closest(".node-g")) return;
    panningCanvas.current=true;
    lastMouse.current={x:e.clientX,y:e.clientY};
  };
  const onMouseMove=(e)=>{
    if(draggingNode.current){
      const wx=(e.clientX-pan.x)/zoom-dragOff.current.x;
      const wy=(e.clientY-pan.y)/zoom-dragOff.current.y;
      setNodes(ns=>ns.map(n=>n.id===draggingNode.current?{...n,x:wx,y:wy}:n));
    } else if(panningCanvas.current){
      setPan(p=>({x:p.x+(e.clientX-lastMouse.current.x),y:p.y+(e.clientY-lastMouse.current.y)}));
      lastMouse.current={x:e.clientX,y:e.clientY};
    }
  };
  const onMouseUp=()=>{draggingNode.current=null;panningCanvas.current=false;};

  const startDrag=(e,id)=>{
    e.stopPropagation();
    const n=nMap[id];
    dragOff.current={x:(e.clientX-pan.x)/zoom-n.x,y:(e.clientY-pan.y)/zoom-n.y};
    draggingNode.current=id;
  };

  const activeNode=selected||hovered;
  const hlEdges=EDGES.filter(e=>e.from===activeNode||e.to===activeNode);
  const hlIds=new Set([activeNode,...hlEdges.flatMap(e=>[e.from,e.to])]);
  const currentIds=simStep>=0&&simStep<SIM_STEPS.length?new Set(SIM_STEPS[simStep]):new Set();
  const selNode=selected?nMap[selected]:null;

  return(
    <div style={{width:"100vw",height:"100vh",background:"#050b14",fontFamily:"'JetBrains Mono','Fira Code','Courier New',monospace",display:"flex",flexDirection:"column",overflow:"hidden",userSelect:"none"}}>

      {/* Header */}
      <div style={{padding:"10px 18px",borderBottom:"1px solid #0e2040",background:"#070f1e",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0,gap:8}}>
        <div>
          <div style={{fontSize:8,letterSpacing:4,color:"#253650",marginBottom:2}}>N8N WORKFLOW · CALL GRAPH</div>
          <div style={{fontSize:14,fontWeight:700,color:"#dde6f0",letterSpacing:.5}}>AEO Brand Visibility Tracker</div>
        </div>
        <div style={{display:"flex",gap:10,flexWrap:"wrap",flex:1,justifyContent:"center"}}>
          {Object.entries(TYPE_META).map(([type,m])=>(
            <div key={type} style={{display:"flex",alignItems:"center",gap:4}}>
              <div style={{width:7,height:7,borderRadius:2,background:m.dot}}/>
              <span style={{fontSize:8,color:"#3a5070",letterSpacing:1.5}}>{m.label}</span>
            </div>
          ))}
        </div>
        <div style={{display:"flex",gap:6,alignItems:"center",flexShrink:0}}>
          {simStep>=0&&<div style={{fontSize:9,color:"#38bdf8",letterSpacing:1,marginRight:4}}>STEP {simStep+1}/{SIM_STEPS.length}</div>}
          <Btn onClick={resetSim} bg="#0d2040" color="#38bdf8">↺ Reset</Btn>
          {!simRunning
            ?<Btn onClick={runSimulation} bg="#0a2a14" color="#22c55e">▶ Simulate</Btn>
            :<Btn onClick={()=>{clearTimers();setSimRunning(false);}} bg="#2a0a0a" color="#f87171">⏹ Stop</Btn>
          }
        </div>
      </div>

      {/* Canvas */}
      <div style={{flex:1,overflow:"hidden",position:"relative",cursor:panningCanvas.current?"grabbing":"default"}}
        onWheel={handleWheel} onMouseDown={onMouseDown} onMouseMove={onMouseMove}
        onMouseUp={onMouseUp} onMouseLeave={onMouseUp}
        onClick={e=>{if(!e.target.closest(".node-g"))setSelected(null);}}
      >
        <svg width="100%" height="100%" style={{position:"absolute",inset:0}}>
          <defs>
            <pattern id="dotgrid" width="28" height="28" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r=".85" fill="#0c1e36"/>
            </pattern>
            <filter id="g3"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
            <filter id="g7"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
            {nodes.map(n=>(
              <marker key={n.id} id={`arr-${n.id}`} markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto">
                <path d="M0,0 L0,6 L7,3 z" fill={n.color}/>
              </marker>
            ))}
            <marker id="arr-dim" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
              <path d="M0,0 L0,6 L6,3 z" fill="#162840"/>
            </marker>
          </defs>
          <rect width="100%" height="100%" fill="url(#dotgrid)"/>

          <g transform={`translate(${pan.x},${pan.y}) scale(${zoom})`}>
            {/* Edges */}
            {EDGES.map((edge,i)=>{
              const pathD=buildPath(edge.from,edge.to,nMap);
              const isHL=hlEdges.includes(edge);
              const isDone=completed.has(edge.from)&&completed.has(edge.to);
              const ec=nMap[edge.from]?.color||"#38bdf8";
              return(
                <g key={i}>
                  <path d={pathD} fill="none"
                    stroke={isHL?ec:isDone?ec:"#0e2040"}
                    strokeWidth={isHL?2.5:isDone?1.5:1}
                    strokeOpacity={isHL?1:isDone?.55:.38}
                    markerEnd={(isHL||isDone)?`url(#arr-${edge.from})`:"url(#arr-dim)"}
                    style={{transition:"stroke .2s,stroke-opacity .2s,stroke-width .2s"}}
                  />
                  {isHL&&(
                    <path d={pathD} fill="none" stroke={ec} strokeWidth={2.5}
                      strokeDasharray="7 16" strokeOpacity={.65}
                      filter="url(#g3)"
                      style={{animation:"dash 1.1s linear infinite"}}
                    />
                  )}
                </g>
              );
            })}

            {/* Packets */}
            {packets.map(pk=>(
              <Packet key={pk.id} pathD={pk.pathD} color={pk.color}/>
            ))}

            {/* Nodes */}
            {nodes.map(node=>{
              const nx=node.x-NODE_W/2, ny=node.y-NODE_H/2;
              const isSel=selected===node.id;
              const isHov=hovered===node.id;
              const isDimmed=activeNode&&!hlIds.has(node.id)&&!simRunning;
              const isDone=completed.has(node.id);
              const isCurr=currentIds.has(node.id);
              const lift=isSel||isHov;
              return(
                <g key={node.id} className="node-g"
                  transform={`translate(${nx+NODE_W/2},${ny+NODE_H/2}) scale(${lift?1.05:1}) translate(${-NODE_W/2},${-NODE_H/2})`}
                  style={{cursor:"grab",opacity:isDimmed?.15:1,transition:"opacity .2s,transform .15s"}}
                  onMouseEnter={()=>setHovered(node.id)}
                  onMouseLeave={()=>setHovered(null)}
                  onMouseDown={e=>startDrag(e,node.id)}
                  onClick={e=>{e.stopPropagation();setSelected(s=>s===node.id?null:node.id);}}
                >
                  {isCurr&&(
                    <rect x={-7} y={-7} width={NODE_W+14} height={NODE_H+14} rx={14}
                      fill="none" stroke={node.color} strokeWidth={2.5} strokeOpacity={.7}
                      filter="url(#g7)"
                      style={{animation:"pulse 1s ease-in-out infinite"}}
                    />
                  )}
                  {(isDone&&!isCurr)&&(
                    <rect x={-3} y={-3} width={NODE_W+6} height={NODE_H+6} rx={11}
                      fill="none" stroke={node.color} strokeWidth={1} strokeOpacity={.2}/>
                  )}
                  <rect x={0} y={0} width={NODE_W} height={NODE_H} rx={8}
                    fill={node.bg}
                    stroke={isSel||isCurr?node.color:isDone?node.color:"#0e2040"}
                    strokeWidth={isSel||isCurr?2:isDone?1:1}
                    strokeOpacity={isSel||isCurr?1:isDone?.55:.4}
                    style={{filter:isSel?`drop-shadow(0 0 12px ${node.color}44)`:""}}
                  />
                  <rect x={0} y={0} width={4} height={NODE_H} rx={3} fill={node.color} fillOpacity={.85}/>
                  <rect x={NODE_W-72} y={7} width={66} height={13} rx={3} fill={node.color} fillOpacity={.12}/>
                  <text x={NODE_W-39} y={17} textAnchor="middle" fontSize={7} fill={node.color} letterSpacing={1.5}>
                    {TYPE_META[node.type].label}
                  </text>
                  {isDone&&<text x={NODE_W-9} y={NODE_H-8} textAnchor="end" fontSize={11} fill={node.color}>✓</text>}
                  <text x={17} y={31} fontSize={14} fill={node.color}>{node.icon}</text>
                  <text x={36} y={31} fontSize={10.5} fontWeight={700} fill="#dde6f0">{node.label}</text>
                  <text x={14} y={48} fontSize={8.5} fill="#3a5070">{node.sub}</text>
                  <text x={8} y={17} fontSize={7.5} fill={node.color} fontWeight={700} opacity={.55}>{node.id}</text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Detail Panel */}
        {selNode&&(
          <div style={{position:"absolute",right:14,top:14,width:268,background:"#070f1e",border:`1px solid ${selNode.color}33`,borderRadius:10,padding:"15px 17px",boxShadow:`0 0 50px ${selNode.color}16`,zIndex:10,overflow:"hidden"}}>
            <div style={{position:"absolute",top:0,left:0,width:3,height:"100%",background:selNode.color,borderRadius:"10px 0 0 10px"}}/>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"start",marginBottom:10}}>
              <div>
                <div style={{fontSize:8,letterSpacing:3,color:selNode.color,marginBottom:4}}>NODE · {selNode.id}</div>
                <div style={{fontSize:13,fontWeight:700,color:"#dde6f0"}}>{selNode.label}</div>
              </div>
              <button onClick={()=>setSelected(null)} style={{background:"none",border:"none",color:"#253650",fontSize:18,cursor:"pointer",padding:0,lineHeight:1,marginLeft:8}}>×</button>
            </div>
            <div style={{display:"inline-block",fontSize:7.5,letterSpacing:2,padding:"2px 8px",borderRadius:3,background:`${selNode.color}18`,color:selNode.color,marginBottom:11}}>
              {TYPE_META[selNode.type].label}
            </div>
            <p style={{fontSize:10,color:"#7090b0",lineHeight:1.65,margin:"0 0 11px"}}>{NODE_DETAILS[selNode.id]?.description}</p>
            <div style={{fontSize:8,color:"#253650",letterSpacing:2,marginBottom:5}}>TOOL</div>
            <div style={{fontSize:10,color:selNode.color,marginBottom:11}}>{NODE_DETAILS[selNode.id]?.tool}</div>
            <div style={{fontSize:8,color:"#253650",letterSpacing:2,marginBottom:5}}>CONFIG / PROMPT</div>
            <pre style={{fontSize:8.5,color:"#4a6a8a",background:"#030810",borderRadius:6,padding:"8px 10px",margin:"0 0 11px",overflowX:"auto",border:"1px solid #0e2040",lineHeight:1.6,whiteSpace:"pre-wrap"}}>
              {NODE_DETAILS[selNode.id]?.config}
            </pre>
            {(()=>{
              const inE=EDGES.filter(e=>e.to===selNode.id);
              const outE=EDGES.filter(e=>e.from===selNode.id);
              return(
                <div style={{display:"flex",gap:18}}>
                  {inE.length>0&&(
                    <div>
                      <div style={{fontSize:8,color:"#253650",letterSpacing:2,marginBottom:5}}>INPUTS FROM</div>
                      {inE.map(e=>{const fn=nMap[e.from];return(
                        <div key={e.from} style={{display:"flex",alignItems:"center",gap:5,marginBottom:3}}>
                          <div style={{width:6,height:6,borderRadius:2,background:fn.color,flexShrink:0}}/>
                          <span style={{fontSize:8.5,color:"#7090b0"}}>{fn.id} · {fn.label}</span>
                        </div>
                      );})}
                    </div>
                  )}
                  {outE.length>0&&(
                    <div>
                      <div style={{fontSize:8,color:"#253650",letterSpacing:2,marginBottom:5}}>OUTPUTS TO</div>
                      {outE.map(e=>{const tn=nMap[e.to];return(
                        <div key={e.to} style={{display:"flex",alignItems:"center",gap:5,marginBottom:3}}>
                          <div style={{width:6,height:6,borderRadius:2,background:tn.color,flexShrink:0}}/>
                          <span style={{fontSize:8.5,color:"#7090b0"}}>{tn.id} · {tn.label}</span>
                        </div>
                      );})}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* Zoom controls */}
        <div style={{position:"absolute",bottom:14,right:14,display:"flex",flexDirection:"column",gap:4}}>
          {[["＋",()=>setZoom(z=>Math.min(3,z*1.2))],["－",()=>setZoom(z=>Math.max(.25,z*.8))],["⌂",()=>{setZoom(.68);setPan({x:30,y:20});}]].map(([l,fn])=>(
            <button key={l} onClick={fn} style={{width:30,height:30,background:"#070f1e",border:"1px solid #0e2040",borderRadius:6,color:"#3a5070",fontSize:13,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"inherit"}}>{l}</button>
          ))}
        </div>

        {/* Stats bar */}
        <div style={{position:"absolute",bottom:14,left:14,display:"flex",gap:18,background:"#070f1ecc",borderRadius:8,padding:"8px 16px",border:"1px solid #0e2040",backdropFilter:"blur(12px)"}}>
          {[["Nodes",nodes.length],["Edges",EDGES.length],["LLM Calls",3],["Outputs",2],...(simStep>=0?[["Done",completed.size]]:[])]
            .map(([k,v])=>(
            <div key={k}>
              <div style={{fontSize:8,color:"#1e3050",letterSpacing:2}}>{k}</div>
              <div style={{fontSize:17,fontWeight:700,color:"#38bdf8"}}>{v}</div>
            </div>
          ))}
        </div>

        {/* Hint banner */}
        {!selected&&!simRunning&&simStep<0&&(
          <div style={{position:"absolute",top:12,left:"50%",transform:"translateX(-50%)",background:"#070f1ecc",border:"1px solid #0e2040",borderRadius:20,padding:"5px 16px",fontSize:8.5,color:"#253650",letterSpacing:1.5,backdropFilter:"blur(10px)",pointerEvents:"none",whiteSpace:"nowrap"}}>
            CLICK NODE TO INSPECT · DRAG TO REARRANGE · SCROLL TO ZOOM · ▶ SIMULATE
          </div>
        )}
      </div>

      <style>{`
        @keyframes pulse{0%,100%{opacity:.45;transform:scale(1);}50%{opacity:.9;transform:scale(1.04);}}
        @keyframes dash{from{stroke-dashoffset:0;}to{stroke-dashoffset:-23;}}
      `}</style>
    </div>
  );
}

function Btn({children,onClick,bg,color}){
  return(
    <button onClick={onClick} style={{padding:"5px 13px",background:bg,border:`1px solid ${color}44`,borderRadius:6,color,fontSize:9.5,cursor:"pointer",letterSpacing:1.5,fontFamily:"inherit"}}>
      {children}
    </button>
  );
}
