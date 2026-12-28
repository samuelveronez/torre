import {useEffect,useRef,useState} from 'react';
import {Plus} from 'lucide-react';
import {SubtaskRow} from './SubtaskRow';
import {maxSubtaskTitle,movedPosition,progressLabel,subtasksOf,subtaskTitles,type Subtask} from './subtaskModel';
import {useSubtasksContext} from './useSubtasks';

type Props={
 taskId:string;
 /** Avisa o painel que há texto digitado e ainda não salvo. */
 onDraft:(pending:boolean)=>void;
};

/** Lista de subtarefas dos editores de tarefa e de tema. Cada mudança é salva na hora. */
export function SubtaskSection({taskId,onDraft}:Props){
 const {items,progress,ready,error,reload,add,update,remove,restore}=useSubtasksContext();
 const [text,setText]=useState('');
 const [adding,setAdding]=useState(false);
 const [editing,setEditing]=useState<string[]>([]);
 const [removed,setRemoved]=useState<Subtask>();
 const input=useRef<HTMLInputElement>(null);
 const list=subtasksOf(items,taskId);
 const summary=progress[taskId];
 const pending=!!text.trim()||editing.length>0;

 useEffect(()=>{void reload();},[reload,taskId]);
 useEffect(()=>{onDraft(pending);},[pending]);

 async function submit(titles:string[]){
  if(!titles.length||adding)return;
  setAdding(true);
  const saved=await add(taskId,titles);
  setAdding(false);
  if(saved){
   setText('');
   input.current?.focus();
  }
 }
 function paste(e:React.ClipboardEvent){
  const titles=subtaskTitles(e.clipboardData.getData('text'));
  // Uma linha só segue o comportamento normal do campo.
  if(titles.length<2||text.trim())return;
  e.preventDefault();
  void submit(titles);
 }
 function markEditing(id:string,active:boolean){
  setEditing(current=>active?[...current.filter(value=>value!==id),id]:current.filter(value=>value!==id));
 }
 function move(id:string,direction:-1|1){
  const position=movedPosition(list,id,direction);
  if(position!==undefined)void update(id,{position});
 }
 async function drop(item:Subtask){
  markEditing(item.id,false);
  if(await remove(item.id))setRemoved(item);
 }
 async function undo(){
  if(removed&&await restore(removed))setRemoved(undefined);
 }

 // O painel de tarefa é um formulário: a digitação aqui não pode marcá-lo como alterado.
 return <div className="f" role="group" aria-label="Subtarefas" onChange={e=>e.stopPropagation()}>
  <div className="st-head">
   <span className="lab">Subtarefas</span>
   {summary&&<span className="desc">{progressLabel(summary)}</span>}
  </div>
  {summary&&<div className="st-bar" aria-hidden="true"><i style={{width:`${summary.done/summary.total*100}%`}}/></div>}
  {list.length>0&&<ul className="st-list">
   {list.map((item,index)=><SubtaskRow key={item.id} item={item} first={index===0} last={index===list.length-1}
    onRename={title=>update(item.id,{title})}
    onToggle={()=>void update(item.id,{done:!item.done})}
    onMove={direction=>move(item.id,direction)}
    onRemove={()=>void drop(item)}
    onEditing={active=>markEditing(item.id,active)}/>)}
  </ul>}
  <div className="st-add">
   <input ref={input} className="inp" aria-label="Nova subtarefa" placeholder="Adicionar subtarefa" maxLength={maxSubtaskTitle} disabled={!ready} readOnly={adding} value={text} onChange={e=>setText(e.target.value)} onPaste={paste} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();void submit(subtaskTitles(text));}}}/>
   <button type="button" className="btn" disabled={!ready||adding||!text.trim()} onClick={()=>void submit(subtaskTitles(text))}><Plus size={16} aria-hidden="true"/>Adicionar</button>
  </div>
  {removed&&<div className="desc st-note" role="status">Subtarefa removida: {removed.title}. <button type="button" className="btn btn-g btn-sm" onClick={()=>void undo()}>Desfazer remoção</button></div>}
  {error&&<div className="desc st-note" role="alert" style={{color:'var(--tc-danger)'}}>{error}{!ready&&<button type="button" className="btn btn-sm" onClick={()=>void reload()}>Tentar novamente</button>}</div>}
 </div>;
}
