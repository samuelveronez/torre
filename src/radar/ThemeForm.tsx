import {useId} from 'react';
import {Seg} from '@/ui-kit/Seg';
import {LabelChips} from '@/ui-kit/LabelChips';
import type {Label} from '@/features';
import {TaskPersonField} from '@/TaskPeopleEditor';
import {safeLink} from '@/task';
import {intervalOptions,temperatureNames,withInterval,type Interval,type Temperature,type ThemeDraft} from './radarModel';
import {themeLabelOptions} from './themeGroups';

type Props={
 draft:ThemeDraft;
 onChange:(draft:ThemeDraft)=>void;
 people:{id:string;name:string}[];
 labels:Label[];
 radarId?:string;
 extraPeople?:number;
 autoFocus?:boolean;
 showLink?:boolean;
};

const temperatureChoices=(Object.keys(temperatureNames) as Temperature[]).map(value=>({value,label:temperatureNames[value]}));
const intervalChoices=intervalOptions.map(value=>({value:String(value),label:`${value} dias`}));
const areaChoices=[{value:'Profissional' as const,label:'Profissional'},{value:'Pessoal' as const,label:'Pessoal'}];

/** Campos do tema, iguais em "Novo tema" e no detalhe (PRD v1.4, CA12). */
export function ThemeForm({draft,onChange,people,labels,radarId,extraPeople=0,autoFocus=false,showLink=false}:Props){
 const id=useId();
 const set=(fields:Partial<ThemeDraft>)=>onChange({...draft,...fields});
 return <>
  <div className="f">
   <label className="lab" htmlFor={`${id}-title`}>Título</label>
   <input id={`${id}-title`} data-autofocus={autoFocus||undefined} className="inp" maxLength={180} autoFocus={autoFocus} placeholder="Ex.: Renovação do contrato" value={draft.title} onChange={e=>set({title:e.target.value})}/>
  </div>
  <div className="f">
   <label className="lab" htmlFor={`${id}-desc`}>Descrição</label>
   <textarea id={`${id}-desc`} className="inp" rows={2} placeholder="Do que se trata este tema" value={draft.description} onChange={e=>set({description:e.target.value})}/>
  </div>
  {showLink&&<div className="f">
   <label className="lab" htmlFor={`${id}-link`}>Link de referência</label>
   <input id={`${id}-link`} className="inp" type="url" placeholder="https://" value={draft.link} onChange={e=>set({link:e.target.value})}/>
   {safeLink(draft.link)&&<a href={safeLink(draft.link)} target="_blank" rel="noopener noreferrer" style={{fontSize:13,color:'var(--primary)'}}>Abrir referência</a>}
  </div>}
  <div className="f"><span className="lab">Labels</span>
   <LabelChips labels={themeLabelOptions(labels,draft.area,draft.labelIds,radarId)} selected={draft.labelIds} onChange={labelIds=>set({labelIds})}/>
   <span className="desc">Definem em quais grupos do Radar o tema aparece.</span>
  </div>
  <div className="f"><span className="lab">Temperatura</span>
   <Seg label="Temperatura" value={draft.temperature} options={temperatureChoices} onChange={temperature=>set({temperature})}/>
  </div>
  <div className="f"><span className="lab">Revisar a cada</span>
   <Seg label="Periodicidade da revisão" value={String(draft.intervalDays)} options={intervalChoices} onChange={value=>onChange(withInterval(draft,Number(value) as Interval))}/>
  </div>
  <div className="f">
   <label className="lab" htmlFor={`${id}-next`}>Próxima revisão</label>
   <input id={`${id}-next`} className="inp" type="date" style={{maxWidth:180}} value={draft.nextReview} onChange={e=>set({nextReview:e.target.value})}/>
   <span className="desc" style={{fontSize:13}}>Padrão: hoje + periodicidade. Você pode alterar.</span>
  </div>
  <div className="f">
   <label className="lab" htmlFor={`${id}-notes`}>Anotações e contexto atual</label>
   <textarea id={`${id}-notes`} className="inp" rows={6} placeholder="Escreva o contexto e atualize quando precisar. Salvar substitui o texto anterior." value={draft.notes} onChange={e=>set({notes:e.target.value})}/>
   <span className="desc" style={{fontSize:13}}>Campo único, sem histórico. Se quiser registro cronológico, escreva a data no texto.</span>
  </div>
  <div className="f"><span className="lab">Área</span>
   <Seg label="Área" value={draft.area} options={areaChoices} onChange={area=>set({area})}/>
  </div>
  <TaskPersonField value={draft.personName} onChange={personName=>set({personName})} people={people} label="Pessoa relacionada" extras={extraPeople}/>
 </>;
}
