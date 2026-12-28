import {ListChecks} from 'lucide-react';
import {progressLabel} from './subtaskModel';
import {useSubtasksContext} from './useSubtasks';

/** Progresso das subtarefas na linha da lista; some quando não há nenhuma. */
export function SubtaskBadge({taskId}:{taskId:string}){
 const progress=useSubtasksContext().progress[taskId];
 if(!progress)return null;
 const text=progressLabel(progress);
 return <span className="st-badge" role="img" aria-label={text} title={text}><ListChecks size={13} aria-hidden="true"/>{progress.done}/{progress.total}</span>;
}
