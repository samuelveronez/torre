import {ArrowRight,CircleAlert,CircleCheck,Flag,Inbox,Users} from 'lucide-react';
import {formatMinutes,plural,type DayOverview} from './dayModel';

type Props={
 overview:DayOverview;
 inboxCount:number;
 onLate:()=>void;
 onWaiting:()=>void;
 onInbox:()=>void;
};

function waitingHint(overview:DayOverview){
 const names=Array.from(new Set(overview.waiting.map(t=>t.waitingFor?.trim()).filter(Boolean)));
 if(!names.length)return 'Ver quem precisa de um contato';
 const shown=names.slice(0,2).join(', ');
 return names.length>2?`${shown} e mais ${names.length-2}`:shown;
}

export function DayContext({overview,inboxCount,onLate,onWaiting,onInbox}:Props){
 const late=overview.late.length;
 const waiting=overview.waiting.length;
 const waitingLate=overview.waitingLate.length;
 const done=overview.completed.length;
 const total=done+overview.planned.length;
 return <aside className="dh-context" aria-label="Contexto do dia">
  <section aria-label="Exceções e acompanhamentos">
   <div className="dh-context-title"><h2>Exceções e acompanhamentos</h2><Flag size={16} aria-hidden="true"/></div>
   {late>0&&<button type="button" className="dh-attention" onClick={onLate}>
    <span className="dh-mark" data-tone="danger"><CircleAlert size={16} aria-hidden="true"/></span>
    <span><strong>{plural(late,'tarefa atrasada','tarefas atrasadas')}</strong><small>Revisar o prazo ou concluir</small></span>
   </button>}
   {waiting>0&&<button type="button" className="dh-attention" onClick={onWaiting}>
    <span className="dh-mark" data-tone={waitingLate?'danger':undefined}><Users size={16} aria-hidden="true"/></span>
    <span><strong>{plural(waiting,'retorno para acompanhar','retornos para acompanhar')}</strong>{waitingLate>0&&<small className="dh-danger">{plural(waitingLate,'acompanhamento vencido','acompanhamentos vencidos')}</small>}<small>{waitingHint(overview)}</small></span>
   </button>}
   {!late&&!waiting&&<p className="desc">Nada atrasado e nenhum retorno para acompanhar.</p>}
  </section>
  <section aria-label="Resumo do dia">
   <div className="dh-context-title"><h2>Resumo do dia</h2><CircleCheck size={16} aria-hidden="true"/></div>
   <div className="dh-stat"><strong>{done}</strong><span>/ {total} {total===1?'concluída':'concluídas'}</span></div>
   <div className="dh-progress" role="progressbar" aria-label="Tarefas concluídas no dia" aria-valuemin={0} aria-valuemax={total||1} aria-valuenow={done}><span style={{width:`${total?done/total*100:0}%`}}/></div>
   <div className="dh-stat-details"><span>{overview.plannedMinutes>0?<><b>{formatMinutes(overview.plannedMinutes)}</b> {overview.unestimated?'estimadas':'previstas'}{overview.unestimated>0&&` · ${overview.unestimated} sem estimativa`}</>:'Sem tempo estimado'}</span><span><b>{overview.focus.length}</b> em foco</span></div>
  </section>
  <section aria-label="Caixa de entrada">
   <div className="dh-context-title"><h2>Caixa de entrada</h2><Inbox size={16} aria-hidden="true"/></div>
   <p className="desc">{inboxCount?<><b>{plural(inboxCount,'captura','capturas')}</b> esperando revisão.</>:'Nenhuma captura esperando revisão.'}</p>
   <button type="button" className="dh-link" onClick={onInbox}>{inboxCount?'Revisar caixa de entrada':'Abrir caixa de entrada'}<ArrowRight size={14} aria-hidden="true"/></button>
  </section>
 </aside>;
}
