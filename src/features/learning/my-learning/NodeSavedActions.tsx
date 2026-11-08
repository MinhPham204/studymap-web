import { useAppSelector } from "../../../store/hooks";
import { useEffect, useState, useRef, useId } from "react";
import { MyLearningService } from "../../../service/my-learning.service";
import { getErrorMessage } from "../utils/error-handler";
import type { MyLearningNodeState, MyLearningSaveRequest } from "../../../types/dto/my-learning";
import "./my-learning.css";
import { Link } from "react-router-dom";
import { createPortal } from "react-dom";
import { FaBookmark, FaRegBookmark, FaFlag, FaRegFlag, FaLock } from "react-icons/fa";

function NodeSavedActionsBody({roadmapId,nodeId,allocationId}: {roadmapId:string;nodeId:string;allocationId?:string}) {
  const [open,setOpen]=useState(false);
  const trigger=useRef<HTMLButtonElement>(null), popup=useRef<HTMLDivElement>(null);
  const popupId=useId();
  const [position,setPosition]=useState({top:0,left:8,width:340,maxHeight:400});
  useEffect(()=>{if(!open)return;const place=()=>{const r=trigger.current?.getBoundingClientRect();if(!r)return;const panel=trigger.current?.closest('[data-node-panel]')?.getBoundingClientRect();const leftEdge=Math.max(8,(panel?.left??0)+8);const rightEdge=Math.min(window.innerWidth-8,(panel?.right??window.innerWidth)-8);const width=Math.min(400,rightEdge-leftEdge);const top=Math.min(r.bottom+6,window.innerHeight-140);setPosition({top,left:Math.max(leftEdge,rightEdge-width),width,maxHeight:window.innerHeight-top-8});};place();const outside=(e:PointerEvent)=>{if(!popup.current?.contains(e.target as Node)&&!trigger.current?.contains(e.target as Node))setOpen(false);};const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false);trigger.current?.focus();}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape,true);window.addEventListener('resize',place);window.addEventListener('scroll',place,true);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape,true);window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);};},[open]);
  const [state,setState]=useState<MyLearningNodeState>({item:null,resources:[]});
  const noteDirty=useRef(false);
  const [note,setNote]=useState("");
  const [loadFailed,setLoadFailed]=useState(false);
  const [saved,setSaved]=useState(false);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    let active=true;setLoadFailed(false);setLoading(true);setError("");
    MyLearningService.getNodeState(roadmapId,nodeId,allocationId).then(response=>{
      if(!response.result)throw new Error("Saved items are unavailable.");
      if(active){setState(response.result);if(!noteDirty.current)setNote(response.result.item?.note??"");}
    }).catch(failure=>{if(active){setLoadFailed(true);setError(getErrorMessage(failure));}}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[roadmapId,nodeId,allocationId,revision]);
  async function save(patch:Pick<MyLearningSaveRequest,"bookmarked"|"needsReview"|"note">,resourceUrl?:string) {
    setSaving(true);setError("");setSaved(false);
    try {
      const response=await MyLearningService.saveState({roadmapId,nodeId,...(allocationId?{allocationId}:{}),...(resourceUrl?{resourceUrl}:{}),...patch});
      if(resourceUrl){const refreshed=await MyLearningService.getNodeState(roadmapId,nodeId,allocationId);if(!refreshed.result)throw new Error("Could not reload saved items.");setState(refreshed.result);}
      else setState(previous=>({...previous,item:response.result??null}));
      if(patch.note!==undefined){setNote(response.result?.note??"");noteDirty.current=false;setSaved(true);}
    }catch(failure){setError(getErrorMessage(failure));}finally{setSaving(false);}
  }
  const marked=!!(state.item?.bookmarked||state.item?.needsReview||state.item?.note);
  return <><button ref={trigger} data-saved={marked} type="button" className="node-saved-trigger" aria-expanded={open} aria-controls={popupId} onClick={()=>setOpen(v=>!v)}>{marked?<FaBookmark aria-hidden="true"/>:<FaRegBookmark aria-hidden="true"/>} Saved</button>{open&&createPortal(<div ref={popup} id={popupId} className="node-saved-popover" style={{position:"fixed",...position,zIndex:10000}}><section aria-label="My saved items" className="my-learning space-y-3">
    <h2>My saved items</h2><p className="ml-muted"><FaLock aria-hidden="true"/> Only you can read your notes and saved items.</p>
    {loading?<div className="ml-skeleton" role="status" aria-label="Loading saved items"/>:loadFailed?<div role="alert">Saved items are unavailable.<button onClick={()=>setRevision(v=>v+1)}>Reload saved items</button></div>:<>
      {error&&<div role="alert">{error}</div>}
      {error&&<button type="button" disabled={saving} onClick={()=>setRevision(value=>value+1)}>Reload saved items</button>}
      <div className="ml-saved-flags"><button type="button" disabled={saving||!!error} aria-pressed={state.item?.bookmarked??false} onClick={()=>void save({bookmarked:!state.item?.bookmarked})}>{state.item?.bookmarked?<FaBookmark aria-hidden="true"/>:<FaRegBookmark aria-hidden="true"/>}{state.item?.bookmarked?"Bookmarked":"Bookmark node"}</button>
      <button type="button" disabled={saving||!!error} aria-pressed={state.item?.needsReview??false} onClick={()=>void save({needsReview:!state.item?.needsReview})}>{state.item?.needsReview?<FaFlag aria-hidden="true"/>:<FaRegFlag aria-hidden="true"/>}Needs review</button></div>
      <form onSubmit={event=>{event.preventDefault();void save({note});}}><label>Private note<textarea placeholder="Write a private note..." maxLength={50000} disabled={saving} value={note} onChange={event=>{noteDirty.current=true;setNote(event.target.value);setSaved(false);}}/></label><div className="ml-form-actions"><span aria-live="polite">{saved?"Note saved":""}</span><button className="ml-primary" disabled={saving}>{saving?"Saving...":"Save note"}</button></div></form>
      {state.resources.length>0&&<div className="ml-resources"><h3>Node resources</h3><ul>{state.resources.map((resource,index)=><li key={`${resource.url}:${index}`} className="flex flex-wrap items-center justify-between gap-2"><span className="break-words">{resource.title}</span><button type="button" aria-label={`Bookmark resource ${resource.title}`} aria-pressed={resource.bookmarked} disabled={saving||!!error} onClick={()=>void save({bookmarked:!resource.bookmarked},resource.url)}>{resource.bookmarked?"Bookmarked":"Bookmark resource"}</button></li>)}</ul></div>}
    </>}
    {!loading&&!loadFailed&&<Link className="ml-all-link" to="/my-learning">View all in My Learning</Link>}
  </section></div>,document.body)}</>;
}

export default function NodeSavedActions(props: Parameters<typeof NodeSavedActionsBody>[0]) {
  const userId=useAppSelector(state=>state.auth.user.profile?.uid);
  return <NodeSavedActionsBody key={`${userId??"anonymous"}:${props.roadmapId}:${props.nodeId}:${props.allocationId??""}`} {...props}/>;
}
