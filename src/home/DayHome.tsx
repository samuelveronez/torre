import {useEffect,useMemo,useState,type ReactNode} from 'react';
import {CalendarDays,ChevronLeft,ChevronRight} from 'lucide-react';
import type {Label} from '../features';
import type {Task} from '../task';
import {dateKey} from '../taskView';
import {DayContext} from './DayContext';
import {DayList} from './DayList';
import {DayRow} from './DayRow';
import {FocusCard} from './FocusCard';
import {dayOverview,featuredPosition,orderFocus,plural,type DayOrder,type DayView} from './dayModel';

type Props={
 date:Date;
 tasks:Task[];
 labels:Label[];
 newIds:string[];
 inboxCount:number;
 filters:ReactNode;
 filtered:boolean;
 onDate:(date:Date)=>void;
 onOpen:(id:string)=>void;
 onComplete:(id:string)=>void;
 onReopen:(id:string)=>void;
 onPlan:(id:string)=>void;
 onFocus:(id:string,date:string)=>void;
 onNew:()=>void;
 onClearFilters:()=>void;
 onInbox:()=>void;
 onWeek:()=>void;
 onClassic:()=>void;
};

const capitalize=(text:string)=>text.charAt(0).toUpperCase()+text.slice(1);

export function DayHome(props:Props){
 const {date,tasks,labels,newIds,inboxCount,filters,filtered,onDate,onOpen,onComplete,onReopen,onPlan,onFocus,onNew,onClearFilters,onInbox,onWeek,onClassic}=props;
 const [view,setView]=useState<DayView>('all');
 const [order,setOrder]=useState<DayOrder>('due');
 const [featuredId,setFeaturedId]=useState('');
 const day=dateKey(date);
 const overview=useMemo(()=>dayOverview(tasks,date),[tasks,day]);
 useEffect(()=>setView('all'),[day]);

 const focus=orderFocus(overview.focus,order);
 const position=featuredPosition(focus,featuredId);
 const featured=view==='done'||view==='late'?undefined:focus[position];
 const toggleFocus=(task:Task)=>onFocus(task.id,task.focusDate===day?'':day);
 const move=(days:number)=>{
  const next=new Date(date);
  next.setDate(next.getDate()+days);
  onDate(next);
 };
 const showInList=(next:DayView)=>{
  setView(next);
  requestAnimationFrame(()=>document.getElementById('day-list')?.scrollIntoView({block:'start'}));
 };
 const count=overview.planned.length;
 const isToday=day===dateKey(new Date());

 return <div className="tc tc-day dh">
  <div className="dh-head">
   <div>
    <p className="dh-eyebrow">{capitalize(date.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'}))}</p>
    <h1>Seu dia, sob controle.</h1>
    <p className="dh-subtitle">{count
     ? isToday
      ? <><strong>{plural(count,'tarefa','tarefas')} no seu dia.</strong> Uma de cada vez.</>
      : <strong>{plural(count,'tarefa planejada','tarefas planejadas')} para este dia.</strong>
     : 'Nada planejado para este dia.'}</p>
   </div>
   <div className="dh-head-actions">
    <button type="button" className="btn btn-g" onClick={onWeek}><CalendarDays size={16} aria-hidden="true"/>Planejar semana</button>
    <div className="dh-date" role="group" aria-label="Dia exibido">
     <button type="button" className="btn btn-g btn-sm btn-i" aria-label="Dia anterior" onClick={()=>move(-1)}><ChevronLeft size={16} aria-hidden="true"/></button>
     <button type="button" className="btn btn-g btn-sm" aria-pressed={isToday} onClick={()=>onDate(new Date())}>Hoje</button>
     <button type="button" className="btn btn-g btn-sm btn-i" aria-label="Próximo dia" onClick={()=>move(1)}><ChevronRight size={16} aria-hidden="true"/></button>
     <label className="btn btn-g btn-sm btn-i tc-date" title="Escolher data">
      <CalendarDays size={16} aria-hidden="true"/>
      <input aria-label="Data de Meu dia" type="date" value={day} onInput={e=>{if(e.currentTarget.value)onDate(new Date(e.currentTarget.value+'T12:00'));}} onChange={()=>undefined}/>
     </label>
    </div>
   </div>
  </div>
  {filters}
  <div className="dh-grid">
   <section className="dh-main" aria-label="Execução do dia">
    {featured&&<FocusCard task={featured} position={position} total={focus.length} onNext={()=>setFeaturedId(focus[(position+1)%focus.length].id)} onOpen={onOpen} onComplete={onComplete} onPlan={onPlan} onFocus={toggleFocus}/>}
    <DayList overview={overview} tasks={tasks} view={view} order={order} filtered={filtered} onView={setView} onOrder={setOrder} onNew={onNew} onClearFilters={onClearFilters}
     renderRow={task=><DayRow key={task.id} task={task} labels={labels} day={day} featured={task.id===featured?.id} isNew={newIds.includes(task.id)} onOpen={onOpen} onComplete={onComplete} onReopen={onReopen} onPlan={onPlan} onFocus={toggleFocus}/>}/>
   </section>
   <DayContext overview={overview} inboxCount={inboxCount} onLate={()=>showInList('late')} onWaiting={()=>showInList('waiting')} onInbox={onInbox}/>
  </div>
  <div className="dh-foot"><button type="button" className="dh-link" onClick={onClassic}>Voltar à Home anterior</button></div>
 </div>;
}
