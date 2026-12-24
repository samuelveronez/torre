import {useState,type KeyboardEvent,type ReactNode} from 'react';
import {CircleCheck,Plus,X} from 'lucide-react';
import {newest} from '../taskView';
import type {Task} from '../task';
import {orderFocus,orderTasks,plural,type DayOrder,type DayOverview,type DayView} from './dayModel';

type Group={key:string;title:string;rows:Task[];tone?:'danger';limited?:boolean};
type Props={
 overview:DayOverview;
 tasks:Task[];
 view:DayView;
 order:DayOrder;
 filtered:boolean;
 onView:(view:DayView)=>void;
 onOrder:(order:DayOrder)=>void;
 onNew:()=>void;
 onClearFilters:()=>void;
 renderRow:(task:Task)=>ReactNode;
};

const limit=6;
const tabs:{view:DayView;label:string}[]=[
 {view:'all',label:'Todas'},
 {view:'focus',label:'Em foco'},
 {view:'waiting',label:'Aguardando'},
];
const emptyText:Record<DayView,{title:string;text:string}>={
 all:{title:'Um pouco mais de espaço.',text:'Nada planejado para este dia.'},
 focus:{title:'O que merece sua atenção?',text:'Nenhuma tarefa em foco neste dia.'},
 waiting:{title:'Nenhum retorno para acompanhar.',text:'Retornos aparecem aqui na data de acompanhamento.'},
 late:{title:'Nada em atraso.',text:'Todas as tarefas estão dentro do prazo ou já planejadas.'},
 done:{title:'Ainda não há tarefas concluídas.',text:'As tarefas concluídas neste dia aparecem aqui.'},
};

function groupsFor(overview:DayOverview,view:DayView,order:DayOrder):Group[]{
 const focus={key:'focus',title:'Foco do dia',rows:orderFocus(overview.focus,order)};
 const late:Group={key:'late',title:'Atrasadas',rows:orderTasks(overview.late,order),tone:'danger'};
 if(view==='focus')return [focus];
 if(view==='late')return [late];
 if(view==='waiting')return [{key:'waiting',title:'Aguardando retorno',rows:orderTasks(overview.waiting,order)}];
 if(view==='done')return [{key:'done',title:'Concluídas',rows:orderTasks(overview.completed,order)}];
 return [
  focus,
  {...late,limited:true},
  {key:'today',title:'Hoje',rows:orderTasks(overview.today,order),limited:true},
  {key:'follow',title:'Aguardando retorno',rows:orderTasks(overview.follow,order),limited:true},
 ];
}

function ListGroup({group,renderRow}:{group:Group;renderRow:(task:Task)=>ReactNode}){
 const [expanded,setExpanded]=useState(false);
 const long=!!group.limited&&group.rows.length>limit;
 const rows=long&&!expanded?group.rows.slice(0,limit):group.rows;
 return <section aria-label={group.title}>
  <h3 className="dh-group" data-tone={group.tone}>{group.title}<small>{group.rows.length}</small></h3>
  {rows.map(renderRow)}
  {long&&<button type="button" className="dh-link" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'Mostrar menos':`Ver todas (${group.rows.length})`}</button>}
 </section>;
}

export function DayList({overview,tasks,view,order,filtered,onView,onOrder,onNew,onClearFilters,renderRow}:Props){
 const [choosing,setChoosing]=useState(false);
 const groups=groupsFor(overview,view,order).filter(g=>g.rows.length);
 const shown=groups.reduce((sum,g)=>sum+g.rows.length,0);
 const counts:Partial<Record<DayView,number>>={all:overview.planned.length,focus:overview.focus.length,waiting:overview.waiting.length};
 const selected=tabs.some(t=>t.view===view)?view:'all';
 const eligible=tasks.filter(t=>!t.done&&t.situation!=='waiting'&&t.focusDate!==overview.day).sort(newest);

 const moveTab=(e:KeyboardEvent<HTMLDivElement>)=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();
  const index=tabs.findIndex(t=>t.view===selected);
  const step=e.key==='ArrowRight'?1:-1;
  const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(index+step+tabs.length)%tabs.length;
  onView(tabs[next].view);
  e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=tab]')[next]?.focus();
 };

 return <div className="dh-list" id="day-list">
  <div className="dh-list-head">
   <h2>Seu dia, em ordem<small>{plural(shown,'tarefa','tarefas')}</small></h2>
   <button type="button" className="btn btn-g" onClick={onNew}><Plus size={16} aria-hidden="true"/>Nova tarefa</button>
  </div>
  <div className="dh-toolbar">
   <div className="dh-tabs" role="tablist" aria-label="Filtrar tarefas do dia" onKeyDown={moveTab}>
    {tabs.map(tab=><button type="button" key={tab.view} id={`day-tab-${tab.view}`} role="tab" aria-selected={selected===tab.view} aria-controls="day-panel" tabIndex={selected===tab.view?0:-1} onClick={()=>onView(tab.view)}>{tab.label}<small>{counts[tab.view]}</small></button>)}
   </div>
   <select className="dh-order" aria-label="Ordenar tarefas" value={order} onChange={e=>onOrder(e.target.value as DayOrder)}>
    <option value="due">Por prazo</option>
    <option value="duration">Duração</option>
    <option value="priority">Prioridade</option>
   </select>
  </div>
  <div id="day-panel" role="tabpanel" aria-labelledby={`day-tab-${selected}`}>
   {view==='late'&&<button type="button" className="chip dh-chip" aria-label="Remover filtro Só atrasadas" onClick={()=>onView('all')}>Só atrasadas<X size={12} aria-hidden="true"/></button>}
   {groups.map(group=><ListGroup key={overview.day+view+group.key} group={group} renderRow={renderRow}/>)}
   {!shown&&<div className="dh-empty">
    <CircleCheck size={24} aria-hidden="true"/>
    <h3>{emptyText[view].title}</h3>
    <p className="desc">{emptyText[view].text}{filtered&&' Há filtros ativos.'}</p>
    {filtered?<button type="button" className="btn" onClick={onClearFilters}>Limpar filtros</button>:view==='all'&&<button type="button" className="btn" onClick={onNew}>Adicionar tarefa</button>}
   </div>}
   {view==='focus'&&<section aria-label="Escolher foco">
    <button type="button" className="btn btn-sm dh-chip" aria-expanded={choosing} onClick={()=>setChoosing(!choosing)}><Plus size={14} aria-hidden="true"/>Escolher tarefas</button>
    {choosing&&<>
     <p className="desc">Use o alvo para colocar uma pendência em foco.</p>
     {eligible.map(renderRow)}
     {!eligible.length&&<p className="desc">Nenhuma outra pendência com estes filtros.</p>}
    </>}
   </section>}
  </div>
  <div className="dh-list-foot">
   <span>Concluir é abrir espaço para o que vem.</span>
   <button type="button" className="dh-link" onClick={()=>onView(view==='done'?'all':'done')}>{view==='done'?'Voltar às abertas':`Ver concluídas (${overview.completed.length})`}</button>
  </div>
 </div>;
}
