import {radarLabelId,isRadarTheme,executableTasks,nextReviewDate,reviewPending,saoPauloDay,filterThemes,sortThemes,radarCounters,linkedActions,noFilters,emptyDraft,linkableTasks,withInterval,draftError,newThemeArgs,draftFromTheme,draftChanged,type RadarTheme} from '../../src/radar/radarModel.ts';
import {groupThemes,themeLabelOptions,toggleLabel} from '../../src/radar/themeGroups.ts';
import type {Label} from '../../src/features.ts';
import {dayGroups} from '../../src/taskView.ts';
import type {Task} from '../../src/task.ts';
const task=(id:string,fields:Partial<Task>={}):Task=>({id,title:id,area:'Profissional',minutes:30,due:'',source:'Torre',done:false,createdAt:'2026-10-01T12:00:00',...fields});
const theme=(id:string,record:Partial<RadarTheme['record']>={},fields:Partial<Task>={}):RadarTheme=>({task:task(id,fields),record:{taskId:id,temperature:'observar',intervalDays:15,nextReview:'2026-11-15',lastReviewedAt:null,notes:'',...record}});
function equal(actual:unknown,expected:unknown){if(JSON.stringify(actual)!==JSON.stringify(expected))throw new Error(`${JSON.stringify(actual)} != ${JSON.stringify(expected)}`);}

Deno.test('Radar label: found by name ignoring case and spaces, archived labels do not count',()=>{
 const labels=[{id:'a',name:'Família',archived:false},{id:'r',name:' radar ',archived:false}];
 equal(radarLabelId(labels),'r');
 equal(radarLabelId([{id:'r',name:'Radar',archived:true}]),undefined);
 equal(radarLabelId([]),undefined);
});
Deno.test('Radar predicate: only the label makes a theme; linked actions stay executable',()=>{
 const theme1=task('theme',{labelIds:['r']});
 const action=task('action',{radarTaskId:'theme'});
 const plain=task('plain',{labelIds:['x']});
 equal(isRadarTheme(theme1,'r'),true);
 equal(isRadarTheme(action,'r'),false);
 equal(isRadarTheme(plain,'r'),false);
 equal(isRadarTheme(theme1,undefined),false);
 equal(executableTasks([theme1,action,plain],'r').map(t=>t.id),['action','plain']);
 equal(executableTasks([theme1,action],undefined).length,2);
 equal(linkedActions([theme1,action,plain],'theme').map(t=>t.id),['action']);
});
Deno.test('Radar theme with a preexisting due date is not overdue on Meu dia once excluded',()=>{
 const old=task('old-theme',{labelIds:['r'],due:'2026-10-01'});
 const real=task('real',{due:'2026-10-02'});
 const day=new Date('2026-10-20T12:00:00');
 equal(dayGroups([old,real],day).late.map(t=>t.id),['old-theme','real']);
 equal(dayGroups(executableTasks([old,real],'r'),day).late.map(t=>t.id),['real']);
});
Deno.test('Radar review: next date is the confirmation day plus the interval, in São Paulo time',()=>{
 equal(nextReviewDate(new Date('2026-10-30T15:00:00Z'),15),'2026-11-14');
 equal(nextReviewDate(new Date('2026-10-30T15:00:00Z'),7),'2026-11-06');
 equal(nextReviewDate(new Date('2026-10-30T15:00:00Z'),30),'2026-11-29');
 // 01:00 UTC ainda é a noite do dia anterior em São Paulo (UTC-3).
 equal(saoPauloDay(new Date('2026-11-01T01:00:00Z')),'2026-10-31');
 equal(nextReviewDate(new Date('2026-11-01T01:00:00Z'),7),'2026-11-07');
 // Virada de ano.
 equal(nextReviewDate(new Date('2026-12-28T15:00:00Z'),7),'2027-01-04');
});
Deno.test('Radar review is pending when the date is today or past, or missing; never "overdue"',()=>{
 equal(reviewPending({nextReview:'2026-10-29'},'2026-10-30'),true);
 equal(reviewPending({nextReview:'2026-10-30'},'2026-10-30'),true);
 equal(reviewPending({nextReview:'2026-10-31'},'2026-10-30'),false);
 equal(reviewPending({nextReview:null},'2026-10-30'),true);
});
Deno.test('Radar filters: by temperature, pending review and text in title, description and notes',()=>{
 const rows=[
  theme('Contrato',{temperature:'critico',nextReview:'2026-10-01',notes:'Aguardando jurídico'}),
  theme('Orçamento',{temperature:'atencao'},{description:'Ciclo 2027'}),
  theme('Ideias',{}),
 ];
 const today='2026-10-30';
 equal(filterThemes(rows,{...noFilters,temperature:'critico'},today).map(t=>t.task.id),['Contrato']);
 equal(filterThemes(rows,{...noFilters,pendingOnly:true},today).map(t=>t.task.id),['Contrato']);
 equal(filterThemes(rows,{...noFilters,query:'juridico'},today).map(t=>t.task.id),['Contrato']);
 equal(filterThemes(rows,{...noFilters,query:'ciclo'},today).map(t=>t.task.id),['Orçamento']);
 equal(filterThemes(rows,noFilters,today).length,3);
});
Deno.test('Radar order and counters: critical first, then pending review; counters ignore filters',()=>{
 const today='2026-10-30';
 const rows=[
  theme('b-observar',{nextReview:'2026-11-20'}),
  theme('a-observar-pendente',{nextReview:'2026-10-10'}),
  theme('c-atencao',{temperature:'atencao'}),
  theme('d-critico',{temperature:'critico'}),
 ];
 equal(sortThemes(rows,today).map(t=>t.task.id),['d-critico','c-atencao','a-observar-pendente','b-observar']);
 equal(radarCounters(rows,today),{monitored:4,attention:2,pending:1});
});

