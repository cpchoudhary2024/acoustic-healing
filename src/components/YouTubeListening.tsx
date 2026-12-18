/* eslint-disable @next/next/no-img-element -- Local cached 480 px poster frames avoid third-party thumbnail requests. */
"use client";
import { useRef,useState } from "react";
import videos from "@data/listening/youtube.json";
export function YouTubeListening({compact=false}:{compact?:boolean}) {
 const [error,setError]=useState("");
 const [selected,setSelected]=useState<string|null>(null);
 const trigger=useRef<HTMLButtonElement|null>(null);
 const playerHeading=useRef<HTMLHeadingElement|null>(null);
 const active=videos.find(v=>v.id===selected);
 const choices=compact ? videos.slice(0,3) : videos;
 function stop(){setSelected(null);trigger.current?.focus();}
 return <section className="stack" aria-label="YouTube listening choices"><header><p className="small-label">Independent creators · Optional video listening</p><h2>Piano and ambient music from independent creators.</h2><p>These performances are available through YouTube, separately from the recordings hosted here.</p><p className="meta">Nothing loads from YouTube until you choose a video. YouTube controls playback and may show ads. Start quietly.</p></header>
 <p role="status">{error}</p>
 {active && <div className="card stack youtube-active"><div className="row"><h3 ref={playerHeading} tabIndex={-1}>{active.label}</h3><button className="btn btn-secondary" onClick={stop}>Close video &amp; stop</button></div><iframe key={active.id} className="youtube-player" src={`https://www.youtube-nocookie.com/embed/${active.id}?autoplay=0&playsinline=1&rel=0`} title={`${active.label} by ${active.creator}`} allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen onError={()=>{setError("The embedded player could not load. Use Open on YouTube below.");setSelected(null);}}/><p className="meta">By <a href={active.creatorUrl} target="_blank" rel="noreferrer">{active.creator}</a> · <a href={active.sourceUrl} target="_blank" rel="noreferrer">Open on YouTube if playback is unavailable</a></p></div>}
 <ul className="grid grid-2 plain-list">{choices.map(video=><li key={video.id}><article className="card stack youtube-choice"><img src={video.poster} alt="" width={480} height={360} loading="lazy"/><p className="small-label">{video.mood}</p><h3>{video.label}</h3><p className="meta">{video.creator}</p><div className="row"><button className="btn btn-secondary" aria-pressed={selected===video.id} onClick={e=>{trigger.current=e.currentTarget;setError("");setSelected(video.id);requestAnimationFrame(()=>playerHeading.current?.focus());}}>Load video: {video.label}</button><a href={video.sourceUrl} target="_blank" rel="noreferrer">Open on YouTube</a></div></article></li>)}</ul>
 {!compact && <details className="disclosure"><summary>About these choices</summary><p>The selection includes piano and ambient recordings from independent creators. Full listening review is still pending. A video title may describe its creator&apos;s intended use; it does not establish a medical benefit or an endorsement by this project.</p></details>}
 </section>;
}

export function YouTubeListeningDrawer() {
 const [open,setOpen]=useState(false);
 return <details className="disclosure" onToggle={event=>setOpen(event.currentTarget.open)}><summary>Try longer YouTube music</summary>{open && <YouTubeListening compact/>}</details>;
}
