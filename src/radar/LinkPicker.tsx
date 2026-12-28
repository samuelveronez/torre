import {useState} from 'react';
import type {Task} from '@/task';
import {formatDue} from '@/ui-kit/format';
import {linkableTasks} from './radarModel';

type Props={tasks:Task[];themeId:string;radarId?:string;busy:boolean;onPick:(id:string)=>void;onCancel:()=>void};
const limit=30;

/** Busca de tarefas abertas para vincular ao tema. */
export function LinkPicker({tasks,themeId,radarId,busy,onPick,onCancel}:Props){
 const [search,setSearch]=useState('');
 const options=linkableTasks(tasks,themeId,radarId,search);
 return <div className="f" role="group" aria-label="Vincular tarefa existente">
  <input className="inp" type="search" aria-label="Buscar tarefa para vincular" placeholder="Buscar tarefa pelo título" autoFocus value={search} onChange={e=>setSearch(e.target.value)}/>
  <div className="rd-picker">
   {options.slice(0,limit).map(task=>{
    const other=task.radarTaskId?tasks.find(item=>item.id===task.radarTaskId):undefined;
    return <button key={task.id} type="button" className="btn btn-g btn-sm" disabled={busy} onClick={()=>onPick(task.id)}>
     <span>{task.title}</span>
     <span className="desc">{other?`Move de “${other.title}”`:formatDue(task.due)}</span>
    </button>;
   })}
   {!options.length&&<span className="desc">Nenhuma tarefa aberta encontrada.</span>}
   {options.length>limit&&<span className="desc">Mostrando {limit} de {options.length}; refine a busca.</span>}
  </div>
  <button type="button" className="btn btn-g btn-sm" style={{alignSelf:'flex-start'}} onClick={onCancel}>Cancelar vínculo</button>
 </div>;
}
