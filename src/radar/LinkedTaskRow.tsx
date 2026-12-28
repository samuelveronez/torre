import {Unlink} from 'lucide-react';
import {priorities} from '@/priority';
import {SubtaskBadge} from '@/subtasks/SubtaskBadge';
import type {Task} from '@/task';
import {formatDue} from '@/ui-kit/format';
import {isLate} from './linkedTasksModel';

type Props={
 task:Task;
 today:string;
 busy:boolean;
 onOpen:()=>void;
 onToggle:()=>void;
 onUnlink:()=>void;
};

const shortDate=(day:string)=>new Date(day+'T12:00:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});

export function LinkedTaskRow({task,today,busy,onOpen,onToggle,onUnlink}:Props){
 const priority=task.priority&&task.priority!=='none'?priorities.find(p=>p.value===task.priority)?.label:'';
 const waiting=!task.done&&task.situation==='waiting';
 const followLate=waiting&&!!task.followUp&&task.followUp<today;
 return <li className="rd-task" data-done={task.done||undefined}>
  <label className="st-check"><input className="cb" type="checkbox" checked={task.done} disabled={busy} aria-label={`${task.done?'Reabrir':'Concluir'} ${task.title}`} onChange={onToggle}/></label>
  <div className="rd-task-main">
   <button type="button" className="trk-title" onClick={onOpen}>{task.title}</button>
   {task.description&&<p className="desc rd-task-desc">{task.description}</p>}
   <div className="desc rd-line rd-meta">
    {task.done
     ? task.completedAt&&<span>Concluída em {new Date(task.completedAt).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}</span>
     : <span className={isLate(task,today)?'rd-alert':undefined}>{task.due?`Prazo ${isLate(task,today)?shortDate(task.due):formatDue(task.due).toLocaleLowerCase('pt-BR')}`:'Sem prazo'}</span>}
    {!task.done&&priority&&<span>Prioridade {priority.toLocaleLowerCase('pt-BR')}</span>}
    {waiting&&<span>Aguardando {task.waitingFor}</span>}
    {waiting&&task.followUp&&<span className={followLate?'rd-alert':undefined}>Acompanhar {shortDate(task.followUp)}</span>}
    <SubtaskBadge taskId={task.id}/>
   </div>
  </div>
  <button type="button" className="btn btn-g btn-i" aria-label={`Desvincular ${task.title}`} title="Desvincular do tema" disabled={busy} onClick={onUnlink}><Unlink size={14} aria-hidden="true"/></button>
 </li>;
}
