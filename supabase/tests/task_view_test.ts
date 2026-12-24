import {dayGroups,newest,matchesTask,dateKey,groupByPerson} from '../../src/taskView.ts';
import type {Task} from '../../src/task.ts';
const task=(id:string,fields:Partial<Task>={}):Task=>({id,title:id,area:'Pessoal',minutes:30,due:'',source:'Torre',done:false,...fields});
function equal(actual:unknown,expected:unknown){if(JSON.stringify(actual)!==JSON.stringify(expected))throw new Error(`${JSON.stringify(actual)} != ${JSON.stringify(expected)}`);}
Deno.test('Meu dia groups overlap midnight, exclude completed and avoid duplicate due reservations',()=>{
 const d=new Date('2026-10-05T12:00:00');const day=dateKey(d);
 const rows=[task('reserved',{at:new Date('2026-10-05T09:00:00').toISOString(),due:day}),task('midnight',{at:new Date('2026-10-04T23:45:00').toISOString()}),task('due',{due:day}),task('late',{due:'2026-10-04'}),task('follow',{situation:'waiting',followUp:day,due:day}),task('future',{situation:'waiting',followUp:'2026-10-06'}),task('done',{done:true,due:day})];
 const groups=dayGroups(rows,d);equal(groups.reserved.map(t=>t.id),['midnight','reserved']);equal(groups.due.map(t=>t.id),['due']);equal(groups.late.map(t=>t.id),['late']);equal(groups.follow.map(t=>t.id),['follow']);
});
Deno.test('Newest uses creation time and preserves capture order for simultaneous tasks',()=>{
 const rows=[task('second',{createdAt:'2026-10-05T12:00:00Z',captureId:'capture',capturePosition:1}),task('old',{createdAt:'2026-10-04T12:00:00Z'}),task('first',{createdAt:'2026-10-05T12:00:00Z',captureId:'capture',capturePosition:0})];equal(rows.sort(newest).map(t=>t.id),['first','second','old']);
});
Deno.test('Shared area and search combine for every task view',()=>{
 const t=task('one',{area:'Profissional',title:'Revisar relatório',waitingFor:'Equipe'});equal(matchesTask(t,'Pessoal','relatório'),false);equal(matchesTask(t,'Profissional',' RELATÓRIO '),true);equal(matchesTask(t,'Tudo','equipe'),true);equal(matchesTask(t,'Tudo','carro'),false);
});

Deno.test('Unified day list retains multiple reasons once and separates overdue and follow-ups',()=>{
 const date=new Date('2026-10-05T12:00:00'),day=dateKey(date);
 const rows=[task('focus',{focusDate:day,due:'2026-10-04'}),task('many',{focusDate:day,at:'2026-10-05T10:00:00',due:day}),task('reminder',{at:'2026-10-05T11:00:00',reservationKind:'reminder',situation:'waiting',followUp:day}),task('due',{due:day}),task('late',{due:'2026-10-04'}),task('follow',{situation:'waiting',followUp:day}),task('future',{focusDate:'2026-10-06'}),task('done',{done:true,focusDate:day})];
 const groups=dayGroups(rows,date);
 equal(groups.today.map(t=>t.id),['focus','many','reminder','due']);
 equal(groups.late.map(t=>t.id),['late']);equal(groups.follow.map(t=>t.id),['follow']);
 equal(groups.today.find(t=>t.id==='many')?.due,day);
 equal(dayGroups(rows,new Date('2026-10-06T12:00:00')).today.map(t=>t.id),['future']);
});
Deno.test('Waiting tasks group by person ignoring case and accents, keep order and put no-owner last',()=>{
 const rows=[task('a',{waitingFor:'Cardia'}),task('b',{waitingFor:'Iran'}),task('c'),task('d',{waitingFor:'  cárdia '}),task('e',{waitingFor:'Eduardo'}),task('f',{waitingFor:'  '}),task('g',{waitingFor:'iran'})];
 const groups=groupByPerson(rows);
 equal(groups.map(g=>g.label),['Cardia','Eduardo','Iran','Sem responsável']);
 equal(groups.map(g=>g.items.map(t=>t.id)),[['a','d'],['e'],['b','g'],['c','f']]);
 equal(groupByPerson([]),[]);
 const names=groupByPerson([task('h',{waitingFor:'Cassio  Reis'}),task('i',{waitingFor:'cássio reis'}),task('j',{waitingFor:'susana'})]);
 equal(names.map(g=>[g.label,g.items.length]),[['Cassio Reis',2],['Susana',1]]);
});
