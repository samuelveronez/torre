import {ArrowUpRight,Check,ChevronRight,Flag,Target} from 'lucide-react';
import {TaskActionMenu} from '../TaskActionMenu';
import type {Task} from '../task';
import {durationText} from '@/duration';

type Props={
 task:Task;
 position:number;
 total:number;
 onNext:()=>void;
 onOpen:(id:string)=>void;
 onComplete:(id:string)=>void;
 onPlan:(id:string)=>void;
 onFocus:(task:Task)=>void;
};

export function FocusCard({task,position,total,onNext,onOpen,onComplete,onPlan,onFocus}:Props){
 return <article className="dh-focus" aria-label="Tarefa em destaque">
  <div className="dh-focus-top">
   <span className="dh-tag"><Target size={14} aria-hidden="true"/>Seu próximo passo</span>
   <TaskActionMenu task={task} onOpen={onOpen} onPlan={onPlan} focused onFocus={()=>onFocus(task)}/>
  </div>
  <div className="dh-focus-body">
   <div className="dh-meta">
    <span>{task.area}</span>
    {durationText(task)&&<><span aria-hidden="true">·</span><span>{durationText(task)}</span></>}
    {task.priority==='high'&&<span className="dh-flag"><Flag size={12} aria-hidden="true"/>Prioridade alta</span>}
   </div>
   <h2>{task.title}</h2>
   {task.description?.trim()&&<p>{task.description}</p>}
  </div>
  <div className="dh-focus-foot">
   <button type="button" className="btn btn-p" onClick={()=>onComplete(task.id)}><Check size={16} aria-hidden="true"/>Concluir tarefa</button>
   <button type="button" className="btn btn-g" onClick={()=>onOpen(task.id)}>Abrir tarefa<ArrowUpRight size={16} aria-hidden="true"/></button>
   {total>1&&<span className="dh-position">
    {position+1} de {total} em foco
    <button type="button" className="btn btn-g btn-sm btn-i" aria-label="Próxima tarefa em foco" onClick={onNext}><ChevronRight size={14} aria-hidden="true"/></button>
   </span>}
  </div>
 </article>;
}
