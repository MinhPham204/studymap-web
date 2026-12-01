import { useEffect, useState, useRef, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { FaBookmark, FaRegBookmark, FaFlag, FaRegFlag, FaEdit, FaTrash, FaBook, FaLink } from "react-icons/fa";
import PageHeader from "../components/PageHeader/PageHeader";
import { communityDate } from "../features/community/community-display";
import { Link } from "react-router-dom";
import { useAppSelector } from "../store/hooks";
import { MyLearningService } from "../service/my-learning.service";
import { getErrorMessage } from "../features/learning/utils/error-handler";
import type { MyLearningFilter, MyLearningItem, MyLearningLegacyNote, MyLearningSaveRequest } from "../types/dto/my-learning";
import "../features/learning/my-learning/my-learning.css";

function MyLearningBody() {
  const [deleting,setDeleting]=useState<MyLearningItem>();
  const [actionError,setActionError]=useState("");
  const [errorItem,setErrorItem]=useState<string>();
  const [legacyRevision,setLegacyRevision]=useState(0);
  const deleteTrigger=useRef<HTMLElement|null>(null), dialog=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(!deleting)return;const original=deleteTrigger.current;dialog.current?.querySelector<HTMLButtonElement>('button')?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();setDeleting(undefined);}if(e.key==='Tab'){const controls=dialog.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');if(!controls?.length){e.preventDefault();dialog.current?.focus();return;}const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};document.addEventListener('keydown',key);return()=>{document.removeEventListener('keydown',key);original?.focus();};},[deleting]);
  const loadedContext=useRef<string|undefined>(undefined);
  const restoreAction=useRef<{id:string;action:string}|undefined>(undefined);
  const [filter,setFilter]=useState<MyLearningFilter>("ALL");
  const [search,setSearch]=useState("");
  const [query,setQuery]=useState("");
  const [page,setPage]=useState(1);
  const [pages,setPages]=useState(0);
  const [items,setItems]=useState<MyLearningItem[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [revision,setRevision]=useState(0);
  const [busy,setBusy]=useState(false);
  const [editing,setEditing]=useState<string>();
  const [draft,setDraft]=useState("");
  const [legacy,setLegacy]=useState<MyLearningLegacyNote[]>([]);
  const [legacyPage,setLegacyPage]=useState(1);
  const [legacyPages,setLegacyPages]=useState(0);
  const [legacyLoading,setLegacyLoading]=useState(true);
  const [legacyError,setLegacyError]=useState("");
  useLayoutEffect(()=>{const target=restoreAction.current;if(!target||busy)return;const card=[...document.querySelectorAll<HTMLElement>('[data-ml-item]')].find(el=>el.dataset.mlItem===target.id);card?.querySelector<HTMLButtonElement>('[data-ml-action="'+target.action+'"]')?.focus();},[items,busy]);
  useEffect(()=>{const timeout=setTimeout(()=>{setQuery(search.trim());setPage(1);},300);return()=>clearTimeout(timeout);},[search]);
  useEffect(()=>{
    let active=true;const context=JSON.stringify([filter,query,page]);const changed=loadedContext.current!==context;loadedContext.current=context;if(changed){restoreAction.current=undefined;setLoading(true);}setError("");
    MyLearningService.getItems({filter,q:query||undefined,page}).then(response=>{
      if(!response.result)throw new Error("Saved items are unavailable.");
      if(active){if(response.result.data.length===0&&page>1){setPage(value=>value-1);return;}setItems(response.result.data);setPages(response.result.totalPages);}
    }).catch(failure=>{if(active)setError(getErrorMessage(failure));}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[filter,query,page,revision]);
  useEffect(()=>{
    let active=true;setLegacyLoading(true);setLegacyError("");
    MyLearningService.getLegacyNotes(legacyPage).then(response=>{if(!response.result)throw new Error("Roadmap notes are unavailable.");if(active){setLegacy(response.result.data);setLegacyPages(response.result.totalPages);}})
      .catch(failure=>{if(active)setLegacyError(getErrorMessage(failure));}).finally(()=>{if(active)setLegacyLoading(false);});
    return()=>{active=false;};
  },[legacyPage,legacyRevision]);
  async function update(item:MyLearningItem,patch:Pick<MyLearningSaveRequest,"bookmarked"|"needsReview"|"note">) {
    const action=(document.activeElement as HTMLElement)?.dataset.mlAction;restoreAction.current=action?{id:item.id,action}:undefined;
    setErrorItem(item.id);setBusy(true);setActionError("");
    try {await MyLearningService.saveState({roadmapId:item.roadmapId,nodeId:item.nodeId,...(item.resourceUrl?{resourceUrl:item.resourceUrl}:{}),...(item.allocationId?{allocationId:item.allocationId}:{}),...patch});if(patch.note===undefined)setEditing(undefined);setRevision(value=>value+1);}
    catch(failure){setActionError(getErrorMessage(failure));}finally{setBusy(false);}
  }
  async function remove(item:MyLearningItem) {
    setBusy(true);setActionError("");
    try {await MyLearningService.deleteItem(item.id);setDeleting(undefined);if(items.length===1&&page>1)setPage(value=>value-1);else setRevision(value=>value+1);}
    catch(failure){setActionError(getErrorMessage(failure));}finally{setBusy(false);}
  }

  const labels={AVAILABLE:"",CHANGED:"Source changed",NODE_REMOVED:"Node removed",ACCESS_LOST:"Access lost",ROADMAP_UNAVAILABLE:"Roadmap unavailable"};
  const explanations={AVAILABLE:"",CHANGED:"This content has changed since you saved it.",NODE_REMOVED:"This node is no longer in the roadmap.",ACCESS_LOST:"You no longer have access to this roadmap.",ROADMAP_UNAVAILABLE:"This roadmap is no longer available."};
  return <main className="my-learning ml-page">
    <PageHeader eyebrow="Private study space" title="My Learning" description="Your private bookmarks, review list and notes."/>
    <div className="ml-toolbar"><label><span className="ml-sr-only">Search saved items</span><input placeholder="Search saved items" maxLength={100} value={search} onChange={event=>setSearch(event.target.value)}/></label><div role="group" aria-label="Saved item filters" className="ml-filters">{([['ALL','All'],['BOOKMARKED','Bookmarks'],['NEEDS_REVIEW','Needs review'],['NOTES','Notes']] as const).map(([value,label])=><button key={value} aria-pressed={filter===value} onClick={()=>{setFilter(value);setPage(1);}}>{label}</button>)}</div></div>
    {loading?<div role="status" aria-label="Loading saved items" className="ml-skeleton"/>:error?<div role="alert" className="ml-empty">Could not load saved items.<button onClick={()=>setRevision(v=>v+1)}>Try again</button></div>:items.length===0?<section className="ml-empty">{filter==='ALL'&&!query&&!search?<><h2>No saved items yet</h2><p>Bookmark a lesson, mark it for review, or write a private note while studying.</p><Link className="ml-primary" to="/dashboard#public-roadmaps">Explore roadmaps</Link></>:<><h2>No matching items</h2><p>{search?'No saved items match “'+search+'”.':'Try another filter.'}</p><button onClick={()=>{setSearch('');setQuery('');setFilter('ALL');setPage(1);}}>Clear filters</button></>}</section>:<>
      <ul className="ml-items">{items.map(item=>{
        const available=item.sourceStatus==='AVAILABLE'||item.sourceStatus==='CHANGED';
        const params=new URLSearchParams();if(item.classId)params.set('classId',item.classId);if(item.allocationId)params.set('allocationId',item.allocationId);
        const open='/roadmap/'+encodeURIComponent(item.roadmapId)+(params.size?'?'+params:'');
        const name=item.resourceTitle||item.nodeLabel||'Saved node';
        return <li key={item.id} data-ml-item={item.id} className={'ml-item '+(!available?'ml-unavailable ':'')+'ml-source-'+item.sourceStatus}>
          <div className="ml-item-icon">{item.targetType==='RESOURCE'?<FaLink/>:<FaBook/>}</div><div className="ml-item-content"><div className="ml-item-heading"><h2>{name}</h2>{item.bookmarked&&<span className="ml-badge"><FaBookmark/> Bookmarked</span>}{item.needsReview&&<span className="ml-badge ml-warning"><FaFlag/> Needs review</span>}{labels[item.sourceStatus]&&<span className={'ml-badge ml-status-'+item.sourceStatus}>{labels[item.sourceStatus]}</span>}</div>
          <p className="ml-muted ml-roadmap-name">{item.roadmapName||'Saved roadmap'} {item.classId&&<span className="ml-badge">Class</span>} · Updated {relativeTime(item.updatedAt)}</p>
          </div>
          <div className="ml-item-detail">
          {explanations[item.sourceStatus]&&<p className="ml-source-message">{explanations[item.sourceStatus]}</p>}
          {item.note&&<NotePreview note={item.note}/>}
          {editing===item.id&&available&&<form onSubmit={event=>{event.preventDefault();void update(item,{note:draft});}}><label>Edit private note<textarea maxLength={50000} disabled={busy} value={draft} onChange={event=>setDraft(event.target.value)}/></label>{actionError&&<p role="alert">{actionError}</p>}<div className="ml-form-actions"><button type="button" disabled={busy} onClick={()=>setEditing(undefined)}>Cancel</button><button data-ml-action="save-note" className="ml-primary" disabled={busy}>{busy?'Saving...':'Save note'}</button></div></form>}
          </div>
          <div className="ml-icon-actions">{available&&<>
          <button data-ml-action="bookmark" title={item.bookmarked?'Remove bookmark':'Add bookmark'} aria-label={item.bookmarked?'Remove bookmark':'Add bookmark'} disabled={busy} aria-pressed={item.bookmarked} onClick={()=>void update(item,{bookmarked:!item.bookmarked})}>{item.bookmarked?<FaBookmark/>:<FaRegBookmark/>}</button>
          <button data-ml-action="review" title={item.needsReview?'Clear review flag':'Mark for review'} aria-label={item.needsReview?'Clear review flag':'Mark for review'} disabled={busy} aria-pressed={item.needsReview} onClick={()=>void update(item,{needsReview:!item.needsReview})}>{item.needsReview?<FaFlag/>:<FaRegFlag/>}</button>
          <button data-ml-action="note" title={item.note?'Edit note':'Add note'} aria-label={item.note?'Edit note':'Add note'} disabled={busy} onClick={()=>{setActionError('');setEditing(item.id);setDraft(item.note??'');}}><FaEdit/></button></>}
          <button title="Delete saved item" aria-label="Delete saved item" aria-disabled={busy} onClick={event=>{if(busy)return;deleteTrigger.current=event.currentTarget;setActionError('');setDeleting(item);}}><FaTrash/></button></div>
          <footer className="ml-item-footer">{available?<Link className="ml-primary" to={open}>Open roadmap <span aria-hidden="true">→</span></Link>:<span className="ml-muted">Unavailable</span>}</footer>
          {actionError&&errorItem===item.id&&editing!==item.id&&!deleting&&<p role="alert">{actionError}</p>}
        </li>;
      })}</ul>
      <Pager page={page} pages={pages} busy={busy} onPage={setPage} label="Saved items pagination"/>
    </>}
    <section aria-label="Roadmap notes" className="ml-legacy"><h2>Roadmap notes</h2><p className="ml-muted">Read-only notes saved at roadmap level.</p>{legacyLoading?<div role="status" aria-label="Loading roadmap notes" className="ml-skeleton"/>:legacyError?<p role="alert">Could not load roadmap notes.<button onClick={()=>setLegacyRevision(v=>v+1)}>Try again</button></p>:legacy.length?<ul>{legacy.map(note=><li key={note.id}><p className="ml-note-text">{note.note}</p><span className="ml-muted">Updated {relativeTime(note.updatedAt)}</span></li>)}</ul>:<p>No roadmap notes yet.</p>}
    {!legacyLoading&&!legacyError&&legacy.length>0&&<Pager page={legacyPage} pages={legacyPages} busy={false} onPage={setLegacyPage} label="Roadmap notes pagination"/>}</section>
    {deleting&&createPortal(<div className="ml-dialog-overlay"><div ref={dialog} role="dialog" tabIndex={-1} aria-modal="true" aria-labelledby="ml-delete-title" className="my-learning ml-delete-dialog"><h2 id="ml-delete-title">Delete this saved item?</h2><p>Your note will be removed. This can't be undone.</p><strong>{deleting.resourceTitle||deleting.nodeLabel||'Saved node'}</strong>{actionError&&<p role="alert">{actionError}</p>}<div className="ml-form-actions"><button disabled={busy} onClick={()=>setDeleting(undefined)}>Cancel</button><button className="ml-danger" disabled={busy} onClick={()=>void remove(deleting)}>Delete</button></div></div></div>,document.body)}
  </main>;
}
function relativeTime(value:string){const date=communityDate(value);if(!date)return 'Unknown date';const seconds=(date.getTime()-Date.now())/1000;const unit=Math.abs(seconds)<3600?'minute':Math.abs(seconds)<86400?'hour':'day';return new Intl.RelativeTimeFormat("en",{numeric:'auto'}).format(Math.round(seconds/(unit==='minute'?60:unit==='hour'?3600:86400)),unit);}
function NotePreview({note}:{note:string}){const [expanded,setExpanded]=useState(false),[long,setLong]=useState(false);const ref=useRef<HTMLParagraphElement>(null);useLayoutEffect(()=>{const measure=()=>{const el=ref.current;if(el)setLong(el.scrollHeight>parseFloat(getComputedStyle(el).lineHeight)*3+1);};measure();if(typeof ResizeObserver==='undefined')return;const observer=new ResizeObserver(measure);if(ref.current)observer.observe(ref.current);return()=>observer.disconnect();},[note]);return <div className="ml-note"><span>Note</span><p ref={ref} className={'ml-note-text '+(!expanded?'ml-note-clamp':'')}>{note}</p>{long&&<button onClick={()=>setExpanded(v=>!v)}>{expanded?'Show less':'Show more'}</button>}</div>;}
function Pager({page,pages,busy,onPage,label}:{page:number;pages:number;busy:boolean;onPage:(n:number)=>void;label:string}){if(pages<=1)return null;const numbers=pages<=7?Array.from({length:pages},(_,i)=>i+1):[1,...(page<=4?[2,3,4,5]:page>=pages-3?[pages-4,pages-3,pages-2,pages-1]:[page-1,page,page+1]),pages];return <nav aria-label={label} className="ml-pager"><button disabled={busy||page===1} onClick={()=>onPage(page-1)}>Previous</button>{numbers.map((n,i)=><span key={n}>{i>0&&n-numbers[i-1]>1&&<span aria-hidden="true">…</span>}<button aria-label={'Page '+n} aria-current={page===n?'page':undefined} disabled={busy} onClick={()=>onPage(n)}>{n}</button></span>)}<button disabled={busy||page>=pages} onClick={()=>onPage(page+1)}>Next</button></nav>;}
export default function MyLearningPage(){const userId=useAppSelector(state=>state.auth.user.profile?.uid);return <MyLearningBody key={userId??'anonymous'}/>;}
