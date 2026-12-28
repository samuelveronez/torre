import {movedPosition,nextPosition,progressByTask,progressLabel,subtasksOf,subtaskTitles,type Subtask} from '../../src/subtasks/subtaskModel.ts';
const item=(id:string,position:number,fields:Partial<Subtask>={}):Subtask=>({id,taskId:'t',title:id,done:false,position,createdAt:'2026-12-28T12:00:00Z',...fields});
function equal(actual:unknown,expected:unknown){if(JSON.stringify(actual)!==JSON.stringify(expected))throw new Error(`${JSON.stringify(actual)} != ${JSON.stringify(expected)}`);}

Deno.test('Subtarefas: progresso por tarefa, sem contar tarefas vazias',()=>{
 const progress=progressByTask([item('a',1,{done:true}),item('b',2),item('c',1,{taskId:'u'})]);
 equal(progress,{t:{done:1,total:2},u:{done:0,total:1}});
 equal(progressLabel(progress.t),'1 de 2 subtarefas concluídas');
 equal(progressLabel(progress.u),'0 de 1 subtarefa concluída');
});
Deno.test('Subtarefas: mover grava só uma linha e respeita as pontas',()=>{
 const list=[item('c',3),item('a',1),item('b',2),item('x',0,{taskId:'u'})];
 const order=(id:string,direction:-1|1)=>{
  const position=movedPosition(subtasksOf(list,'t'),id,direction);
  return position===undefined?undefined:subtasksOf(list.map(i=>i.id===id?{...i,position}:i),'t').map(i=>i.id).join('');
 };
 equal([order('c',-1),order('b',-1),order('a',1),order('b',1)],['acb','bac','bac','acb']);
 equal([order('a',-1),order('c',1),order('z',1)],[undefined,undefined,undefined]);
 equal([nextPosition(subtasksOf(list,'t')),nextPosition([])],[4,1]);
});
Deno.test('Subtarefas: colar uma lista cria uma por linha, sem marcadores',()=>{
 equal(subtaskTitles('- Ligar\r\n\n* [ ] Enviar\n[x] Revisar\n  Fechar  '),['Ligar','Enviar','Revisar','Fechar']);
 equal(subtaskTitles('-10% de desconto'),['-10% de desconto']);
 equal(subtaskTitles('   '),[]);
});
