import type {Task} from '../task';
import {fold,linkedActions} from './radarModel';

export type LinkedGroup={key:'late'|'todo'|'waiting'|'done';title:string;items:Task[]};
export type LinkedSummary={total:number;open:number;late:number;waiting:number;done:number};

export const isLate=(task:Pick<Task,'done'|'due'>,today:string)=>!task.done&&!!task.due&&task.due<today;
const isWaiting=(task:Task)=>!task.done&&task.situation==='waiting';
const priorityOrder:Record<string,number>={high:0,medium:1,low:2,none:3};

/** Prazo mais próximo primeiro, sem data no fim; depois prioridade e nome. */
function byDue(a:Task,b:Task){
 return (a.due||'9999').localeCompare(b.due||'9999')
  ||priorityOrder[a.priority??'none']-priorityOrder[b.priority??'none']
  ||a.title.localeCompare(b.title,'pt-BR');
}
const byCompletion=(a:Task,b:Task)=>(b.completedAt??'').localeCompare(a.completedAt??'')||a.title.localeCompare(b.title,'pt-BR');

export function linkedSummary(tasks:Task[],themeId:string,today:string):LinkedSummary{
 const linked=linkedActions(tasks,themeId);
 const open=linked.filter(task=>!task.done);
 return {
  total:linked.length,
  open:open.length,
  late:open.filter(task=>isLate(task,today)).length,
  waiting:open.filter(isWaiting).length,
  done:linked.length-open.length,
 };
}

/** Tarefas do tema em grupos sem repetição: a atrasada aparece só em Atrasadas, mesmo se aguarda retorno. */
export function linkedGroups(tasks:Task[],themeId:string,today:string,query=''):LinkedGroup[]{
 const needle=fold(query.trim());
 const linked=linkedActions(tasks,themeId).filter(task=>!needle||fold([task.title,task.description,task.waitingFor].join(' ')).includes(needle));
 const open=linked.filter(task=>!task.done&&!isLate(task,today));
 const groups:LinkedGroup[]=[
  {key:'late',title:'Atrasadas',items:linked.filter(task=>isLate(task,today)).sort(byDue)},
  {key:'todo',title:'A fazer',items:open.filter(task=>!isWaiting(task)).sort(byDue)},
  {key:'waiting',title:'Aguardando retorno',items:open.filter(isWaiting).sort((a,b)=>(a.followUp||'9999').localeCompare(b.followUp||'9999')||byDue(a,b))},
  {key:'done',title:'Concluídas',items:linked.filter(task=>task.done).sort(byCompletion)},
 ];
 return groups.filter(group=>group.items.length);
}
