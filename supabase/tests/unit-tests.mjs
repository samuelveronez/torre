import assert from 'node:assert/strict';
const tests=[];
const {baySnapshot,planBayChange,reverseBayChange}=await import('../../src/bayActions.ts');
const bayTask={id:'t',title:'Pedido',area:'Pessoal',done:false,priority:'none',due:'',labelIds:[],description:'Preservar'};
const {contactsFor,dailyPlan,dailyRoute,freeMinutes}=await import('../../src/bayPlanner.ts');
tests.push({name:'Baía vincula contatos antigos e preserva homônimos com identificador',run(){
 const list=contactsFor([
  {...bayTask,situation:'waiting',waitingFor:' lia '},
  {...bayTask,people:[{personId:'b',name:'Ana',role:'involved'}]},
 ],[{id:'a',name:'Lia'},{id:'b',name:'Ana'},{id:'c',name:'Ana'}],[{person_id:'a',conversation_date:'2026-12-15'}]);
 assert.deepEqual(list.find(p=>p.id==='a').waiting,[0]);
 assert.deepEqual(list.find(p=>p.id==='a').dates,['2026-12-15']);
 assert.deepEqual(list.find(p=>p.id==='b').items,[1]);
 assert.deepEqual(list.find(p=>p.id==='c').items,[]);
}});
tests.push({name:'Baía valida cobrança e restaura o lembrete ao desfazer retorno',run(){
 const task={...bayTask,situation:'waiting',waitingFor:'Lia',followUp:'2026-12-21',at:'2026-12-21T12:00:00Z',reservationKind:'reminder'};
 assert.throws(()=>planBayChange(task,[],{action:'follow',followUp:'2026-02-30'}));
 const follow=planBayChange(task,[],{action:'follow',followUp:'2026-12-23'});
 assert.equal(follow.after.at,task.at);
 const change=planBayChange(follow.after,[],{action:'received'});
 assert.equal(change.after.situation,'todo');
 assert.equal(change.after.at,undefined);
 assert.deepEqual(reverseBayChange(change.after,change).after,follow.after);
 assert.throws(()=>planBayChange(change.after,[],{action:'received'}));
}});
tests.push({name:'Baía desconta horários sobrepostos uma vez e protege agendas privadas',run(){
 assert.equal(freeMinutes(480,720,[{start:500,end:600},{start:550,end:650}]),90);
 const now=new Date(2026,11,21,8);
 const hours=[];
 hours[now.getDay()]={enabled:true,start:8,end:17,lunch:{enabled:true,start:12,end:13}};
 const event={calendar_id:'x',title:'Privado',start_at:'2026-12-21T11:00:00',end_at:'2026-12-21T13:00:00',blocks_time:true};
 const context={hours,events:[event,{...event,response_status:'declined'}],calendars:[{id:'x',selected:true,blocks_time:true,mode:'busy'}]};
 const plan=dailyPlan([{...bayTask,due:'2026-12-20'},{...bayTask,id:'r'},{...bayTask,id:'d',done:true,completedAt:now.toISOString()}],
  [{task_id:'r',temperature:'critico'}],context,now,()=>1);
 assert.deepEqual(plan.queue,[0,1]);
 assert.equal(plan.weekEnd,'2026-12-27');
 assert.equal(plan.weekCompleted,1);
 const route=dailyRoute([bayTask],[],now,()=>1);
 assert.equal('agenda' in route,false);
 assert.equal('tomorrow' in route,false);
 assert.deepEqual(plan.week,[0]);
 assert.deepEqual(plan.completed,['Pedido']);
 assert.equal(plan.agenda.available,420);
 assert.deepEqual(plan.agenda.entries.map(e=>e.title),['Ocupado']);
}});
const bayLabels=[
 {id:'a',name:'Saúde',area:'personal'},{id:'b',name:'Trabalho',area:'professional'},
 {id:'c',name:'Radar'},{id:'d',name:'Antiga',archived:true},{id:'e',name:'Casa'},
];
tests.push({name:'Baía separa concluídas e não envia identificadores ao mapa',run(){
 const view=baySnapshot([bayTask,{...bayTask,id:'fechada',done:true}],bayLabels,[]);
 assert.deepEqual(view.ids,['t','fechada']);
 assert.equal(view.data.history[0].index,1);
 assert.equal(view.data.history[0].id,undefined);
 assert.equal(view.data.summary.personal,1);
 assert.deepEqual(view.data.destinations.map(item=>item.name),['Casa','Saúde','Trabalho']);
}});
tests.push({name:'Baía classifica sem apagar vínculos arquivados e recusa Radar, outra área e múltiplos temas',run(){
 const move=(task,destination)=>planBayChange(task,bayLabels,{action:'move',destination});
 const change=move({...bayTask,labelIds:['d']},'Saúde');
 assert.deepEqual(change.after.labelIds,['d','a']);
 assert.deepEqual(reverseBayChange(change.after,change).after.labelIds,['d']);
 assert.deepEqual(move(change.after,'Casa').after.labelIds,['d','e']);
 for(const name of ['Radar','Trabalho','Antiga','Ausente'])assert.throws(()=>move(bayTask,name));
 assert.throws(()=>move({...bayTask,labelIds:['a','e']},'Saúde'));
}});
tests.push({name:'Baía preserva a agenda ao editar, restaura a reserva ao desfazer e rejeita conflitos',run(){
 const task={...bayTask,at:'2027-05-01T14:00:00Z',reservationKind:'execution'};
 const edit={action:'edit',title:'Novo',due:'2027-01-02',priority:'medium'};
 const updated=planBayChange(task,[],edit).after;
 assert.equal(updated.at,task.at);
 assert.equal(updated.description,'Preservar');
 const change=planBayChange(updated,[],{...edit,action:'complete'});
 assert.equal(change.after.at,undefined);
 assert.equal(reverseBayChange(change.after,change).after.at,task.at);
 assert.throws(()=>reverseBayChange({...change.after,title:'Outra edição'},change));
 assert.throws(()=>planBayChange(task,[],{...edit,due:'2027-02-31'}));
 assert.throws(()=>planBayChange(task,[],{...edit,title:'   '}));
 assert.throws(()=>planBayChange({...task,labelIds:['c']},bayLabels,edit));
 assert.equal(planBayChange(change.after,[],{action:'reopen'}).after.done,false);
}});
const {bayData}=await import('../../src/bayData.ts');
tests.push({name:'Baía usa somente abertas, mantém a origem e não repassa campos privados desnecessários',run(){
 const labels=[{id:'a',name:'Radar'},{id:'b',name:'Antiga',archived:true}];
 const task={id:'x',title:'Tema',area:'Pessoal',labelIds:['a','b'],description:'restrita',createdAt:'2026-12-01T02:30:00Z'};
 const child={...task,id:'z',labelIds:[],radarTaskId:'x',waitingFor:'Lia',situation:'waiting'};
 const data=bayData([{...task,id:'y',done:true},task,child],labels,[{task_id:'x',temperature:'critico',next_review_date:null}]);
 assert.deepEqual(data.ids,['x','z']);
 assert.deepEqual(data.tarefas[0].slice(6),[['Radar'],[],['critico',null],'2026-11-30']);
 assert.deepEqual(data.tarefas[1].slice(6,9),[[],[['Lia','w']],null]);
 assert.equal(JSON.stringify(data.tarefas).includes('restrita'),false);
 assert.deepEqual(bayData([],[],[]),{ids:[],tarefas:[]});
}});
globalThis.Deno={test:(name,run)=>tests.push({name,run})};
for(const file of ['task_view_test','scheduling_test','calendar_test','task_drag_test','label_area_test','painel_model_test','radar_model_test','radar_export_test','linked_tasks_test','functional_test','subtasks_test'])await import(`./${file}.ts`);
const {primaryPerson,composePeople}=await import('../../src/task.ts');
tests.push({name:'Pessoa única da tarefa: prioriza quem se aguarda, converte nome antigo e preserva demais vínculos',run(){
 const ana={name:'Ana',personId:'p1',role:'involved'},rui={name:'Rui',personId:null,role:'waiting_for'};
 assert.deepEqual(primaryPerson({people:[ana,rui]}),{primary:rui,others:[ana]});
 assert.deepEqual(primaryPerson({people:[ana]}),{primary:ana,others:[]});
 assert.deepEqual(primaryPerson({waitingFor:' Cardia '}),{primary:{name:'Cardia',personId:null,role:'waiting_for'},others:[]});
 assert.deepEqual(primaryPerson({}),{primary:null,others:[]});
 assert.deepEqual(composePeople({name:'Cardia',personId:'p2'},true,[ana]),[{name:'Cardia',personId:'p2',role:'waiting_for'},ana]);
 assert.deepEqual(composePeople({name:'ana',personId:'p1'},false,[ana]),[{name:'ana',personId:'p1',role:'involved'}]);
 assert.deepEqual(composePeople(null,false,[]),[]);
}});
const {hiddenReservationCount}=await import('../../src/reservationVisibility.ts');
tests.push({name:'Aviso considera período, filtros, tarefas concluídas e reservas atravessando meia-noite',run(){
 const task=(id,at,extra={})=>({id,at,minutes:30,done:false,...extra});
 const rows=[task('night','2026-10-09T23:45:00'),task('day','2026-10-10T10:00:00'),task('future','2026-10-11T10:00:00'),task('done','2026-10-10T11:00:00',{done:true})];
 assert.equal(hiddenReservationCount(rows,[],[new Date('2026-10-10T12:00:00')]),2);
 assert.equal(hiddenReservationCount(rows,[rows[1]],[new Date('2026-10-10T12:00:00')]),1);
 assert.equal(hiddenReservationCount(rows,rows,[new Date('2026-10-10T12:00:00')]),0);
 assert.equal(hiddenReservationCount(rows,[],[new Date('2026-10-09T12:00:00'),new Date('2026-10-10T12:00:00')]),2);
}});
const {dayLoad,loadLabel}=await import('../../src/dayLoad.ts');
tests.push({name:'Carga do dia soma reservas ativas dentro da jornada e respeita dias sem jornada',run(){
 const hours=Array.from({length:7},(_,i)=>({enabled:i>0&&i<6,start:8,end:18}));
 const task=(at,minutes,extra={})=>({id:at,at,minutes,done:false,...extra});
 const rows=[task('2026-10-19T09:00:00',90),task('2026-10-19T14:00:00',120),task('2026-10-19T16:00:00',30,{done:true}),task('2026-10-18T23:30:00',60)];
 const monday=dayLoad(new Date('2026-10-19T12:00:00'),hours,rows);
 assert.deepEqual([monday.planned,monday.capacity,Math.round(monday.ratio*100)],[240,600,40]);
 assert.equal(loadLabel(monday),'4 h de 10 h');
 const sunday=dayLoad(new Date('2026-10-18T12:00:00'),hours,rows);
 assert.equal(sunday.planned,30);assert.equal(sunday.ratio,0);
 assert.equal(loadLabel(sunday),'30 min sem jornada');
 assert.equal(loadLabel(dayLoad(new Date('2026-10-24T12:00:00'),hours,[])),'Sem jornada');
 assert.equal(dayLoad(new Date('2026-10-19T12:00:00'),hours,[task('2026-10-19T08:00:00',900)]).ratio,1);
}});
const {groupConversations}=await import('../../src/agent/groupConversations.ts');
tests.push({name:'Histórico do Modo IA agrupa por Hoje, Ontem, Esta semana e Anteriores e omite grupos vazios',run(){
 const now=new Date('2026-10-19T15:00:00');
 const at=(days,hour=9)=>{const d=new Date(now);d.setDate(d.getDate()-days);d.setHours(hour,0,0,0);return d.toISOString();};
 const c=(id,days,hour)=>({conversation_id:id,title:id,updated_at:at(days,hour),run_count:1});
 const groups=groupConversations([c('a',0,1),c('b',1,23),c('c',2),c('d',6),c('e',7),c('f',30)],now);
 assert.deepEqual(groups.map(g=>[g.title,g.items.map(i=>i.conversation_id)]),[['Hoje',['a']],['Ontem',['b']],['Esta semana',['c','d']],['Anteriores',['e','f']]]);
 assert.deepEqual(groupConversations([c('x',0)],now).map(g=>g.title),['Hoje']);
 assert.deepEqual(groupConversations([],now),[]);
}});
tests.push({name:'Carga do dia soma tarefas e reuniões com horário sem contar duas vezes a sobreposição',run(){
 const hours=Array.from({length:7},(_,i)=>({enabled:i>0&&i<6,start:8,end:18}));
 const task=(at,minutes)=>({id:at,at,minutes,done:false});
 const meeting=(start,end,extra={})=>({start_at:start,end_at:end,all_day:false,blocks_time:true,...extra});
 const day=new Date('2026-10-20T12:00:00');
 const tasks=[task('2026-10-20T10:00:00',60)];
 const meetings=[meeting('2026-10-20T09:00:00','2026-10-20T10:30:00'),meeting('2026-10-20T14:00:00','2026-10-20T15:00:00')];
 const load=dayLoad(day,hours,tasks,meetings);
 assert.equal(load.planned,180,'09:00-11:00 merged (120) + 60 de reunião à tarde, tarefa sobreposta conta uma vez');
 assert.equal(loadLabel(load),'3 h de 10 h');
 assert.equal(dayLoad(day,hours,tasks,[meeting('2026-10-20T00:00:00','2026-10-21T00:00:00',{all_day:true})]).planned,60,'evento de dia inteiro não conta');
 assert.equal(dayLoad(day,hours,[],[meeting('2026-10-20T09:00:00','2026-10-20T10:00:00',{blocks_time:false})]).planned,0,'evento que não bloqueia não conta');
 assert.equal(dayLoad(day,hours,[],[meeting('2026-10-19T23:30:00','2026-10-20T00:30:00')]).planned,30,'reunião atravessando a meia-noite conta só a parte do dia');
}});
const {hourToClock,clockToHour}=await import('../../src/hourClock.ts');
tests.push({name:'Jornada aceita minutos quebrados e desconta o almoço da capacidade',run(){
 assert.equal(hourToClock(8.5),'08:30');assert.equal(hourToClock(8.25),'08:15');assert.equal(clockToHour('08:15'),8.25);
 const lunch={enabled:true,start:12,end:13.5};
 const hours=Array.from({length:7},()=>({enabled:true,start:8.5,end:18,lunch}));
 const day=dayLoad(new Date('2026-10-19T12:00:00'),hours,[]);
 assert.equal(day.capacity,9.5*60-90);
 hours[1].lunch={...lunch,enabled:false};
 assert.equal(dayLoad(new Date('2026-10-19T12:00:00'),hours,[]).capacity,9.5*60);
 hours[1].lunch={enabled:true,start:7,end:8};
 assert.equal(dayLoad(new Date('2026-10-19T12:00:00'),hours,[]).capacity,9.5*60);
}});
const {dayOverview,featuredPosition,followUpText,formatMinutes,orderFocus,orderTasks}=await import('../../src/home/dayModel.ts');
const dayTask=(id,fields={})=>({id,title:id,area:'Pessoal',minutes:30,due:'',source:'Torre',done:false,...fields});
tests.push({name:'Nova Home separa grupos sem repetir tarefa e conta concluídas pelo dia real',run(){
 const date=new Date('2026-10-05T12:00:00');
 const rows=[
  dayTask('foco',{focusDate:'2026-10-05',due:'2026-10-01',minutes:45}),
  dayTask('atrasada',{due:'2026-10-02'}),
  dayTask('hoje',{due:'2026-10-05'}),
  dayTask('retorno',{situation:'waiting',followUp:'2026-10-05'}),
  dayTask('retorno futuro',{situation:'waiting',followUp:'2026-10-09'}),
  dayTask('sem data'),
  dayTask('concluída hoje',{done:true,completedAt:new Date('2026-10-05T23:30:00').toISOString()}),
  dayTask('concluída ontem',{done:true,due:'2026-10-05',completedAt:new Date('2026-10-04T23:30:00').toISOString()}),
 ];
 const view=dayOverview(rows,date);
 const ids=list=>list.map(t=>t.id);
 assert.deepEqual(ids(view.planned),['foco','atrasada','hoje','retorno']);
 assert.deepEqual(ids(view.focus),['foco']);
 assert.deepEqual(ids(view.late),['atrasada']);
 assert.deepEqual(ids(view.waiting),['retorno']);
 assert.deepEqual(ids(view.completed),['concluída hoje']);
 assert.equal(view.plannedMinutes,135);
}});
tests.push({name:'Nova Home ordena sem alterar a lista e mantém o destaque escolhido',run(){
 const rows=[dayTask('a',{minutes:60,due:''}),dayTask('b',{minutes:15,priority:'high',due:'2026-10-06'}),dayTask('c',{minutes:30,priority:'low',due:'2026-10-05'})];
 const ids=list=>list.map(t=>t.id);
 assert.deepEqual(ids(orderTasks(rows,'due')),['a','b','c']);
 assert.deepEqual(ids(orderTasks(rows,'duration')),['b','c','a']);
 assert.deepEqual(ids(orderTasks(rows,'priority')),['b','c','a']);
 assert.deepEqual(ids(orderFocus(rows,'due')),['c','b','a']);
 assert.deepEqual(ids(rows),['a','b','c']);
 assert.equal(featuredPosition(rows,'c'),2);
 assert.equal(featuredPosition(rows,'concluída'),0);
 assert.equal(formatMinutes(0),'0 min');
 assert.equal(formatMinutes(135),'2 h 15 min');
}});
tests.push({name:'Nova Home sinaliza acompanhamento vencido, sem marcar o de hoje ou sem data',run(){
 const rows=[
  dayTask('vencido',{situation:'waiting',followUp:'2026-10-02'}),
  dayTask('hoje',{situation:'waiting',followUp:'2026-10-05'}),
  dayTask('sem data em foco',{situation:'waiting',focusDate:'2026-10-05'}),
 ];
 const view=dayOverview(rows,new Date('2026-10-05T12:00:00'));
 assert.equal(view.waiting.length,3);
 assert.deepEqual(view.waitingLate.map(t=>t.id),['vencido']);
 assert.deepEqual(followUpText('2026-10-07','2026-12-24'),{text:'Acompanhamento venceu há 78 dias',late:true});
 assert.deepEqual(followUpText('2026-10-04','2026-10-05'),{text:'Acompanhamento venceu ontem',late:true});
 assert.deepEqual(followUpText('2026-10-05','2026-10-05'),{text:'Acompanhar hoje',late:false});
 assert.deepEqual(followUpText('2026-10-09','2026-10-05'),{text:'Acompanhar 09/10',late:false});
}});
const {compareDuration,durationText,durationValue,estimateSummary,readDuration,titleWithDuration}=await import('../../src/duration.ts');
const {needsReservationChoice}=await import('../../src/reservationChoices.ts');
tests.push({name:'Duração opcional não vira tempo previsto e fica no fim da ordenação',run(){
 const none=dayTask('sem',{minutes:30,estimated:false});
 const thirty=dayTask('trinta',{minutes:30,estimated:true});
 const long=dayTask('longa',{minutes:60,estimated:true});
 assert.equal(durationText(none),'');
 assert.equal(durationText(thirty),'30 min');
 assert.equal(titleWithDuration(none),none.title);
 assert.equal(durationValue(none),'');
 assert.deepEqual(readDuration(''),{minutes:30,estimated:false});
 assert.deepEqual(readDuration('30'),{minutes:30,estimated:true});
 assert.deepEqual(estimateSummary([none,thirty,long]),{minutes:90,unestimated:1});
 assert.deepEqual([none,long,thirty].sort(compareDuration).map(t=>t.id),['trinta','longa','sem']);
}});
tests.push({name:'Reservar outro horário com nova duração não pergunta sobre a reserva antiga',run(){
 const before={...dayTask('a',{minutes:30}),at:'2026-10-05T13:00:00Z'};
 assert.equal(needsReservationChoice(before,{...before,minutes:45}),true);
 assert.equal(needsReservationChoice(before,{...before,minutes:45,at:'2026-10-05T15:00:00Z'}),false);
}});
let failed=0;
for(const {name,run} of tests){try{await run();console.log('PASS '+name);}catch(error){failed++;console.error('FAIL '+name,error.message);}}
console.log(`${tests.length-failed}/${tests.length} testes passaram`);
process.exitCode=failed?1:0;
