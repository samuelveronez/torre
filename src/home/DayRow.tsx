import {Flag,Target} from 'lucide-react';
import {TaskActionMenu} from '../TaskActionMenu';
import {writeTaskDrag} from '../taskDrag';
import {priorities} from '../priority';
import type {Label} from '../features';
import type {Task} from '../task';
import {statusText} from './DayTasks';

type Props={
 task:Task;
 labels:Label[];
 day:string;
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
 ghost.textContent=`${task.title} · ${task.minutes} min`;
 document.body.appendChild(ghost);
 e.dataTransfer.setDragImage(ghost,12,12);
 setTimeout(()=>ghost.remove(),0);
}

export function DayRow({task,labels,day,featured,isNew,onOpen,onComplete,onReopen,onPlan,onFocus}:Props){
 const taskLabels=labels.filter(l=>task.labelIds?.includes(l.id));
 const priority=task.priority&&task.priority!=='none'?priorities.find(p=>p.value===task.priority)?.label:'';
 const status=task.done?{text:'Concluída',color:undefined}:statusText(task,day);
 const focused=task.focusDate===day;
 return <article className="dh-task" data-task-id={task.id} data-featured={featured||undefined} data-new={isNew||undefined} data-done={task.done||undefined} draggable onDragStart={e=>startDrag(e,task)} title="Arraste para uma label">
  <label className="dh-check">
   <input className="cb" type="checkbox" checked={task.done} aria-label={`${task.done?'Reabrir':'Concluir'} ${task.title}`} onChange={()=>task.done?onReopen(task.id):onComplete(task.id)}/>
  </label>
  <div className="dh-task-main">
   <button type="button" className="trk-title" aria-label={`Editar ${task.title}`} onClick={()=>onOpen(task.id)}>{task.title}</button>
   <div className="dh-meta">
    {featured&&<span className="dh-featured"><Target size={12} aria-hidden="true"/>Em destaque</span>}
    <span>{task.area}</span>
    {taskLabels.map(l=><span key={l.id} className="dh-label"><span className="dot" style={{background:l.color}}/>{l.name}</span>)}
    {status.text&&<span style={{color:status.color}}>{status.text}</span>}
    {priority&&!task.done&&<span className={task.priority==='high'?'dh-flag':'dh-label'}><Flag size={12} aria-hidden="true"/>{priority}</span>}
    {isNew&&<span className="badge b-b">Nova</span>}
    {task.completionPending&&<span>Conclusão pendente</span>}
    {task.syncError&&<span role="alert" className="dh-danger">{task.syncError}</span>}
   </div>
  </div>
  <span className="dh-duration">{task.minutes} min</span>
  {!task.done&&<button type="button" className="btn btn-g btn-sm btn-i dh-target" aria-pressed={focused} aria-label={`${focused?'Retirar do foco':'Escolher como foco'}: ${task.title}`} title={focused?'Retirar do foco':'Escolher como foco'} onClick={()=>onFocus(task)}><Target size={16} aria-hidden="true"/></button>}
  <TaskActionMenu task={task} onOpen={onOpen} onPlan={onPlan} focused={focused} onFocus={task.done?undefined:()=>onFocus(task)}/>
 </article>;
}
