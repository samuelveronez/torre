import {useMemo,useState} from 'react';
import {Download} from 'lucide-react';
import type {Label} from '@/features';
import type {Task} from '@/task';
import {ModalShell} from '@/TaskDialogs';
import {Seg} from '@/ui-kit/Seg';
import {themesInArea,themesMarkdown,type ExportArea,type ExportDays} from './exportThemes';
import type {RadarTheme} from './radarModel';

type Props={
 /** Temas visíveis na página, já com busca e filtros. */
 themes:RadarTheme[];
 tasks:Task[];
 labels:Label[];
 radarId?:string;
 today:string;
 defaultArea:Task['area'];
 onClose:()=>void;
};

const periods:{value:ExportDays;label:string}[]=[{value:'7',label:'7 dias'},{value:'15',label:'15 dias'},{value:'30',label:'30 dias'}];
const areas:{value:ExportArea;label:string}[]=[{value:'Profissional',label:'Profissional'},{value:'Pessoal',label:'Pessoal'},{value:'Todas',label:'Todas'}];

function downloadText(text:string,name:string){
 const url=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'}));
 const link=document.createElement('a');
 link.href=url;
 link.download=name;
 link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function ExportThemesDialog({themes,tasks,labels,radarId,today,defaultArea,onClose}:Props){
 const [days,setDays]=useState<ExportDays>('15');
 const [area,setArea]=useState<ExportArea>(defaultArea);
 const [status,setStatus]=useState('');
 const chosen=useMemo(()=>themesInArea(themes,area),[themes,area]);
 const text=useMemo(()=>themesMarkdown({themes:chosen,tasks,labels,radarId,days:Number(days),today}),[chosen,tasks,labels,radarId,days,today]);
 const empty=!chosen.length;

 async function copy(){
  try{
   await navigator.clipboard.writeText(text);
   setStatus('Texto copiado.');
  }catch{
   setStatus('Não foi possível copiar. Selecione o texto ou baixe o arquivo.');
  }
 }

 return <ModalShell title="Exportar temas" description="Texto em Markdown para colar em um agente de IA. Respeita a busca e os filtros da página." onClose={onClose} formId="export-themes-form" onSubmit={e=>{e.preventDefault();void copy();}}
  hint={<span role="status">{status||`${chosen.length} de ${themes.length} ${themes.length===1?'tema':'temas'} da lista`}</span>}
  footer={<><button type="button" className="btn" disabled={empty} onClick={()=>{downloadText(text,`radar-${today}.md`);setStatus('Arquivo gerado.');}}><Download size={16} aria-hidden="true"/>Baixar .md</button><button type="submit" form="export-themes-form" className="btn btn-p" disabled={empty}>Copiar</button></>}>
  <div style={{display:'flex',flexWrap:'wrap',gap:16}}>
   <div className="f"><span className="desc">Área</span><Seg label="Área dos temas" value={area} options={areas} onChange={value=>{setArea(value);setStatus('');}}/></div>
   <div className="f"><span className="desc">Atualizações dos últimos</span><Seg label="Período das atualizações" value={days} options={periods} onChange={value=>{setDays(value);setStatus('');}}/></div>
  </div>
  {empty
   ?<p className="desc">Nenhum tema desta área na lista atual.</p>
   :<textarea className="inp" data-autofocus aria-label="Texto exportado" readOnly value={text} style={{height:320,padding:10,resize:'vertical',fontSize:13,lineHeight:1.5}}/>}
 </ModalShell>;
}
