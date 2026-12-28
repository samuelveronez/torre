import {primaryPerson,type Task} from '@/task';
import type {Label} from '@/features';
import {reviewPending,temperatureNames,type RadarTheme,type Temperature} from './radarModel';
import type {LinkedSummary} from './linkedTasksModel';
import {groupLabels} from './themeGroups';
import {ThemeLabelMenu} from './ThemeLabelMenu';
import {SubtaskBadge} from '@/subtasks/SubtaskBadge';

type Props={
 theme:RadarTheme;
 linked:LinkedSummary;
 today:string;
 labels:Label[];
 radarId?:string;
 /** Grupo em que a linha está; vazio na lista única. */
 groupId?:string;
 onOpen:()=>void;
 onToggleLabel:(labelId:string)=>void;
};

const tones:Record<Temperature,string>={observar:'',atencao:'b-a',critico:'b-r'};
const shortDate=(day:string)=>new Date(day+'T12:00:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});

function peopleText(task:Task){
 const {primary,others}=primaryPerson(task);
 return [primary,...others].filter(Boolean).map(person=>person!.name).join(', ');
}

export function ThemeRow({theme,linked,today,labels,radarId,groupId,onOpen,onToggleLabel}:Props){
 const {task,record}=theme;
 const pending=reviewPending(record,today);
 const people=peopleText(task);
 const summary=(record.notes||task.description||'').trim();
 const tags=groupLabels(labels,radarId).filter(label=>label.id!==groupId&&task.labelIds?.includes(label.id));
 return <div className="rd-row">
  <button type="button" className="rd-open" data-theme-row={task.id} onClick={onOpen}>
   <span className="rd-line">
    <strong>{task.title}</strong>
    <span className={'badge '+tones[record.temperature]}>{temperatureNames[record.temperature]}</span>
    {task.situation==='waiting'&&<span className="badge b-s">Aguardando retorno</span>}
   </span>
   {summary&&<span className="desc rd-notes">{summary}</span>}
   <span className="desc rd-line rd-meta">
    {people&&<span>{people}</span>}
    <span style={{color:pending?'var(--tc-danger)':undefined,fontWeight:pending?600:undefined}}>{pending?'Revisão pendente':`Próxima revisão ${shortDate(record.nextReview!)}`}</span>
    {linked.open>0&&<span>{linked.open} {linked.open===1?'tarefa aberta':'tarefas abertas'}</span>}
    {linked.late>0&&<span className="rd-alert">{linked.late} {linked.late===1?'atrasada':'atrasadas'}</span>}
    <SubtaskBadge taskId={task.id}/>
    {tags.map(label=><span key={label.id} className="rd-tag"><span className="dot" style={{background:label.color}}/>{groupId?`Também em ${label.name}`:label.name}</span>)}
   </span>
  </button>
  <ThemeLabelMenu task={task} labels={labels} radarId={radarId} onToggle={onToggleLabel}/>
 </div>;
}
