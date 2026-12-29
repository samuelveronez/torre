import {useState} from 'react';
import {subtasksOf,type Subtask} from '@/subtasks/subtaskModel';
import {useSubtasksContext} from '@/subtasks/useSubtasks';

type Props={
 themeId:string;
 onConvert:(items:Subtask[])=>Promise<boolean>;
};

/** Tema não usa subtarefas. Se a tarefa já tinha quando virou tema, oferece levá-las para as tarefas vinculadas. */
export function ThemeSubtasks({themeId,onConvert}:Props){
 const {items,remove}=useSubtasksContext();
 const [busy,setBusy]=useState(false);
 const [failed,setFailed]=useState(false);
 const list=subtasksOf(items,themeId);
 if(!list.length)return null;

 async function convert(){
  setBusy(true);
  setFailed(false);
  try{
   // Só apaga as subtarefas depois que as tarefas foram gravadas.
   let ok=await onConvert(list);
   for(const item of list)ok=ok&&await remove(item.id);
   setFailed(!ok);
  }finally{
   setBusy(false);
  }
 }
 return <div className="tc-card-s rd-notice" role="group" aria-label="Subtarefas anteriores">
  <span>{list.length===1?'Há 1 subtarefa':`Há ${list.length} subtarefas`} de quando este tema era uma tarefa.</span>
  <button type="button" className="btn btn-sm" disabled={busy} onClick={()=>void convert()}>{busy?'Transformando…':'Transformar em tarefas vinculadas'}</button>
  {failed&&<span className="rd-alert" role="alert">Não foi possível concluir. Tente novamente.</span>}
 </div>;
}
