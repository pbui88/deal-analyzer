"use client";

import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import {
  MARKETS, REPAIR_CATALOG, buildItems, calcMAO, calcDefaultRepairs,
  fmt$, fmtN, parseNum, priceColor, MarketKey,
} from "@/lib/analyzer";

// ── Types ─────────────────────────────────────────────────────────────────
type Tab = "Overview" | "Map" | "Comps" | "Repairs" | "Wholesale" | "Novation" | "Sensitivity";
const TABS: Tab[] = ["Overview", "Map", "Comps", "Repairs", "Wholesale", "Novation", "Sensitivity"];

const TC = { light: "#1a7c3e", medium: "#b7860b", heavy: "#c0392b" } as const;
const TL = { light: "Light",   medium: "Medium",   heavy: "Heavy"  } as const;

// ── PDF Export ────────────────────────────────────────────────────────────
async function exportPDF(data: any, activeARV: number | null, rep: any, mL: any, mM: any, mH: any, market: string) {
  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });
  const W   = doc.internal.pageSize.getWidth();
  const dt  = new Date().toLocaleDateString("en-US", { year:"numeric", month:"long", day:"numeric" });

  doc.setFillColor(20,20,20); doc.rect(0,0,W,32,"F");
  doc.setFillColor(200,84,26); doc.rect(0,32,W,3,"F");
  doc.setTextColor(255,255,255); doc.setFontSize(20); doc.setFont("helvetica","bold");
  doc.text("DEAL ANALYZER PRO", 14, 14);
  doc.setFontSize(9); doc.setFont("helvetica","normal"); doc.setTextColor(180,180,180);
  doc.text("Wholesale & Novation Deal Summary", 14, 21);
  doc.text(dt, W-14, 21, { align:"right" });

  doc.setTextColor(20,20,20); doc.setFontSize(13); doc.setFont("helvetica","bold");
  doc.text(data.prop.address, 14, 44);
  doc.setFontSize(9); doc.setFont("helvetica","normal"); doc.setTextColor(100,100,100);
  const pl = [data.prop.beds!=null?`${data.prop.beds}bd/${data.prop.baths}ba`:null, data.prop.sqft?fmtN(data.prop.sqft)+" sqft":null, data.prop.yearBuilt?"Built "+data.prop.yearBuilt:null].filter(Boolean).join(" · ");
  doc.text(pl, 14, 50); doc.text(`Market: ${market}`, 14, 56);

  const bw = (W-28-9)/4;
  [{ label:"Low ARV", val:fmt$(activeARV) },{ label:"AVM Est.", val:fmt$(data.avm.value) },{ label:"AVM Low", val:fmt$(data.avm.low) },{ label:"AVM High", val:fmt$(data.avm.high) }]
    .forEach(({ label, val }, i) => {
      const x = 14 + i*(bw+3);
      doc.setFillColor(248,247,245); doc.roundedRect(x,62,bw,18,2,2,"F");
      doc.setFontSize(7); doc.setTextColor(120,120,120); doc.text(label, x+3, 68);
      doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.setTextColor(20,20,20); doc.text(val, x+3, 75);
    });

  let y = 88;
  doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.setTextColor(20,20,20);
  doc.text("SOLD COMPS — Last 90 Days", 14, y); y += 4;
  autoTable(doc, {
    startY: y,
    head: [["#","Address","Sold","Bd/Ba","SqFt","Yr","Price","$/SF","Dist"]],
    body: data.comps.map((c:any,i:number) => [i+1, c.address.slice(0,30), c.soldDate?new Date(c.soldDate).toLocaleDateString():"—", `${c.beds??'?'}/${c.baths??'?'}`, c.sqft?fmtN(c.sqft):"—", c.yearBuilt??"—", fmt$(c.price), c.ppsf?"$"+c.ppsf:"—", c.distance?c.distance.toFixed(2)+" mi":"—"]),
    styles:{ fontSize:8, cellPadding:2 }, headStyles:{ fillColor:[20,20,20], textColor:[255,255,255], fontSize:7 },
    alternateRowStyles:{ fillColor:[249,247,245] }, margin:{ left:14, right:14 },
  });
  y = (doc as any).lastAutoTable.finalY + 8;

  doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.text("WHOLESALE ANALYSIS", 14, y); y += 4;
  autoTable(doc, {
    startY:y, head:[["Tier","Repairs","MAO (Buyer)","Assign (10%)","Net to Seller"]],
    body:[["Light",fmt$(rep.light),fmt$(mL?.wMao),fmt$(mL?.assign),fmt$(mL?.wmao)],["Medium",fmt$(rep.medium),fmt$(mM?.wMao),fmt$(mM?.assign),fmt$(mM?.wmao)],["Heavy",fmt$(rep.heavy),fmt$(mH?.wMao),fmt$(mH?.assign),fmt$(mH?.wmao)]],
    styles:{ fontSize:9, cellPadding:3 }, headStyles:{ fillColor:[20,20,20], textColor:[255,255,255] },
    bodyStyles:{ halign:"right" as const }, columnStyles:{ 0:{ halign:"left" as const, fontStyle:"bold" as const } },
    alternateRowStyles:{ fillColor:[249,247,245] }, margin:{ left:14, right:14 },
  });
  y = (doc as any).lastAutoTable.finalY + 8;

  doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.text("NOVATION ANALYSIS", 14, y); y += 4;
  autoTable(doc, {
    startY:y, head:[["Tier","Repairs","AC (6%)","NF (10%)","Novation MAO"]],
    body:[["Light",fmt$(rep.light),fmt$(mL?.ac),fmt$(mL?.nf),fmt$(mL?.novMao)],["Medium",fmt$(rep.medium),fmt$(mM?.ac),fmt$(mM?.nf),fmt$(mM?.novMao)],["Heavy",fmt$(rep.heavy),fmt$(mH?.ac),fmt$(mH?.nf),fmt$(mH?.novMao)]],
    styles:{ fontSize:9, cellPadding:3 }, headStyles:{ fillColor:[200,84,26], textColor:[255,255,255] },
    bodyStyles:{ halign:"right" as const }, columnStyles:{ 0:{ halign:"left" as const, fontStyle:"bold" as const } },
    alternateRowStyles:{ fillColor:[255,248,243] }, margin:{ left:14, right:14 },
  });

  if (activeARV) {
    y = (doc as any).lastAutoTable.finalY + 8;
    const ac = Math.round(activeARV*0.06), nf = Math.round(activeARV*0.1);
    doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.text("PROFIT SENSITIVITY", 14, y); y+=4;
    autoTable(doc, {
      startY:y, head:[["Scenario","Light","Medium","Heavy"]],
      body:[
        ["WH @ 75%", fmt$(Math.round(activeARV*0.75-rep.light)), fmt$(Math.round(activeARV*0.75-rep.medium)), fmt$(Math.round(activeARV*0.75-rep.heavy))],
        ["WH @ 70%", fmt$(Math.round(activeARV*0.70-rep.light)), fmt$(Math.round(activeARV*0.70-rep.medium)), fmt$(Math.round(activeARV*0.70-rep.heavy))],
        ["Nov @ 90%",fmt$(Math.round(activeARV*0.9-ac-nf-rep.light)), fmt$(Math.round(activeARV*0.9-ac-nf-rep.medium)), fmt$(Math.round(activeARV*0.9-ac-nf-rep.heavy))],
        ["Nov @ 85%",fmt$(Math.round(activeARV*0.85-ac-nf-rep.light)),fmt$(Math.round(activeARV*0.85-ac-nf-rep.medium)),fmt$(Math.round(activeARV*0.85-ac-nf-rep.heavy))],
      ],
      styles:{ fontSize:9, cellPadding:3 }, headStyles:{ fillColor:[20,20,20], textColor:[255,255,255] },
      bodyStyles:{ halign:"right" as const }, columnStyles:{ 0:{ halign:"left" as const } },
      alternateRowStyles:{ fillColor:[249,247,245] }, margin:{ left:14, right:14 },
    });
  }

  const pages = (doc as any).internal.getNumberOfPages();
  for (let i=1;i<=pages;i++) { doc.setPage(i); doc.setFontSize(7); doc.setTextColor(160,160,160); doc.setFont("helvetica","normal"); doc.text("Deal Analyzer Pro · For investor use only · Data by RentCast", 14, 275); doc.text(`Page ${i} of ${pages}`, W-14, 275, { align:"right" }); }

  doc.save(`deal-${data.prop.address.replace(/[^a-z0-9]/gi,"_").toLowerCase().slice(0,40)}.pdf`);
}

