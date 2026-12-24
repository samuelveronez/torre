import {DropdownMenu,DropdownMenuCheckboxItem,DropdownMenuContent,DropdownMenuLabel,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import type {Task} from '@/task';
import type {Label} from '@/features';
import {themeLabelOptions} from './themeGroups';

type Props={task:Task;labels:Label[];radarId?:string;onToggle:(labelId:string)=>void};

/** Classifica o tema pela própria linha, sem abrir o detalhe. */
export function ThemeLabelMenu({task,labels,radarId,onToggle}:Props){
 const selected=task.labelIds??[];
 const options=themeLabelOptions(labels,task.area,selected,radarId);
 const labeled=options.some(label=>!label.archived&&selected.includes(label.id));
 const text=labeled?'Labels':'Definir label';
 return <DropdownMenu>
  <DropdownMenuTrigger asChild>
   <button type="button" className="btn btn-g btn-sm" aria-label={`${text} de ${task.title}`}>{text}</button>
  </DropdownMenuTrigger>
  <DropdownMenuContent align="end" className="tc">
   {options.map(label=><DropdownMenuCheckboxItem key={label.id} className="min-h-9 cursor-pointer" checked={selected.includes(label.id)} onSelect={()=>onToggle(label.id)}>
    <span className="dot" style={{background:label.color}}/>{label.name}{label.archived?' (arquivada)':''}
   </DropdownMenuCheckboxItem>)}
   {!options.length&&<DropdownMenuLabel className="desc">Nenhuma label para esta área. Crie em Configurações › Labels.</DropdownMenuLabel>}
  </DropdownMenuContent>
 </DropdownMenu>;
}
