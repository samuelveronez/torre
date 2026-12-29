import {primaryPerson,type Task} from '../task';
import type {Label} from '../features';

export type Temperature='observar'|'atencao'|'critico';
export type Interval=7|15|30;
export type RadarRecord={
 taskId:string;
 temperature:Temperature;
 intervalDays:Interval;
 nextReview:string|null;
 lastReviewedAt:string|null;
 notes:string;
};
export type RadarTheme={task:Task;record:RadarRecord};

export const temperatureNames:Record<Temperature,string>={observar:'Observar',atencao:'Atenção',critico:'Crítico'};
export const intervalOptions:Interval[]=[7,15,30];
export const defaultInterval:Interval=15;

/** Id da etiqueta Radar ativa; é a única definição de "Radar" no frontend. */
export function radarLabelId(labels:Pick<Label,'id'|'name'|'archived'>[]):string|undefined{
 return labels.find(l=>!l.archived&&l.name.trim().toLocaleLowerCase('pt-BR')==='radar')?.id;
}
/** Predicado único (RN11): tema Radar = tarefa ativa com a etiqueta Radar. Ações vinculadas não herdam a etiqueta. */
export function isRadarTheme(task:Pick<Task,'labelIds'>,radarId?:string){
 return !!radarId&&!!task.labelIds?.includes(radarId);
}
/** Tema em acompanhamento: o que foi concluído (só possível na lista antiga) vira histórico em Tarefas › Concluídas. */
export function isActiveTheme(task:Pick<Task,'labelIds'|'done'>,radarId?:string){
 return !task.done&&isRadarTheme(task,radarId);
}
/** Lista de Tarefas: tudo, menos os temas em acompanhamento. */
export function listedTasks(tasks:Task[],radarId?:string){
 return tasks.filter(task=>!isActiveTheme(task,radarId));
}
/** Uma tarefa que acabou de virar tema sai da agenda e do foco: temas não são executados (RN01, RN11). */
export function leavePlanning(before:Task|undefined,after:Task,radarId?:string):Task{
 const becameTheme=isRadarTheme(after,radarId)&&!(before&&isRadarTheme(before,radarId));
 return becameTheme?{...after,at:undefined,focusDate:''}:after;
}
/** Tarefas executáveis: tudo que não é tema Radar. */
export function executableTasks(tasks:Task[],radarId?:string){
 return radarId?tasks.filter(t=>!isRadarTheme(t,radarId)):tasks;
}

