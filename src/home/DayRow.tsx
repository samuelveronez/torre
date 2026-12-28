import {Flag,Target} from 'lucide-react';
import {TaskActionMenu} from '../TaskActionMenu';
import {writeTaskDrag} from '../taskDrag';
import type {Label} from '../features';
import type {Task} from '../task';
import {statusText} from './DayTasks';
import {followUpText} from './dayModel';
import {durationText,titleWithDuration} from '@/duration';
import {SubtaskBadge} from '@/subtasks/SubtaskBadge';

type Props={
 task:Task;
 labels:Label[];
 day:string;
 showArea:boolean;
 featured?:boolean;
 isNew?:boolean;
 onOpen:(id:string)=>void;
 onComplete:(id:string)=>void;
 onReopen:(id:string)=>void;
 onPlan:(id:string)=>void;
 onFocus:(task:Task)=>void;
};

function startDrag(e:React.DragEvent,task:Task){
 writeTaskDrag(e.dataTransfer,[task.id]);
 const ghost=document.createElement('div');
 ghost.className='task-drag-ghost';
 ghost.textContent=titleWithDuration(task);
 document.body.appendChild(ghost);
 e.dataTransfer.setDragImage(ghost,12,12);
 setTimeout(()=>ghost.remove(),0);
}

export function DayRow({task,labels,day,showArea,featured,isNew,onOpen,onComplete,onReopen,onPlan,onFocus}:Props){
 const taskLabels=labels.filter(l=>task.labelIds?.includes(l.id));
 const waiting=!task.done&&task.situation==='waiting';
 const followUp=waiting&&task.followUp?followUpText(task.followUp,day):undefined;
 const status=task.done?{text:'Concluída',color:undefined}:waiting?{text:`Depende de ${task.waitingFor||'—'}`,color:undefined}:statusText(task,day);
 const focused=task.focusDate===day;
 return <article className="dh-task" data-task-id={task.id} data-featured={featured||undefined} data-new={isNew||undefined} data-done={task.done||undefined} draggable onDragStart={e=>startDrag(e,task)} title="Arraste para uma label">
  <label className="dh-check">
   <input className="cb" type="checkbox" checked={task.done} aria-label={`${task.done?'Reabrir':'Concluir'} ${task.title}`} onChange={()=>task.done?onReopen(task.id):onComplete(task.id)}/>
  </label>
  <div className="dh-task-main">
   <button type="button" className="trk-title" aria-label={`Editar ${task.title}`} onClick={()=>onOpen(task.id)}>{task.title}</button>
   <div className="dh-meta">
    {featured&&<span className="dh-featured"><Target size={12} aria-hidden="true"/>Em destaque</span>}
    {showArea&&<span>{task.area}</span>}
    {taskLabels.map(l=><span key={l.id} className="dh-label"><span className="dot" style={{background:l.color}}/>{l.name}</span>)}
    <SubtaskBadge taskId={task.id}/>
    {status.text&&<span style={{color:status.color}}>{status.text}</span>}
    {followUp&&<span className={followUp.late?'dh-danger':undefined}>{followUp.text}</span>}
    {task.priority==='high'&&!task.done&&<span className="dh-flag"><Flag size={12} aria-hidden="true"/>Alta</span>}
    {isNew&&<span><span className="badge b-b">Nova</span></span>}
    {task.completionPending&&<span>Conclusão pendente</span>}
    {task.syncError&&<span role="alert" className="dh-danger">{task.syncError}</span>}
   </div>
  </div>
  <span className="dh-duration">{durationText(task)}</span>
  {!task.done&&<button type="button" className="btn btn-g btn-sm btn-i dh-target" aria-pressed={focused} aria-label={`${focused?'Retirar do foco':'Escolher como foco'}: ${task.title}`} title={focused?'Retirar do foco':'Escolher como foco'} onClick={()=>onFocus(task)}><Target size={16} aria-hidden="true"/></button>}
  <TaskActionMenu task={task} onOpen={onOpen} onPlan={onPlan} focused={focused} onFocus={task.done?undefined:()=>onFocus(task)}/>
 </article>;
}
