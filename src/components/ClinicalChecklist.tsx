"use client";
import { useState } from "react";
export function ClinicalChecklist({ slug, label, questions }: { slug: string; label: string; questions: string[] }) {
  const [selected,setSelected]=useState<string[]>([]);
  const [message,setMessage]=useState("");
  const key=`acoustic-consultation-v1:${slug}`;
  function save() {
    try { localStorage.setItem(key,JSON.stringify(selected)); setMessage("Checklist saved on this device."); }
    catch { setMessage("Device storage is unavailable. You can still download your checklist."); }
  }
  function restore() {
    try {
      const stored:unknown=JSON.parse(localStorage.getItem(key) ?? "[]");
      if (!Array.isArray(stored) || stored.some(q=>typeof q !== "string")) throw new Error("invalid-checklist");
      setSelected(stored.filter((q):q is string=>typeof q === "string" && questions.includes(q)));
      setMessage("Saved checklist loaded.");
    } catch { setMessage("The saved checklist could not be loaded. Select your questions again."); }
  }
  function clear() {
    try { localStorage.removeItem(key); setSelected([]); setMessage("Checklist cleared from this device."); }
    catch { setMessage("Device storage is unavailable; the saved checklist could not be cleared."); }
  }
  function download() {
    const text=[`Questions to ask about ${label}`,"",...selected.map(q=>`- ${q}`)].join("\n");
    const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
    const link=document.createElement("a"); link.href=url; link.download="sound-care-consultation.txt"; link.click(); URL.revokeObjectURL(url);
    setMessage("Checklist downloaded.");
  }
  return <section className="topic-panel" aria-labelledby="consultation-h"><h2 id="consultation-h">Questions for your clinician</h2><p className="topic-note-text">Tick the ones you want to ask. They stay on this device.</p>
    <fieldset className="checklist"><legend className="visually-hidden">Questions to discuss</legend>{questions.map((q,i)=><label className="row" key={q}><input type="checkbox" id={`consultation-${i}`} checked={selected.includes(q)} onChange={e=>setSelected(previous=>e.target.checked ? [...previous,q] : previous.filter(x=>x!==q))}/>{q}</label>)}</fieldset>
    <div className="checklist-actions"><button className="btn btn-secondary" onClick={download} disabled={!selected.length}>Download checklist</button><button className="btn btn-secondary" onClick={save}>Save checklist</button></div>
    <div className="checklist-more"><button className="link-button" onClick={restore}>Load saved checklist</button><button className="link-button" onClick={clear}>Clear checklist</button></div><p role="status" className="meta m-0">{message}</p>
  </section>;
}
