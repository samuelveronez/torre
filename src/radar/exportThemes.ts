import type {Label} from '../features';
import {primaryPerson,type Task} from '../task';
import {addDays,linkedActions,saoPauloDay,temperatureNames,type RadarTheme} from './radarModel';
import {groupLabels} from './themeGroups';

export type ExportDays='7'|'15'|'30';
export type ExportArea='Todas'|Task['area'];

export function themesInArea(themes:RadarTheme[],area:ExportArea){
 return area==='Todas'?themes:themes.filter(({task})=>task.area===area);
}

const oneLine=(text:string)=>text.replace(/\s+/g,' ').trim();
/** Texto livre vira citação: títulos e listas digitados pelo dono não quebram a estrutura do arquivo. */
const quote=(text:string)=>text.trim().split(/\r?\n/).map(line=>`> ${line}`.trimEnd()).join('\n');
const showDay=(day:string)=>day.slice(0,10).split('-').reverse().join('/');
const dayOf=(moment?:string|null)=>moment?saoPauloDay(new Date(moment)):'';

function actionLine(task:Task){
 const waiting=task.situation==='waiting';
 const person=primaryPerson(task).primary?.name;
 const details=[
  waiting?`aguardando retorno${person?` de ${oneLine(person)}`:''}`:'a fazer',
  waiting&&task.followUp?`acompanhar em ${showDay(task.followUp)}`:'',
  task.due?`prazo ${showDay(task.due)}`:'',
 ].filter(Boolean);
 return `- ${oneLine(task.title)} (${details.join('; ')})`;
}

/** O que aconteceu no período. As anotações não têm histórico, por isso não entram aqui. */
function recentUpdates({task,record}:RadarTheme,actions:Task[],since:string){
 const events:{day:string;text:string}[]=[];
 const add=(day:string,text:string)=>{if(day&&day>=since)events.push({day,text});};
 for(const action of actions){
  if(action.done)add(dayOf(action.completedAt),`Ação concluída: ${oneLine(action.title)}`);
  else add(dayOf(action.createdAt),`Ação criada: ${oneLine(action.title)}`);
 }
 add(dayOf(record.lastReviewedAt),'Tema revisado');
 add(dayOf(task.createdAt),'Tema criado');
 return events.sort((a,b)=>b.day.localeCompare(a.day)).map(({day,text})=>`- ${showDay(day)}: ${text}`);
}

function themeSection(theme:RadarTheme,tasks:Task[],labels:Label[],since:string,radarId?:string){
 const {task,record}=theme;
 const actions=linkedActions(tasks,task.id);
 const open=actions.filter(action=>!action.done);
 const updates=recentUpdates(theme,actions,since);
 const names=groupLabels(labels,radarId).filter(({id})=>task.labelIds?.includes(id)).map(({name})=>oneLine(name));
 const person=primaryPerson(task).primary?.name;
 const facts=[
  `- Temperatura: ${temperatureNames[record.temperature]}`,
  `- Área: ${task.area}`,
  names.length?`- Labels: ${names.join(', ')}`:'',
  person?`- Pessoa: ${oneLine(person)}`:'',
  record.lastReviewedAt?`- Última revisão: ${showDay(dayOf(record.lastReviewedAt))}`:'',
 ].filter(Boolean).join('\n');
 return [
  `## ${oneLine(task.title)}`,
  facts,
  '### Descrição',
  task.description?.trim()?quote(task.description):'Sem descrição.',
  '### Anotações atuais',
  record.notes.trim()?quote(record.notes):'Sem anotações.',
  '### Atualizações no período',
  updates.join('\n')||'Nenhuma atualização registrada no período.',
  '### Ações em aberto',
  open.map(actionLine).join('\n')||'Nenhuma ação em aberto.',
 ].join('\n\n');
}

export type ExportInput={themes:RadarTheme[];tasks:Task[];labels:Label[];radarId?:string;days:number;today:string};

/** Markdown dos temas, na ordem recebida, para colar em um agente de IA. */
export function themesMarkdown({themes,tasks,labels,radarId,days,today}:ExportInput){
 const since=addDays(today,1-days);
 const count=themes.length===1?'1 tema':`${themes.length} temas`;
 const intro=[
  '# Temas do Radar',
  `Exportado em ${showDay(today)}. Período das atualizações: ${showDay(since)} a ${showDay(today)}. ${count}.`,
  'As anotações trazem o texto atual, sem indicar o que mudou no período.',
 ];
 return [...intro,...themes.map(theme=>themeSection(theme,tasks,labels,since,radarId))].join('\n\n')+'\n';
}
