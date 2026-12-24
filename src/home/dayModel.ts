import {priorityRank} from '../priority';
import type {Task} from '../task';
import {dateKey,dayGroups} from '../taskView';
import {compareDuration,estimateSummary} from '../duration';

export type DayView='all'|'focus'|'waiting'|'late'|'done';
export type DayOrder='due'|'duration'|'priority';
export type DayOverview={
 day:string;
 focus:Task[];
 late:Task[];
 today:Task[];
 follow:Task[];
 waiting:Task[];
 waitingLate:Task[];
 planned:Task[];
 completed:Task[];
 /** Soma só do que tem estimativa. */
 plannedMinutes:number;
 unestimated:number;
};

/** Everything the day screen shows, derived from real tasks. Completed counts what was finished on that calendar day. */
export function dayOverview(tasks:Task[],date:Date):DayOverview{
 const day=dateKey(date);
 const groups=dayGroups(tasks,date);
 const focus=groups.today.filter(t=>t.focusDate===day);
 const today=groups.today.filter(t=>t.focusDate!==day);
 const planned=[...focus,...groups.late,...today,...groups.follow];
 const completed=tasks
  .filter(t=>t.done&&t.completedAt&&dateKey(new Date(t.completedAt))===day)
  .sort((a,b)=>Date.parse(b.completedAt!)-Date.parse(a.completedAt!));
 const waiting=planned.filter(t=>t.situation==='waiting');
 const time=estimateSummary(planned);
 return {
  day,
  focus,
  late:groups.late,
  today,
  follow:groups.follow,
  waiting,
  waitingLate:waiting.filter(t=>t.followUp&&t.followUp<day),
  planned,
  completed,
  plannedMinutes:time.minutes,
  unestimated:time.unestimated,
 };
}

/** Follow-up date of a waiting task, seen from the displayed day. */
export function followUpText(followUp:string,day:string):{text:string;late:boolean}{
 const date=new Date(followUp+'T12:00');
 const days=Math.round((Date.parse(day+'T12:00')-date.getTime())/86400000);
 if(days===0)return {text:'Acompanhar hoje',late:false};
 if(days===1)return {text:'Acompanhamento venceu ontem',late:true};
 if(days>1)return {text:`Acompanhamento venceu há ${days} dias`,late:true};
 return {text:`Acompanhar ${date.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}`,late:false};
}

/** Orders one group. "due" keeps the order the group already has (reservation time, due date, follow-up date). */
export function orderTasks(rows:Task[],order:DayOrder):Task[]{
 if(order==='duration')return [...rows].sort(compareDuration);
 if(order==='priority')return [...rows].sort((a,b)=>priorityRank(a.priority)-priorityRank(b.priority));
 return rows;
}

/** Focus tasks have no natural order, so "due" sorts them by date, with undated ones last. */
export function orderFocus(rows:Task[],order:DayOrder):Task[]{
 if(order!=='due')return orderTasks(rows,order);
 return [...rows].sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
}

/** Keeps the chosen highlight while it is still in focus; otherwise falls back to the first focus task. */
export function featuredPosition(focus:Task[],chosenId:string):number{
 return Math.max(0,focus.findIndex(t=>t.id===chosenId));
}

export function formatMinutes(minutes:number):string{
 const hours=Math.floor(minutes/60);
 const rest=minutes%60;
 return [hours?`${hours} h`:'',rest?`${rest} min`:''].filter(Boolean).join(' ')||'0 min';
}

export const plural=(count:number,one:string,many:string)=>`${count} ${count===1?one:many}`;
