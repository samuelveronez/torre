import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {supabase} from '@/supabase';
import {nextPosition,progressByTask,subtasksOf,type Subtask} from './subtaskModel';

type Row={id:string;task_id:string;title:string;done:boolean;position:number;created_at:string};
type Patch=Partial<Pick<Subtask,'title'|'done'|'position'>>;
const pageSize=1000;
const fromRow=(row:Row):Subtask=>({id:row.id,taskId:row.task_id,title:row.title,done:row.done,position:row.position,createdAt:row.created_at});

async function fetchAll(userId:string){
 const rows:Row[]=[];
 for(;;){
  const {data,error}=await supabase.from('torre_subtasks').select('*').eq('user_id',userId).order('id').range(rows.length,rows.length+pageSize-1);
  if(error)throw error;
  const batch=data as Row[];
  rows.push(...batch);
  if(batch.length<pageSize)return rows.map(fromRow);
 }
}

/** Subtarefas de todas as tarefas, gravadas uma a uma, sem depender do salvamento da tarefa. */
export function useSubtasks(userId:string){
 const [items,setItems]=useState<Subtask[]>([]);
 const [ready,setReady]=useState(false);
 const [error,setError]=useState('');
 // Impede que uma leitura iniciada antes de uma gravação sobrescreva o resultado dela.
 const changes=useRef(0);
 const pending=useRef(0);

 const reload=useCallback(async()=>{
  const started=changes.current;
  try{
   const next=await fetchAll(userId);
   if(started!==changes.current||pending.current)return;
   setItems(next);
   setReady(true);
   setError('');
  }catch{
   setError('Não foi possível carregar as subtarefas.');
  }
 },[userId]);
 useEffect(()=>{void reload();},[reload]);

 async function write(apply:(list:Subtask[])=>Subtask[],send:()=>PromiseLike<{error:unknown}>){
  const before=items;
  changes.current++;
  pending.current++;
  setItems(apply);
  let failed=false;
  try{
   failed=!!(await send()).error;
  }catch{
   failed=true;
  }finally{
   pending.current--;
   changes.current++;
  }
  if(failed){
   // Volta ao estado anterior mesmo se a releitura também falhar (sem internet).
   setItems(before);
   await reload();
   setError('Não foi possível salvar a subtarefa. Tente novamente.');
   return false;
  }
  setError('');
  return true;
 }
 function insert(list:Subtask[]){
  const ids=new Set(list.map(item=>item.id));
  return write(current=>[...current.filter(item=>!ids.has(item.id)),...list],
   ()=>supabase.from('torre_subtasks').insert(list.map(item=>({id:item.id,user_id:userId,task_id:item.taskId,title:item.title,done:item.done,position:item.position,created_at:item.createdAt}))));
 }
 function add(taskId:string,titles:string[]){
  const first=nextPosition(subtasksOf(items,taskId));
  const createdAt=new Date().toISOString();
  return insert(titles.map((title,index)=>({id:crypto.randomUUID(),taskId,title,done:false,position:first+index,createdAt})));
 }
 function update(id:string,patch:Patch){
  // `single` acusa a subtarefa que já foi removida em outro aparelho.
  return write(current=>current.map(item=>item.id===id?{...item,...patch}:item),
   ()=>supabase.from('torre_subtasks').update(patch).eq('user_id',userId).eq('id',id).select('id').single());
 }
 function remove(id:string){
  return write(current=>current.filter(item=>item.id!==id),
   ()=>supabase.from('torre_subtasks').delete().eq('user_id',userId).eq('id',id));
 }
 const progress=useMemo(()=>progressByTask(items),[items]);
 return {items,progress,ready,error,reload,add,update,remove,restore:(item:Subtask)=>insert([item])};
}

export const SubtasksContext=createContext<ReturnType<typeof useSubtasks>|null>(null);
export function useSubtasksContext(){
 const value=useContext(SubtasksContext);
 if(!value)throw new Error('SubtasksContext ausente');
 return value;
}
