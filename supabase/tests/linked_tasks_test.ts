import {linkedGroups,linkedSummary} from '../../src/radar/linkedTasksModel.ts';
import {draftError,emptyDraft,isActiveTheme,leavePlanning,listedTasks} from '../../src/radar/radarModel.ts';
import {endWaiting,type Task} from '../../src/task.ts';
const today='2026-12-28';
const task=(id:string,fields:Partial<Task>={}):Task=>({id,title:id,area:'Profissional',minutes:30,due:'',source:'Torre',done:false,radarTaskId:'tema',...fields});
function equal(actual:unknown,expected:unknown){if(JSON.stringify(actual)!==JSON.stringify(expected))throw new Error(`${JSON.stringify(actual)} != ${JSON.stringify(expected)}`);}
const rows=[
 task('sem data',{priority:'low'}),
 task('hoje',{due:today}),
 task('vencida',{due:'2026-12-20'}),
 task('vencida aguardando',{due:'2026-12-10',situation:'waiting',waitingFor:'Ana'}),
 task('retorno',{situation:'waiting',waitingFor:'João',followUp:'2026-12-30'}),
 task('feita antes',{done:true,due:'2026-12-01',completedAt:'2026-12-02T10:00:00Z'}),
 task('feita depois',{done:true,completedAt:'2026-12-20T10:00:00Z'}),
 task('outro tema',{radarTaskId:'x',due:'2026-12-01'}),
];
const view=(query='')=>linkedGroups(rows,'tema',today,query).map(group=>[group.key,group.items.map(item=>item.id)]);

Deno.test('Tarefas do tema: grupos sem repetição, em ordem de prazo, só do tema',()=>{
 equal(view(),[['late',['vencida aguardando','vencida']],['todo',['hoje','sem data']],['waiting',['retorno']],['done',['feita depois','feita antes']]]);
 equal(linkedSummary(rows,'tema',today),{total:7,open:5,late:2,waiting:2,done:2});
 equal(linkedSummary(rows,'vazio',today),{total:0,open:0,late:0,waiting:0,done:0});
});
Deno.test('Tarefas do tema: busca ignora acentos e alcança quem se aguarda',()=>{
 equal(view('JOAO'),[['waiting',['retorno']]]);
 equal(view('nada'),[]);
});
Deno.test('Tema não aparece em Tarefas; o concluído vira histórico e sai do Radar',()=>{
 const active=task('tema ativo',{labelIds:['r']});
 const closed=task('tema concluído',{labelIds:['r'],done:true});
 const plain=task('comum');
 equal(listedTasks([active,closed,plain],'r').map(t=>t.id),['tema concluído','comum']);
 equal([active,closed,plain].map(t=>isActiveTheme(t,'r')),[true,false,false]);
 equal(listedTasks([active,plain],undefined).length,2);
});
Deno.test('Virar tema tira da agenda e do foco, só na conversão',()=>{
 const before=task('a',{at:'2026-12-29T12:00:00Z',focusDate:today,due:today});
 const after={...before,labelIds:['r']};
 const result=leavePlanning(before,after,'r');
 equal([result.at,result.focusDate,result.due],[undefined,'',today]);
 equal(leavePlanning(after,{...after,title:'b'},'r').focusDate,today);
 equal(leavePlanning(before,{...before,title:'b'},'r').at,before.at);
});
Deno.test('Encerrar espera mantém a pessoa como envolvida e valida o link do tema',()=>{
 const ana={name:'Ana',personId:'1',role:'waiting_for' as const};
 const done=endWaiting(task('a',{situation:'waiting',waitingFor:'Ana',followUp:today,people:[ana,{...ana,role:'involved'}]}));
 equal([done.situation,done.waitingFor,done.followUp,done.people],['todo','','',[{name:'Ana',personId:'1',role:'involved'}]]);
 equal(draftError({...emptyDraft(),title:'a',link:'https://exemplo.com'}),'');
 equal(!!draftError({...emptyDraft(),title:'a',link:'exemplo.com'}),true);
});
