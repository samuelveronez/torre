export type Subtask={id:string;taskId:string;title:string;done:boolean;position:number;createdAt:string};
export type SubtaskProgress={done:number;total:number};

export function sortSubtasks(list:Subtask[]){
 return [...list].sort((a,b)=>a.position-b.position||a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
}
export function subtasksOf(list:Subtask[],taskId:string){
 return sortSubtasks(list.filter(item=>item.taskId===taskId));
}
/** Progresso por tarefa; tarefas sem subtarefas não aparecem no resultado. */
export function progressByTask(list:Subtask[]){
 const result:Record<string,SubtaskProgress>={};
 for(const item of list){
  const progress=result[item.taskId]??={done:0,total:0};
  progress.total++;
  if(item.done)progress.done++;
 }
 return result;
}
export const progressLabel=({done,total}:SubtaskProgress)=>`${done} de ${total} ${total===1?'subtarefa concluída':'subtarefas concluídas'}`;

/** Posição depois da última. */
export function nextPosition(ordered:Subtask[]){
 return ordered.length?ordered[ordered.length-1].position+1:1;
}
/** Nova posição ao subir (-1) ou descer (1); undefined quando já está na ponta. */
export function movedPosition(ordered:Subtask[],id:string,direction:-1|1):number|undefined{
 const index=ordered.findIndex(item=>item.id===id);
 const neighbor=ordered[index+direction];
 if(index<0||!neighbor)return undefined;
 const beyond=ordered[index+direction*2];
 return beyond?(neighbor.position+beyond.position)/2:neighbor.position+direction;
}
/** Uma subtarefa por linha, sem marcadores de lista; aceita colar uma lista pronta. */
export function subtaskTitles(text:string){
 return text.split(/\r?\n/).map(line=>line.replace(/^\s*(?:[-*•]\s+)?(?:\[[ xX]?\]\s+)?/,'').trim().slice(0,maxSubtaskTitle)).filter(Boolean);
}
export const maxSubtaskTitle=180;
