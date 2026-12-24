import type {ReactNode} from 'react';
import {ChevronDown,Plus} from 'lucide-react';
import {reviewPending} from './radarModel';
import type {ThemeGroup} from './themeGroups';

type Props={
 group:ThemeGroup;
 today:string;
 open:boolean;
 /** Com filtro ativo o grupo fica aberto e o estado salvo não muda (RL04). */
 locked:boolean;
 onToggle:()=>void;
 onNew?:()=>void;
 children:ReactNode;
};

const count=(value:number,one:string,many:string)=>`${value} ${value===1?one:many}`;

export function RadarGroup({group,today,open,locked,onToggle,onNew,children}:Props){
 const critical=group.items.filter(({record})=>record.temperature==='critico').length;
 const pending=group.items.filter(({record})=>reviewPending(record,today)).length;
 return <section className="tc-card-s" aria-label={group.name}>
  <div className="rd-head">
   <h2 className="rd-title">
    <button type="button" className="rd-toggle" aria-expanded={open} aria-disabled={locked||undefined} onClick={locked?undefined:onToggle}>
     <ChevronDown size={16} aria-hidden="true"/>
     <span className={group.color?'dot':'dot rd-none'} style={{background:group.color}}/>
     <span className="rd-name">{group.name}</span>
     <span className="desc">{group.items.length}</span>
     <span className="rd-health desc">
      {critical>0&&<span className="rd-alert">{count(critical,'crítico','críticos')}</span>}
      <span>{pending?count(pending,'revisão pendente','revisões pendentes'):'Revisões em dia'}</span>
     </span>
    </button>
   </h2>
   {onNew&&<button type="button" className="btn btn-g btn-sm btn-i" aria-label={`Novo tema em ${group.name}`} title={`Novo tema em ${group.name}`} onClick={onNew}><Plus size={16} aria-hidden="true"/></button>}
  </div>
  {open&&children}
 </section>;
}