// ── Component ─────────────────────────────────────────────────────────────
export default function Home() {
  const [apiKey,     setApiKey]     = useState("");
  const [address,    setAddress]    = useState("");
  const [market,     setMarket]     = useState<MarketKey>("national");
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState<string|null>(null);
  const [data,       setData]       = useState<any>(null);
  const [tab,        setTab]        = useState<Tab>("Overview");
  const [showKey,    setShowKey]    = useState(false);
  const [arvOvr,     setArvOvr]     = useState("");
  const [useArvOvr,  setUseArvOvr]  = useState(false);
  const [repairMode, setRepairMode] = useState<"tier"|"itemized">("tier");
  const [tierOvr,    setTierOvr]    = useState({ light:"", medium:"", heavy:"" });
  const [items,      setItems]      = useState(buildItems());
  const mapRef  = useRef<HTMLDivElement>(null);
  const mapInst = useRef<any>(null);

  const mktObj = useMemo(() => MARKETS.find(m=>m.key===market)??MARKETS[0],[market]);
  const mult   = mktObj.mult;

  const activeARV = useMemo(()=>{
    if (useArvOvr && parseNum(arvOvr)) return parseNum(arvOvr)!;
    return data?.arv??null;
  },[useArvOvr,arvOvr,data]);

  const activeRep = useMemo(()=>{
    if (repairMode==="itemized") return {
      light:  items.light.filter(i=>i.checked).reduce((s:number,i:any)=>s+(parseNum(i.price)||0),0),
      medium: items.medium.filter(i=>i.checked).reduce((s:number,i:any)=>s+(parseNum(i.price)||0),0),
      heavy:  items.heavy.filter(i=>i.checked).reduce((s:number,i:any)=>s+(parseNum(i.price)||0),0),
    };
    const def = data?.repairs??{light:0,medium:0,heavy:0};
    return {
      light:  parseNum(tierOvr.light)  ?? def.light,
      medium: parseNum(tierOvr.medium) ?? def.medium,
      heavy:  parseNum(tierOvr.heavy)  ?? def.heavy,
    };
  },[repairMode,items,tierOvr,data]);

  const mL = useMemo(()=>activeARV?calcMAO(activeARV,activeRep.light):null,[activeARV,activeRep]);
  const mM = useMemo(()=>activeARV?calcMAO(activeARV,activeRep.medium):null,[activeARV,activeRep]);
  const mH = useMemo(()=>activeARV?calcMAO(activeARV,activeRep.heavy):null,[activeARV,activeRep]);

  const handleMarketChange = (key: MarketKey) => {
    setMarket(key);
    const m = MARKETS.find(x=>x.key===key)?.mult||1.0;
    const sf = data?.prop?.sqft||1500;
    setItems(buildItems(sf,m));
    if (data) setData((p:any)=>({...p, repairs:calcDefaultRepairs(sf,m)}));
    setTierOvr({light:"",medium:"",heavy:""});
  };

  // ── Analyze ──────────────────────────────────────────────────────────────
  const analyze = async () => {
    if (!apiKey.trim()) return setError("Enter your RentCast API key.");
    if (!address.trim()) return setError("Enter a property address.");
    setError(null); setData(null); setLoading(true);
    setUseArvOvr(false); setArvOvr(""); setTierOvr({light:"",medium:"",heavy:""}); setRepairMode("tier");
    try {
      const res  = await fetch("/api/analyze",{ method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({address,apiKey}) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error??"Analysis failed.");
      const sf = json.prop.sqft||1500;
      json.repairs = calcDefaultRepairs(sf, mult);
      setItems(buildItems(sf, mult));
      setData(json); setTab("Overview");
    } catch(e:any){ setError(e.message); }
    finally { setLoading(false); }
  };

  // ── Map ──────────────────────────────────────────────────────────────────
  const initMap = useCallback(()=>{
    if (!mapRef.current||!data?.propCoords||!window.L) return;
    if (mapInst.current){ mapInst.current.remove(); mapInst.current=null; }
    const L=window.L; const {lat,lon}=data.propCoords;
    const map=L.map(mapRef.current).setView([lat,lon],14);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap",maxZoom:19}).addTo(map);
    L.circle([lat,lon],{radius:804,color:"#c8541a",fillColor:"#c8541a",fillOpacity:0.06,dashArray:"6 4",weight:2}).addTo(map);
    const subIcon=L.divIcon({className:"",html:`<div style="width:34px;height:34px;background:#c8541a;border:3px solid #fff;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 2px 8px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;"><span style="transform:rotate(45deg);font-size:14px;">🏠</span></div>`,iconSize:[34,34],iconAnchor:[17,34],popupAnchor:[0,-36]});
    L.marker([lat,lon],{icon:subIcon,zIndexOffset:1000}).addTo(map)
      .bindPopup(`<div style="font-family:system-ui;min-width:190px;"><div style="background:#c8541a;color:#fff;padding:7px 12px;margin:-10px -13px 10px;border-radius:4px 4px 0 0;font-weight:700;font-size:13px;">🏠 Subject Property</div><div style="font-size:12px;line-height:1.8;padding:0 2px;">${data.prop.address}<br/>${data.prop.beds??'?'}bd/${data.prop.baths??'?'}ba · ${data.prop.sqft?fmtN(data.prop.sqft)+' sqft':'—'}<hr style="border:none;border-top:1px solid #eee;margin:6px 0"/><b>Low ARV:</b> ${fmt$(data.arv)}<br/><b>WH MAO (Light):</b> ${fmt$(mL?.wMao)}</div></div>`,{maxWidth:240}).openPopup();
    const prices=data.comps.map((c:any)=>c.price).filter(Boolean);
    const mn=Math.min(...prices),mx=Math.max(...prices);
    data.comps.forEach((c:any,i:number)=>{
      if(!c.lat||!c.lon) return;
      const color=priceColor(c.price,mn,mx);
      const icon=L.divIcon({className:"",html:`<div style="width:26px;height:26px;background:${color};border:2.5px solid #fff;border-radius:50%;box-shadow:0 2px 5px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:700;">${i+1}</div>`,iconSize:[26,26],iconAnchor:[13,13],popupAnchor:[0,-14]});
      const vsArv=data.arv&&c.price?((c.price/data.arv-1)*100).toFixed(1):null;
      L.marker([c.lat,c.lon],{icon}).addTo(map).bindPopup(`<div style="font-family:system-ui;min-width:190px;"><div style="background:${color};color:#fff;padding:7px 12px;margin:-10px -13px 10px;border-radius:4px 4px 0 0;font-weight:700;font-size:13px;">Comp #${i+1} · ${fmt$(c.price)}</div><div style="font-size:12px;line-height:1.8;padding:0 2px;">${c.address}<br/>${c.beds??'?'}bd/${c.baths??'?'}ba · ${c.sqft?fmtN(c.sqft)+' sqft':'—'}<br/>Sold: ${c.soldDate?new Date(c.soldDate).toLocaleDateString():'—'}<br/>Dist: ${c.distance?c.distance.toFixed(2)+' mi':'—'}${vsArv!=null?`<br/><b>vs ARV:</b> <span style="color:${parseFloat(vsArv)>=0?'#1a7c3e':'#c0392b'}">${parseFloat(vsArv)>0?'+':''}${vsArv}%</span>`:''}</div></div>`,{maxWidth:230});
      L.polyline([[lat,lon],[c.lat,c.lon]],{color:"#ccc",dashArray:"4 6",weight:1.5,opacity:0.5}).addTo(map);
    });
    const pts=[[lat,lon],...data.comps.filter((c:any)=>c.lat&&c.lon).map((c:any)=>[c.lat,c.lon])];
    if(pts.length>1) map.fitBounds(L.latLngBounds(pts),{padding:[44,44]});
    mapInst.current=map;
  },[data,mL]);

  useEffect(()=>{
    if(tab!=="Map"||!data?.propCoords) return;
    const load=()=>{
      if(window.L){initMap();return;}
      if(!document.getElementById("lf-css")){const l=document.createElement("link");l.id="lf-css";l.rel="stylesheet";l.href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css";document.head.appendChild(l);}
      if(!document.getElementById("lf-js")){const s=document.createElement("script");s.id="lf-js";s.src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js";s.onload=()=>initMap();document.head.appendChild(s);}
    };
    const t=setTimeout(load,80);
    return()=>{clearTimeout(t);if(mapInst.current){mapInst.current.remove();mapInst.current=null;}};
  },[tab,data,initMap]);

  // ── Helpers ──────────────────────────────────────────────────────────────
  const badge=(color:string,text:string)=>(
    <span style={{background:color,color:"#fff",borderRadius:6,padding:"2px 10px",fontSize:12,fontWeight:700}}>{text}</span>
  );
  const cpMin = data?Math.min(...data.comps.map((c:any)=>c.price).filter(Boolean)):0;
  const cpMax = data?Math.max(...data.comps.map((c:any)=>c.price).filter(Boolean)):0;

  return (
    <div className="min-h-screen bg-stone-50">

      {/* ── Header ── */}
      <div style={{background:"linear-gradient(135deg,#141414,#2d1a0e)"}} className="text-white px-6 py-5">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-bold">🏠 Deal Analyzer Pro</h1>
            <p className="text-stone-400 text-xs mt-0.5">Live ARV · Comps · Map · Wholesale & Novation MAO</p>
          </div>
          {data && (
            <button
              onClick={()=>exportPDF(data,activeARV,activeRep,mL,mM,mH,mktObj.label)}
              className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm px-3 py-2 rounded-lg transition-colors">
              ⬇ Export PDF
            </button>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-5">

        {/* ── Input Card ── */}
        <div className="card">
          {/* API Key */}
          <div className="mb-4">
            <label className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-1.5">
              RentCast API Key
            </label>
            <div className="flex gap-2">
              <input
                type={showKey?"text":"password"}
                value={apiKey}
                onChange={e=>setApiKey(e.target.value)}
                placeholder="Paste your key from app.rentcast.io"
                className="input font-mono text-sm"
              />
              <button onClick={()=>setShowKey(p=>!p)} className="btn-secondary shrink-0 px-3 text-sm">
                {showKey?"Hide":"Show"}
              </button>
            </div>
            <p className="text-xs text-stone-400 mt-1">
              Free tier: 50 calls/mo ·{" "}
              <a href="https://app.rentcast.io" target="_blank" rel="noreferrer" className="text-brand-500 hover:underline">
                Get your key at app.rentcast.io
              </a>
            </p>
          </div>

          {/* Address + Market */}
          <div className="grid sm:grid-cols-3 gap-3 mb-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-1.5">
                Property Address
              </label>
              <input
                value={address}
                onChange={e=>setAddress(e.target.value)}
                onKeyDown={e=>e.key==="Enter"&&analyze()}
                placeholder="123 Main St, Atlanta, GA 30303"
                className="input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-1.5">
                Market Region
              </label>
              <select value={market} onChange={e=>handleMarketChange(e.target.value as MarketKey)} className="input text-sm">
                {MARKETS.map(m=>(
                  <option key={m.key} value={m.key}>
                    {m.label} ({m.mult>=1?"+":""}{Math.round((m.mult-1)*100)}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button onClick={analyze} disabled={loading} className="btn-primary w-full py-3 text-base">
            {loading?"⏳ Pulling live data…":"🔍 Analyze Deal"}
          </button>

          {error&&(
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              ⚠️ {error}
            </div>
          )}
        </div>

        {data&&(<>

          {/* ── ARV Hero ── */}
          <div style={{background:"linear-gradient(135deg,#141414,#2d1a0e)"}} className="rounded-xl text-white p-5">
            <div className="flex flex-wrap gap-5 mb-4">
              <div className="flex-1 min-w-32">
                <div className="text-xs text-orange-400 uppercase tracking-widest mb-1">
                  {useArvOvr?"✏️ ARV (Override)":"Low ARV (Comps)"}
                </div>
                <div className="text-4xl font-bold">{fmt$(activeARV)}</div>
                <div className="text-xs text-stone-400 mt-1">{data.comps.length} comps · 90d · ±5yr built</div>
              </div>
              <div className="flex-1 min-w-28">
                <div className="text-xs text-stone-400 uppercase tracking-widest mb-1">AVM Range</div>
                <div className="text-lg font-semibold text-stone-200">{fmt$(data.avm.value)}</div>
                {data.avm.low&&<div className="text-xs text-stone-500">{fmt$(data.avm.low)} – {fmt$(data.avm.high)}</div>}
              </div>
              <div className="flex-1 min-w-28">
                <div className="text-xs text-stone-400 uppercase tracking-widest mb-1">Property</div>
                <div className="text-sm text-stone-300 leading-relaxed">
                  {data.prop.beds??'?'}bd / {data.prop.baths??'?'}ba<br/>
                  {data.prop.sqft?fmtN(data.prop.sqft)+' sqft':'—'} · {data.prop.yearBuilt?'Built '+data.prop.yearBuilt:''}
                </div>
              </div>
              <div className="flex-1 min-w-24">
                <div className="text-xs text-stone-400 uppercase tracking-widest mb-1">Market</div>
                <div className="text-sm text-orange-200 font-semibold">{mktObj.label}</div>
                <div className="text-xs text-stone-500">{mult.toFixed(2)}× index</div>
              </div>
            </div>

            {/* ARV override */}
            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/10">
              <label className="flex items-center gap-2 text-sm text-stone-300 cursor-pointer">
                <input type="checkbox" checked={useArvOvr} onChange={e=>setUseArvOvr(e.target.checked)} className="rounded"/>
                Override ARV
              </label>
              {useArvOvr&&(
                <input value={arvOvr} onChange={e=>setArvOvr(e.target.value)} placeholder="e.g. 245000"
                  className="bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-sm w-36 text-white placeholder-stone-500"/>
              )}
              {useArvOvr&&parseNum(arvOvr)&&(
                <span className="text-xs text-orange-400 font-semibold">✓ Using {fmt$(parseNum(arvOvr))} — MAO updated</span>
              )}
            </div>
          </div>

          {/* ── Tabs ── */}
          <div className="flex gap-1 border-b border-stone-200 overflow-x-auto -mb-1">
            {TABS.map(t=>(
              <button key={t} onClick={()=>setTab(t)}
                className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${tab===t?"border-brand-500 text-brand-600":"border-transparent text-stone-500 hover:text-stone-700"}`}>
                {t}
              </button>
            ))}
          </div>

          {/* ══ OVERVIEW ══ */}
          {tab==="Overview"&&(
            <div className="card">
              <h2 className="font-bold mb-4">📊 MAO Summary</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-stone-50">
                      {["Tier","Repairs","WH MAO","Net to Seller","Nov MAO"].map(h=>(
                        <th key={h} className={`px-3 py-2.5 text-xs font-semibold text-stone-400 uppercase tracking-wide ${h==="Tier"?"text-left":"text-right"}`}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(["light","medium","heavy"] as const).map(tier=>{
                      const mao={light:mL,medium:mM,heavy:mH}[tier];
                      return (
                        <tr key={tier} className="border-t border-stone-100">
                          <td className="px-3 py-3">{badge(TC[tier],TL[tier])}</td>
                          <td className="px-3 py-3 text-right">{fmt$(activeRep[tier])}</td>
                          <td className="px-3 py-3 text-right font-bold">{mao?fmt$(mao.wMao):"—"}</td>
                          <td className="px-3 py-3 text-right font-bold text-green-700">{mao?fmt$(mao.wmao):"—"}</td>
                          <td className="px-3 py-3 text-right font-bold text-brand-600">{mao?fmt$(mao.novMao):"—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="bg-green-50 border border-green-100 rounded-lg p-3 text-sm text-green-800">
                  📦 WH seller net: <strong>{fmt$(mH?.wmao)}</strong> – <strong>{fmt$(mL?.wmao)}</strong>
                </div>
                <div className="bg-orange-50 border border-orange-100 rounded-lg p-3 text-sm text-orange-800">
                  🔑 Nov MAO: <strong>{fmt$(mH?.novMao)}</strong> – <strong>{fmt$(mL?.novMao)}</strong>
                </div>
              </div>
            </div>
          )}

          {/* ══ MAP ══ */}
          {tab==="Map"&&(
            !data.propCoords?(
              <div className="card text-center py-12 text-stone-400">
                <div className="text-4xl mb-3">📍</div>
                <p className="font-medium">Coordinates not available for this property.</p>
                <p className="text-sm mt-1">Try a more specific address, or use ARV Override above.</p>
              </div>
            ):(
              <div className="space-y-3">
                {/* Legend */}
                <div className="card p-3 flex flex-wrap gap-4 items-center text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 bg-brand-500 shrink-0" style={{borderRadius:"50% 50% 50% 0",transform:"rotate(-45deg)"}}/>
                    <span className="font-medium">Subject</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-20 h-3 rounded-full" style={{background:"linear-gradient(to right,hsl(0,75%,38%),hsl(60,75%,38%),hsl(120,75%,38%))"}}/>
                    <span className="text-stone-500 text-xs">{fmt$(cpMin)} → {fmt$(cpMax)}</span>
                  </div>
                  <span className="text-stone-400 text-xs ml-auto">{data.comps.filter((c:any)=>c.lat&&c.lon).length}/{data.comps.length} comps mapped · click markers for details</span>
                </div>
                {/* Map */}
                <div className="rounded-xl overflow-hidden shadow-sm border border-stone-100">
                  <div ref={mapRef} style={{width:"100%",height:500}}/>
                </div>
                {/* Stats */}
                <div className="card p-4 flex flex-wrap gap-5 text-sm">
                  {[["Low ARV",fmt$(data.arv)],["AVM",fmt$(data.avm.value)],["WH MAO (Light)",fmt$(mL?.wMao)],["Nov MAO (Light)",fmt$(mL?.novMao)]].map(([l,v])=>(
                    <div key={l}><span className="text-stone-400">{l}: </span><strong>{v}</strong></div>
                  ))}
                </div>
              </div>
            )
          )}

          {/* ══ COMPS ══ */}
          {tab==="Comps"&&(
            <div className="card">
              <h2 className="font-bold mb-1">📋 Sold Comps — Last 90 Days</h2>
              <p className="text-xs text-stone-400 mb-4">Filters: same beds · ±20% sqft · ±5 years built</p>
              {data.comps.length===0?(
                <div className="text-center py-10 text-stone-400">
                  No comps matched filters. Try enabling ARV Override and use the AVM range as reference.
                </div>
              ):(
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-stone-50">
                        {["#","Address","Sold","Bd/Ba","SqFt","Yr","Price","$/SF","Dist"].map(h=>(
                          <th key={h} className={`px-2 py-2.5 text-xs font-semibold text-stone-400 uppercase tracking-wide ${["#","Address","Sold"].includes(h)?"text-left":"text-right"}`}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.comps.map((c:any,i:number)=>{
                        const color=priceColor(c.price,cpMin,cpMax);
                        return (
                          <tr key={i} className="border-t border-stone-50 hover:bg-stone-50">
                            <td className="px-2 py-2.5">
                              <div style={{width:20,height:20,background:color,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:10,fontWeight:700}}>{i+1}</div>
                            </td>
                            <td className="px-2 py-2.5 max-w-[160px] truncate text-stone-700">{c.address}</td>
                            <td className="px-2 py-2.5 text-stone-400 whitespace-nowrap">{c.soldDate?new Date(c.soldDate).toLocaleDateString():"—"}</td>
                            <td className="px-2 py-2.5 text-right">{c.beds??'?'}/{c.baths??'?'}</td>
                            <td className="px-2 py-2.5 text-right">{c.sqft?fmtN(c.sqft):"—"}</td>
                            <td className="px-2 py-2.5 text-right text-stone-400">{c.yearBuilt??"—"}</td>
                            <td className="px-2 py-2.5 text-right font-bold" style={{color}}>{fmt$(c.price)}</td>
                            <td className="px-2 py-2.5 text-right text-stone-500">{c.ppsf?"$"+c.ppsf:"—"}</td>
                            <td className="px-2 py-2.5 text-right text-stone-400">{c.distance?c.distance.toFixed(2)+" mi":"—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="mt-4 p-3 bg-orange-50 border border-orange-100 rounded-lg text-xs text-stone-600">
                <strong>Low-ARV:</strong> {fmt$(data.arv)} &nbsp;·&nbsp;
                <strong>AVM:</strong> {fmt$(data.avm.value)} &nbsp;·&nbsp;
                <strong>Range:</strong> {fmt$(data.avm.low)} – {fmt$(data.avm.high)}
              </div>
            </div>
          )}

          {/* ══ REPAIRS ══ */}
          {tab==="Repairs"&&(
            <div className="space-y-4">
              {/* Controls */}
              <div className="card flex flex-wrap gap-6 items-center">
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-2">Market Region</label>
                  <select value={market} onChange={e=>handleMarketChange(e.target.value as MarketKey)} className="input text-sm w-64">
                    {MARKETS.map(m=><option key={m.key} value={m.key}>{m.label} ({m.mult>=1?"+":""}{Math.round((m.mult-1)*100)}%)</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-2">Repair Mode</label>
                  <div className="flex gap-4">
                    {[["tier","Tier Override"],["itemized","Itemized"]].map(([m,l])=>(
                      <label key={m} className="flex items-center gap-2 text-sm cursor-pointer">
                        <input type="radio" checked={repairMode===m} onChange={()=>setRepairMode(m as any)}/>{l}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="text-sm text-stone-400 ml-auto">
                  Cost index: <strong className="text-brand-600">{mult.toFixed(2)}×</strong>
                </div>
              </div>

              {/* Tier mode */}
              {repairMode==="tier"&&(
                <div className="card">
                  <h3 className="font-bold mb-1">📐 Tier Override</h3>
                  <p className="text-xs text-stone-400 mb-4">Defaults: {mktObj.label} ({mult.toFixed(2)}×) × {data.prop.sqft?fmtN(data.prop.sqft):"est. 1,500"} sqft</p>
                  <div className="grid grid-cols-3 gap-4">
                    {(["light","medium","heavy"] as const).map(tier=>(
                      <div key={tier}>
                        <label className="block text-xs font-bold mb-1.5" style={{color:TC[tier]}}>{TL[tier].toUpperCase()}</label>
                        <input value={tierOvr[tier]} onChange={e=>setTierOvr(p=>({...p,[tier]:e.target.value}))}
                          placeholder={"$"+fmtN(data.repairs[tier])} className="input font-mono font-bold text-sm"
                          style={{borderColor:TC[tier],color:TC[tier]}}/>
                        <div className="text-xs text-stone-400 mt-1">{tierOvr[tier]?`Using: ${fmt$(parseNum(tierOvr[tier]))}`:`Default: ${fmt$(data.repairs[tier])}`}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Itemized mode */}
              {repairMode==="itemized"&&(
                (["light","medium","heavy"] as const).map(tier=>{
                  const its=items[tier]; const total=its.filter(i=>i.checked).reduce((s:number,i:any)=>s+(parseNum(i.price)||0),0);
                  const labels={light:"🟢 Light",medium:"🟡 Medium",heavy:"🔴 Heavy"};
                  return (
                    <div key={tier} className="card" style={{borderLeft:`4px solid ${TC[tier]}`}}>
                      <div className="flex justify-between items-center mb-4">
                        <h3 className="font-bold" style={{color:TC[tier]}}>{labels[tier]} Repairs</h3>
                        <span className="text-sm font-bold" style={{color:TC[tier]}}>{its.filter(i=>i.checked).length} items · {fmt$(total)}</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-stone-50">
                              <th className="w-8 px-2 py-2"/>
                              <th className="px-2 py-2 text-left text-xs text-stone-400 font-semibold uppercase">Item</th>
                              <th className="px-2 py-2 text-right text-xs text-stone-400 font-semibold uppercase">Suggested Range</th>
                              <th className="px-2 py-2 text-right text-xs text-stone-400 font-semibold uppercase">Your Price</th>
                            </tr>
                          </thead>
                          <tbody>
                            {its.map((item:any)=>(
                              <tr key={item.id} className="border-t border-stone-50" style={{opacity:item.checked?1:0.5}}>
                                <td className="px-2 py-2 text-center">
                                  <input type="checkbox" checked={item.checked}
                                    onChange={()=>setItems(p=>({...p,[tier]:p[tier].map((i:any)=>i.id===item.id?{...i,checked:!i.checked}:i)}))}
                                    className="w-4 h-4 cursor-pointer"/>
                                </td>
                                <td className="px-2 py-2 font-medium">{item.label}</td>
                                <td className="px-2 py-2 text-right text-stone-400 text-xs">
                                  {item.perSqft
                                    ?`$${item.low}–$${item.high}/sqft (${fmt$(item.low*(data.prop.sqft||1500))}–${fmt$(item.high*(data.prop.sqft||1500))})`
                                    :`${fmt$(item.low)} – ${fmt$(item.high)}`}
                                </td>
                                <td className="px-2 py-2 text-right">
                                  <input value={item.price} disabled={!item.checked}
                                    onChange={e=>setItems(p=>({...p,[tier]:p[tier].map((i:any)=>i.id===item.id?{...i,price:e.target.value}:i)}))}
                                    className="w-28 px-2 py-1 border rounded text-right font-mono text-sm"
                                    style={{borderColor:item.checked?TC[tier]:"#ddd",color:item.checked?TC[tier]:"#aaa",background:item.checked?"#fff":"#f5f5f5"}}/>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr style={{background:TC[tier]+"15",borderTop:`2px solid ${TC[tier]}`}}>
                              <td colSpan={3} className="px-2 py-2.5 font-bold text-sm" style={{color:TC[tier]}}>Total</td>
                              <td className="px-2 py-2.5 text-right font-bold text-base font-mono" style={{color:TC[tier]}}>{fmt$(total)}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Live preview */}
              <div style={{background:"#141414"}} className="rounded-xl p-5 text-white">
                <div className="text-xs text-orange-400 uppercase tracking-widest mb-4">⚡ Live MAO Preview</div>
                <div className="grid grid-cols-3 gap-3">
                  {(["light","medium","heavy"] as const).map(tier=>{
                    const mao={light:mL,medium:mM,heavy:mH}[tier];
                    return (
                      <div key={tier} className="bg-white/5 rounded-lg p-4" style={{borderLeft:`3px solid ${TC[tier]}`}}>
                        <div className="text-xs uppercase tracking-wide mb-1" style={{color:TC[tier]}}>{TL[tier]}</div>
                        <div className="text-xs text-stone-400">Repairs: {fmt$(activeRep[tier])}</div>
                        <div className="text-lg font-bold mt-2">WH: {mao?fmt$(mao.wMao):"—"}</div>
                        <div className="text-sm text-green-400">Nov: {mao?fmt$(mao.novMao):"—"}</div>
                        <div className="text-xs text-stone-400">Seller net: {mao?fmt$(mao.wmao):"—"}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ══ WHOLESALE ══ */}
          {tab==="Wholesale"&&(
            <div className="card">
              <h2 className="font-bold mb-1">📦 Wholesale Analysis</h2>
              <p className="text-xs text-stone-400 mb-4">MAO = (ARV × 70%) − Repairs · Assignment = 10% · Net to Seller = MAO − Assignment</p>
              <div className="bg-stone-50 rounded-lg p-3 text-sm mb-4">
                ARV: <strong>{fmt$(activeARV)}</strong>
                {useArvOvr&&<span className="text-brand-500 ml-2 font-semibold">(Override)</span>}
                &nbsp;→&nbsp; 70% Basis: <strong>{fmt$(activeARV?Math.round(activeARV*0.7):null)}</strong>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-stone-50">
                      {["Tier","Repairs","MAO (to Buyer)","Assign (10%)","Net to Seller"].map(h=>(
                        <th key={h} className={`px-3 py-2.5 text-xs font-semibold text-stone-400 uppercase ${h==="Tier"?"text-left":"text-right"}`}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(["light","medium","heavy"] as const).map(tier=>{
                      const mao={light:mL,medium:mM,heavy:mH}[tier];
                      return (
                        <tr key={tier} className="border-t border-stone-100">
                          <td className="px-3 py-3">{badge(TC[tier],TL[tier])}</td>
                          <td className="px-3 py-3 text-right">{fmt$(activeRep[tier])}</td>
                          <td className="px-3 py-3 text-right font-bold">{mao?fmt$(mao.wMao):"—"}</td>
                          <td className="px-3 py-3 text-right text-stone-400">{mao?fmt$(mao.assign):"—"}</td>
                          <td className="px-3 py-3 text-right font-bold text-green-700">{mao?fmt$(mao.wmao):"—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 bg-green-50 border border-green-100 rounded-lg p-3 text-sm text-green-800">
                📌 Seller net range: <strong>{fmt$(mH?.wmao)}</strong> – <strong>{fmt$(mL?.wmao)}</strong>
              </div>
            </div>
          )}

          {/* ══ NOVATION ══ */}
          {tab==="Novation"&&(
            <div className="card">
              <h2 className="font-bold mb-1">🔑 Novation Analysis</h2>
              <p className="text-xs text-stone-400 mb-4">MAO = (ARV × 90%) − AC(6%) − NF(10%) − Repairs</p>
              <div className="grid grid-cols-3 gap-3 mb-4">
                {[["EBSP (ARV)",activeARV],["Agent Comm (6%)",mL?.ac],["Novation Fee (10%)",mL?.nf]].map(([l,v])=>(
                  <div key={String(l)} className="bg-stone-50 rounded-lg p-3">
                    <div className="text-xs text-stone-400 uppercase tracking-wide">{l}</div>
                    <div className="text-xl font-bold">{fmt$(v as number)}</div>
                  </div>
                ))}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-stone-50">
                      {["Tier","Repairs","Novation MAO"].map(h=>(
                        <th key={h} className={`px-3 py-2.5 text-xs font-semibold text-stone-400 uppercase ${h==="Tier"?"text-left":"text-right"}`}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(["light","medium","heavy"] as const).map(tier=>{
                      const mao={light:mL,medium:mM,heavy:mH}[tier];
                      return (
                        <tr key={tier} className="border-t border-stone-100">
                          <td className="px-3 py-3">{badge(TC[tier],TL[tier])}</td>
                          <td className="px-3 py-3 text-right">{fmt$(activeRep[tier])}</td>
                          <td className="px-3 py-3 text-right font-bold text-brand-600">{mao?fmt$(mao.novMao):"—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 bg-orange-50 border border-orange-100 rounded-lg p-3 text-sm text-orange-800">
                📌 Novation MAO range: <strong>{fmt$(mH?.novMao)}</strong> – <strong>{fmt$(mL?.novMao)}</strong>
              </div>
            </div>
          )}

          {/* ══ SENSITIVITY ══ */}
          {tab==="Sensitivity"&&(
            <div className="space-y-4">
              <div className="card">
                <h2 className="font-bold mb-4">📈 Profit Sensitivity</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-stone-50">
                        {["Scenario","Light","Medium","Heavy"].map(h=>(
                          <th key={h} className={`px-3 py-2.5 text-xs font-semibold text-stone-400 uppercase ${h==="Scenario"?"text-left":"text-right"}`}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {activeARV&&[
                        {l:"WH @ 75% ARV", fn:(r:number)=>Math.round(activeARV*0.75-r)},
                        {l:"WH @ 70% ARV", fn:(r:number)=>Math.round(activeARV*0.70-r)},
                        {l:"Nov @ 90% ARV",fn:(r:number)=>Math.round(activeARV*0.9-Math.round(activeARV*.06)-Math.round(activeARV*.1)-r)},
                        {l:"Nov @ 85% ARV",fn:(r:number)=>Math.round(activeARV*0.85-Math.round(activeARV*.06)-Math.round(activeARV*.1)-r)},
                      ].map(({l,fn})=>(
                        <tr key={l} className="border-t border-stone-100">
                          <td className="px-3 py-3">{l}</td>
                          <td className="px-3 py-3 text-right font-semibold text-green-700">{fmt$(fn(activeRep.light))}</td>
                          <td className="px-3 py-3 text-right font-semibold text-amber-600">{fmt$(fn(activeRep.medium))}</td>
                          <td className="px-3 py-3 text-right font-semibold text-red-700">{fmt$(fn(activeRep.heavy))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="card">
                <h3 className="font-bold mb-3">📘 Acronym Reference</h3>
                <div className="grid grid-cols-2 gap-2 text-sm text-stone-600">
                  {[["ARV","After Repair Value"],["MAO","Max Allowable Offer"],["WMAO","Wholesale MAO (net to seller)"],["EBSP","End Buyer Sale Price"],["AC","Agent Commissions (6%)"],["NF","Novation Fee (10%)"],["PPSF","Price Per Square Foot"],["AVM","Automated Valuation Model"]].map(([k,v])=>(
                    <div key={k}><strong>{k}</strong> — {v}</div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </>)}

        <p className="text-center text-xs text-stone-400 pb-4">
          Deal Analyzer Pro · Data by RentCast · Map by OpenStreetMap · For investor use only
        </p>
      </div>
    </div>
  );
}
