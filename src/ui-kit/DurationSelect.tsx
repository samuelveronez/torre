import {durationOptions} from '@/duration';

type Props={id:string;name?:string;value?:string;defaultValue?:string;onChange?:(value:string)=>void};

// Vazio = sem estimativa. Mantém na lista durações antigas fora das opções.
export function DurationSelect({id,name,value,defaultValue,onChange}:Props){
 const current=Number(value??defaultValue);
 const options=!current||durationOptions.includes(current)?durationOptions:[...durationOptions,current].sort((a,b)=>a-b);
 return <select id={id} className="inp" name={name} value={value} defaultValue={defaultValue} onChange={onChange&&(e=>onChange(e.target.value))}>
  <option value="">Sem estimativa</option>
  {options.map(m=><option key={m} value={m}>{m} min</option>)}
 </select>;
}