Deno.test('Novo tema: padrões, mudança de periodicidade e argumentos sem prazo',()=>{
 const draft=emptyDraft('2026-10-30','Pessoal');
 equal([draft.temperature,draft.intervalDays,draft.nextReview,draft.area],['observar',15,'2026-11-14','Pessoal']);
 equal(withInterval(draft,7,'2026-10-30').nextReview,'2026-11-06');
 equal(withInterval({...draft,nextReview:'2026-12-01'},30,'2026-10-30').nextReview,'2026-12-01');
 equal(draftError(draft),'Informe um título para o tema.');
 equal(draftError({...draft,title:'  Contrato  '}),'');
 const filled={...draft,title:' Contrato ',description:'x',notes:'n',temperature:'critico' as const};
 const args=newThemeArgs('id-1',filled,[{name:'Ana',personId:null,role:'involved'}]);
 equal(args.p_fields,{title:'Contrato',description:'x',area:'personal',label_ids:[]});
 equal(args.p_radar,{temperature:'critico',review_interval_days:15,next_review_date:'2026-11-14',notes:'n'});
 equal('due_date' in args.p_fields,false);
});
Deno.test('Detalhe do tema: rascunho espelha tema e detecta alteração',()=>{
 const t=theme('t',{notes:'n',nextReview:'2026-11-01'},{description:'d',people:[{name:'Ana',personId:'p',role:'involved'}]});
 const draft=draftFromTheme(t);
 equal([draft.title,draft.description,draft.notes,draft.nextReview,draft.personName],['t','d','n','2026-11-01','Ana']);
 equal(draftChanged(draft,draftFromTheme(t)),false);
 equal(draftChanged(draft,{...draft,notes:'outro'}),true);
});
const label=(id:string,name:string,fields:Partial<Label>={}):Label=>({id,name,description:'',color:'#000',area:'both',archived:false,...fields});
const groupingLabels=[label('radar','Radar'),label('p','Portal'),label('c','Contratos'),label('old','Antiga',{archived:true}),label('home','Casa',{area:'personal'})];
Deno.test('Radar por label: ordem alfabética, tema em dois grupos, "Sem label" no fim e Radar nunca vira grupo',()=>{
 const themes=[
  theme('dois',{},{labelIds:['radar','p','c']}),
  theme('portal',{},{labelIds:['radar','p']}),
  theme('arquivada',{},{labelIds:['radar','old']}),
  theme('nenhuma',{},{labelIds:['radar']}),
 ];
 const groups=groupThemes(themes,groupingLabels,'radar');
 equal(groups.map(g=>[g.name,g.items.map(t=>t.task.id)]),[['Contratos',['dois']],['Portal',['dois','portal']],['Sem label',['arquivada','nenhuma']]]);
 equal(radarCounters(themes).monitored,4);
 equal(groupThemes([],groupingLabels,'radar'),[]);
});
Deno.test('Labels do tema: opções por área, arquivada só se já marcada, e troca preserva Radar e arquivada',()=>{
 equal(themeLabelOptions(groupingLabels,'Profissional',['radar'],'radar').map(l=>l.id),['c','p']);
 equal(themeLabelOptions(groupingLabels,'Profissional',['radar','old','home'],'radar').map(l=>l.id),['old','home','c','p']);
 equal(toggleLabel(['radar','old'],'p'),['radar','old','p']);
 equal(toggleLabel(['radar','old','p'],'p'),['radar','old']);
});
Deno.test('Rascunho do tema: labels sem Radar, sem diferença por ordem, e enviadas ao criar',()=>{
 const draft=draftFromTheme(theme('t',{},{labelIds:['radar','p','c']}),'radar');
 equal(draft.labelIds,['p','c']);
 equal(draftChanged(draft,{...draft,labelIds:['c','p']}),false);
 equal(draftChanged(draft,{...draft,labelIds:['c']}),true);
 equal(newThemeArgs('id',emptyDraft('2026-10-30','Pessoal',['p']),[]).p_fields.label_ids,['p']);
});

Deno.test('Vincular existente: só tarefas abertas que não são temas nem já ligadas ao tema',()=>{
 const tasks=[
  task('theme',{title:'Tema',labelIds:['r']}),
  task('other-theme',{title:'Outro tema',labelIds:['r']}),
  task('b',{title:'Bolo'}),
  task('a',{title:'Ação'}),
  task('done',{title:'Feita',done:true}),
  task('linked',{title:'Ja ligada',radarTaskId:'theme'}),
  task('elsewhere',{title:'Em outro tema',radarTaskId:'other-theme'}),
 ];
 equal(linkableTasks(tasks,'theme','r').map(t=>t.id),['a','b','elsewhere']);
 equal(linkableTasks(tasks,'theme','r','ACAO').map(t=>t.id),['a']);
 equal(linkableTasks(tasks,'theme','r','zzz').length,0);
});
