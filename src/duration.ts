import type {Task} from './task';

/** Base técnica exigida pelo banco: ocupa a agenda quando a tarefa não tem estimativa. */
export const defaultMinutes=30;
export const durationOptions=[5,10,15,20,30,45,60,90,120,180,240];

type Timed=Pick<Task,'minutes'|'estimated'>;

export const isEstimated=(task:Timed)=>task.estimated!==false;

/** Texto da duração, vazio quando ninguém estimou. */
export const durationText=(task:Timed)=>isEstimated(task)?`${task.minutes} min`:'';

/** Título com a duração, para o rótulo de arrastar. */
export const titleWithDuration=(task:Timed&{title:string})=>[task.title,durationText(task)].filter(Boolean).join(' · ');

/** Valor do campo Duração; vazio significa sem estimativa. */
export const durationValue=(task:Timed)=>isEstimated(task)?String(task.minutes):'';

export function readDuration(value:unknown):{minutes:number;estimated:boolean}{
 const minutes=Number(value);
 return minutes?{minutes,estimated:true}:{minutes:defaultMinutes,estimated:false};
}

/** Sem estimativa vai para o fim da ordenação. */
export function compareDuration(a:Timed,b:Timed){
 return Number(!isEstimated(a))-Number(!isEstimated(b))||(isEstimated(a)?a.minutes-b.minutes:0);
}

export function estimateSummary(tasks:Timed[]){
 const estimated=tasks.filter(isEstimated);
 return {minutes:estimated.reduce((sum,t)=>sum+t.minutes,0),unestimated:tasks.length-estimated.length};
}