export const addDays=(day:string,days:number)=>{
 const date=new Date(day+'T12:00:00Z');
 date.setUTCDate(date.getUTCDate()+days);
 return date.toISOString().slice(0,10);
};
/** Data civil em America/Sao_Paulo ('YYYY-MM-DD'). */
export function saoPauloDay(now=new Date()){
 return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
/** Próxima revisão: data da confirmação + periodicidade (RN06). */
export function nextReviewDate(confirmedAt:Date,interval:Interval){
 return addDays(saoPauloDay(confirmedAt),interval);
}
/** "Revisão pendente" (nunca "atrasada"): sem data agendada ou data de hoje ou anterior. Não entra em métricas de tarefas. */
export function reviewPending(record:Pick<RadarRecord,'nextReview'>,today=saoPauloDay()){
 return !record.nextReview||record.nextReview<=today;
}

export type RadarFilters={query:string;temperature:Temperature|'todas';pendingOnly:boolean};
export const noFilters:RadarFilters={query:'',temperature:'todas',pendingOnly:false};
export const fold=(text:string)=>text.normalize('NFD').replace(/[̀-ͯ]/g,'').toLocaleLowerCase('pt-BR');
const temperatureRank:Record<Temperature,number>={critico:0,atencao:1,observar:2};

export function filterThemes(themes:RadarTheme[],filters:RadarFilters,today=saoPauloDay()){
 const query=fold(filters.query.trim());
 return themes.filter(({task,record})=>
  (filters.temperature==='todas'||record.temperature===filters.temperature)
  &&(!filters.pendingOnly||reviewPending(record,today))
  &&(!query||fold([task.title,task.description,record.notes].join(' ')).includes(query)));
}
/** Críticos primeiro, depois revisão pendente, depois a revisão mais próxima. */
export function sortThemes(themes:RadarTheme[],today=saoPauloDay()){
 return [...themes].sort((a,b)=>
  temperatureRank[a.record.temperature]-temperatureRank[b.record.temperature]
  ||Number(reviewPending(b.record,today))-Number(reviewPending(a.record,today))
  ||(a.record.nextReview??'').localeCompare(b.record.nextReview??'')
  ||a.task.title.localeCompare(b.task.title,'pt-BR'));
}
export function radarCounters(themes:RadarTheme[],today=saoPauloDay()){
 return {
  monitored:themes.length,
  attention:themes.filter(t=>t.record.temperature!=='observar').length,
  pending:themes.filter(t=>reviewPending(t.record,today)).length,
 };
}
/** Ações executáveis ligadas ao tema (RF08). */
export function linkedActions(tasks:Task[],themeId:string){
 return tasks.filter(t=>t.radarTaskId===themeId);
}

/** Campos do formulário de tema: os mesmos em "Novo tema" e no detalhe (CA12). Prazo, prioridade e duração ficam nas tarefas vinculadas. */
export type ThemeDraft={
 title:string;
 description:string;
 /** Só no detalhe; "Novo tema" não pede link. */
 link:string;
 area:Task['area'];
 temperature:Temperature;
 intervalDays:Interval;
 nextReview:string;
 notes:string;
 personName:string;
 /** Labels do tema, sem a label Radar. */
 labelIds:string[];
};
export function emptyDraft(today=saoPauloDay(),area:Task['area']='Profissional',labelIds:string[]=[]):ThemeDraft{
 return {title:'',description:'',link:'',area,temperature:'observar',intervalDays:defaultInterval,nextReview:addDays(today,defaultInterval),notes:'',personName:'',labelIds};
}
export function draftFromTheme({task,record}:RadarTheme,radarId?:string):ThemeDraft{
 return {
  title:task.title,description:task.description??'',link:task.link??'',area:task.area,
  temperature:record.temperature,intervalDays:record.intervalDays,nextReview:record.nextReview??'',notes:record.notes,
  personName:primaryPerson(task).primary?.name??'',
  labelIds:(task.labelIds??[]).filter(id=>id!==radarId),
 };
}
export function sameLabels(a:string[],b:string[]){
 return a.length===b.length&&a.every(id=>b.includes(id));
}
export function draftChanged(a:ThemeDraft,b:ThemeDraft){
 return (Object.keys(a) as (keyof ThemeDraft)[]).some(key=>key==='labelIds'?!sameLabels(a.labelIds,b.labelIds):a[key]!==b[key]);
}
/** Mudar a periodicidade reagenda a revisão só enquanto a data ainda é a sugerida (hoje + periodicidade). */
export function withInterval(draft:ThemeDraft,intervalDays:Interval,today=saoPauloDay()):ThemeDraft{
 const suggested=draft.nextReview===addDays(today,draft.intervalDays);
 return {...draft,intervalDays,nextReview:suggested?addDays(today,intervalDays):draft.nextReview};
}
export function draftError(draft:ThemeDraft){
 if(!draft.title.trim())return 'Informe um título para o tema.';
 if(draft.title.trim().length>180)return 'O título aceita até 180 caracteres.';
 if(draft.link.trim()&&!/^https?:\/\/\S+$/i.test(draft.link.trim()))return 'O link precisa começar com http:// ou https:// e não ter espaços.';
 return '';
}
/** Argumentos da RPC `torre_create_radar_theme`: o tema nasce sem `due_date` (RN01). */
export function newThemeArgs(taskId:string,draft:ThemeDraft,people:{name:string;personId:string|null;role:'involved'}[]){
 return {
  p_task:taskId,
  p_fields:{title:draft.title.trim(),description:draft.description.trim(),area:draft.area==='Pessoal'?'personal':'professional',label_ids:draft.labelIds},
  p_radar:{temperature:draft.temperature,review_interval_days:draft.intervalDays,next_review_date:draft.nextReview||null,notes:draft.notes},
  p_people:people,
 };
}

/** Tarefas que podem virar ação do tema (RN15): abertas, que não são temas, nem já ligadas a este tema. */
export function linkableTasks(tasks:Task[],themeId:string,radarId?:string,query=''){
 const needle=fold(query.trim());
 return tasks
  .filter(t=>t.id!==themeId&&!t.done&&!isRadarTheme(t,radarId)&&t.radarTaskId!==themeId)
  .filter(t=>!needle||fold(t.title).includes(needle))
  .sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
}
