import {themesInArea,themesMarkdown} from '../../src/radar/exportThemes.ts';
import type {RadarTheme} from '../../src/radar/radarModel.ts';
import type {Label} from '../../src/features.ts';
import type {Task} from '../../src/task.ts';
const task=(id:string,fields:Partial<Task>={}):Task=>({id,title:id,area:'Profissional',minutes:30,due:'',source:'Torre',done:false,createdAt:'2026-10-01T12:00:00Z',...fields});
const theme=(id:string,record:Partial<RadarTheme['record']>={},fields:Partial<Task>={}):RadarTheme=>({task:task(id,fields),record:{taskId:id,temperature:'observar',intervalDays:15,nextReview:null,lastReviewedAt:null,notes:'',...record}});
const label=(id:string,name:string,archived=false)=>({id,name,archived,color:'#000',description:'',area:'both'}) as unknown as Label;
const labels=[label('r','Radar'),label('c','Contratos'),label('x','Antiga',true)];
const run=(themes:RadarTheme[],tasks:Task[]=[],days=7)=>themesMarkdown({themes,tasks,labels,radarId:'r',days,today:'2026-12-24'});
function has(text:string,part:string,expected=true){if(text.includes(part)!==expected)throw new Error(`${expected?'Falta':'Sobra'}: ${part}\n${text}`);}

Deno.test('Radar export: description, notes, temperature and active labels, without the Radar label',()=>{
 const text=run([theme('Programa',{temperature:'critico',notes:'Linha 1\n# Linha 2'},{description:'Entregas do fornecedor',labelIds:['r','c','x']})]);
 has(text,'## Programa');
 has(text,'- Temperatura: Crítico');
 has(text,'- Labels: Contratos\n');
 has(text,'> Entregas do fornecedor');
 has(text,'> Linha 1\n> # Linha 2');
 has(text,'18/12/2026 a 24/12/2026. 1 tema.');
});
Deno.test('Radar export: only events inside the period, on the Sao Paulo day, newest first',()=>{
 const actions=[
  task('Entregue',{radarTaskId:'T',done:true,completedAt:'2026-12-19T01:00:00Z'}),
  task('Velha',{radarTaskId:'T',done:true,completedAt:'2026-12-18T02:00:00Z'}),
  task('Nova',{radarTaskId:'T',createdAt:'2026-12-23T12:00:00Z',due:'2026-12-30'}),
  task('Alheia',{radarTaskId:'outro',createdAt:'2026-12-23T12:00:00Z'}),
 ];
 const text=run([theme('T',{lastReviewedAt:'2026-12-24T12:00:00Z'})],actions);
 has(text,'- 24/12/2026: Tema revisado\n- 23/12/2026: Ação criada: Nova\n- 18/12/2026: Ação concluída: Entregue');
 has(text,'Velha',false);
 has(text,'Alheia',false);
 has(text,'- Nova (a fazer; prazo 30/12/2026)');
 has(run([theme('T')],actions,15),'- 17/12/2026: Ação concluída: Velha');
});
Deno.test('Radar export: waiting actions and empty themes are explicit',()=>{
 const waiting=task('Parecer',{radarTaskId:'T',situation:'waiting',waitingFor:'Lia',followUp:'2026-12-28'});
 has(run([theme('T')],[waiting]),'- Parecer (aguardando retorno de Lia; acompanhar em 28/12/2026)');
 const empty=run([theme('T')]);
 for(const part of ['Sem descrição.','Sem anotações.','Nenhuma atualização registrada no período.','Nenhuma ação em aberto.'])has(empty,part);
});
Deno.test('Radar export: the area filter keeps personal themes out',()=>{
 const themes=[theme('Trabalho'),theme('Casa',{},{area:'Pessoal'})];
 has(run(themesInArea(themes,'Profissional')),'Casa',false);
 has(run(themesInArea(themes,'Todas')),'Casa');
});
