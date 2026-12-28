import {useEffect,useState} from 'react';
import {ChevronDown,Link2,Search} from 'lucide-react';
import {priorities,type Priority} from '@/priority';
import type {Task} from '@/task';
import {LinkPicker} from './LinkPicker';
import {LinkedTaskRow} from './LinkedTaskRow';
import {linkedGroups,linkedSummary} from './linkedTasksModel';

export type NewAction={title:string;priority:Priority;due:string};
type Props={
 themeId:string;
 tasks:Task[];
 radarId?:string;
 today:string;
 onOpen:(id:string)=>void;
 onComplete:(id:string)=>Promise<unknown>;
 onReopen:(id:string)=>Promise<unknown>;
 onLink:(taskId:string,themeId:string|null)=>Promise<boolean>;
 onCreate:(action:NewAction)=>Promise<boolean>;
 /** Avisa o painel que há uma tarefa digitada e ainda não criada. */
 onDraft:(pending:boolean)=>void;
};
const searchFrom=8;

/** Tarefas vinculadas ao tema: consulta por situação, conclusão, vínculo e criação. */
export function LinkedTasks({themeId,tasks,radarId,today,onOpen,onComplete,onReopen,onLink,onCreate,onDraft}:Props){
 const [query,setQuery]=useState('');
 const [showDone,setShowDone]=useState(false);
 const [linking,setLinking]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [completedId,setCompletedId]=useState('');
 const [title,setTitle]=useState('');
 const [priority,setPriority]=useState<Priority>('none');
 const [due,setDue]=useState('');
 const summary=linkedSummary(tasks,themeId,today);
 const groups=linkedGroups(tasks,themeId,today,query);
 // Só aparece se a conclusão foi mesmo salva.
 const completed=tasks.find(task=>task.id===completedId&&task.done);
 const pending=!!title.trim();
 useEffect(()=>{onDraft(pending);},[pending]);

 async function run(action:()=>Promise<void>){
  if(busy)return;
  setBusy(true);
  setMessage('');
  try{
   await action();
  }finally{
   setBusy(false);
  }
 }
 const toggle=(task:Task)=>run(async()=>{
  setCompletedId('');
  if(task.done){
   await onReopen(task.id);
   return;
  }
  await onComplete(task.id);
  setCompletedId(task.id);
 });
 const link=(taskId:string,target:string|null)=>run(async()=>{
  const saved=await onLink(taskId,target);
  setMessage(saved?(target?'Tarefa vinculada ao tema.':'Tarefa desvinculada.'):'Não foi possível alterar o vínculo. Tente novamente.');
  if(saved)setLinking(false);
 });
 function create(e:React.FormEvent){
  e.preventDefault();
  if(!title.trim())return;
  void run(async()=>{
   if(await onCreate({title:title.trim(),priority,due})){
    setTitle('');
    setPriority('none');
    setDue('');
   }else setMessage('Não foi possível criar a tarefa. Tente novamente.');
  });
 }

 return <>
  <section className="f" aria-label="Tarefas vinculadas">
   <div className="st-head">
    <h3 className="rd-section">Tarefas vinculadas</h3>
    {!linking&&<button type="button" className="btn btn-sm" onClick={()=>{setLinking(true);setMessage('');}}><Link2 size={14} aria-hidden="true"/>Vincular tarefa existente</button>}
   </div>
   {summary.total>0&&<>
    <div className="desc rd-line rd-meta">
     <span>{summary.done} de {summary.total} {summary.total===1?'concluída':'concluídas'}</span>
     {summary.late>0&&<span className="rd-alert">{summary.late} {summary.late===1?'atrasada':'atrasadas'}</span>}
     {summary.waiting>0&&<span>{summary.waiting} aguardando retorno</span>}
    </div>
    <div className="st-bar" aria-hidden="true"><i style={{width:`${summary.done/summary.total*100}%`}}/></div>
   </>}
   {linking&&<LinkPicker tasks={tasks} themeId={themeId} radarId={radarId} busy={busy} onPick={id=>void link(id,themeId)} onCancel={()=>setLinking(false)}/>}
   {message&&<span className="desc" role="status">{message}</span>}
   {completed&&<div className="desc st-note" role="status">“{completed.title}” concluída. <button type="button" className="btn btn-g btn-sm" disabled={busy} onClick={()=>void toggle(completed)}>Reabrir</button></div>}
   {summary.total>=searchFrom&&<div className="rd-search">
    <Search size={14} aria-hidden="true"/>
    <input className="inp" type="search" aria-label="Buscar nas tarefas vinculadas" placeholder="Buscar nas tarefas vinculadas" value={query} onChange={e=>setQuery(e.target.value)}/>
   </div>}
   {!summary.total&&<p className="desc">Nenhuma tarefa vinculada. Crie uma abaixo ou vincule uma existente.</p>}
   {summary.total>0&&!groups.length&&<p className="desc">Nenhuma tarefa encontrada com essa busca.</p>}
   {groups.map(group=>{
    const done=group.key==='done';
    const open=!done||showDone||!!query.trim();
    return <section key={group.key} aria-label={group.title}>
     <h4 className="rd-task-group">
      {done
       ? <button type="button" className="rd-toggle" aria-expanded={open} disabled={!!query.trim()} onClick={()=>setShowDone(!showDone)}><ChevronDown size={14} aria-hidden="true"/>{group.title} <span>{group.items.length}</span></button>
       : <span className={group.key==='late'?'rd-alert':undefined}>{group.title} <span>{group.items.length}</span></span>}
     </h4>
     {open&&<ul className="st-list">{group.items.map(task=><LinkedTaskRow key={task.id} task={task} today={today} busy={busy} onOpen={()=>onOpen(task.id)} onToggle={()=>void toggle(task)} onUnlink={()=>void link(task.id,null)}/>)}</ul>}
    </section>;
   })}
  </section>
  <form className="f" onSubmit={create} aria-label="Criar tarefa vinculada">
   <label className="lab" htmlFor="radar-action-title">Criar tarefa vinculada</label>
   <input id="radar-action-title" className="inp" placeholder="O que precisa ser feito?" maxLength={180} value={title} onChange={e=>setTitle(e.target.value)}/>
   <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
    <select className="inp" style={{width:'auto'}} aria-label="Prioridade da tarefa" value={priority} onChange={e=>setPriority(e.target.value as Priority)}>
     {priorities.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}
    </select>
    <input className="inp" style={{width:'auto'}} type="date" aria-label="Vencimento da tarefa" value={due} onChange={e=>setDue(e.target.value)}/>
    <button type="submit" className="btn" disabled={!title.trim()||busy}>Criar tarefa</button>
   </div>
   <span className="desc" style={{fontSize:13}}>A tarefa aparece em Tarefas e no planejamento; o tema continua no Radar.</span>
  </form>
 </>;
}
