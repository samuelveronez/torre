import {useRef,useState} from 'react';
import {ArrowDown,ArrowUp,Trash2} from 'lucide-react';
import {maxSubtaskTitle,type Subtask} from './subtaskModel';

type Props={
 item:Subtask;
 first:boolean;
 last:boolean;
 onRename:(title:string)=>Promise<boolean>;
 onToggle:()=>void;
 onMove:(direction:-1|1)=>void;
 onRemove:()=>void;
 onEditing:(editing:boolean)=>void;
};

export function SubtaskRow({item,first,last,onRename,onToggle,onMove,onRemove,onEditing}:Props){
 // null = sem edição em andamento; mostra o título salvo.
 const [draft,setDraft]=useState<string|null>(null);
 const saving=useRef(false);
 function edit(value:string|null){
  setDraft(value);
  onEditing(value!==null&&value.trim()!==item.title);
 }
 async function commit(){
  if(draft===null||saving.current)return;
  const title=draft.trim();
  if(!title||title===item.title){
   edit(null);
   return;
  }
  saving.current=true;
  const saved=await onRename(title);
  saving.current=false;
  // Em caso de falha, o texto digitado continua no campo.
  if(saved)edit(null);
 }
 return <li className="st-row" data-done={item.done||undefined}>
  <label className="st-check"><input className="cb" type="checkbox" checked={item.done} aria-label={`${item.done?'Reabrir':'Concluir'} subtarefa ${item.title}`} onChange={onToggle}/></label>
  <input className="st-title" aria-label={`Título da subtarefa ${item.title}`} maxLength={maxSubtaskTitle} value={draft??item.title} onChange={e=>edit(e.target.value)} onBlur={()=>void commit()} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.blur();}}}/>
  <button type="button" className="btn btn-g btn-i st-tool" disabled={first} aria-label={`Subir ${item.title}`} title="Subir" onClick={()=>onMove(-1)}><ArrowUp size={14} aria-hidden="true"/></button>
  <button type="button" className="btn btn-g btn-i st-tool" disabled={last} aria-label={`Descer ${item.title}`} title="Descer" onClick={()=>onMove(1)}><ArrowDown size={14} aria-hidden="true"/></button>
  <button type="button" className="btn btn-g btn-i st-tool" aria-label={`Remover ${item.title}`} title="Remover" onClick={onRemove}><Trash2 size={14} aria-hidden="true"/></button>
 </li>;
}
