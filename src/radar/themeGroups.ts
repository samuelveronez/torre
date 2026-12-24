import type {Label} from '../features';
import {labelMatchesArea} from '../labelArea';
import type {Task} from '../task';
import type {RadarTheme} from './radarModel';

export const noLabelGroup='none';
export type ThemeGroup={id:string;name:string;color?:string;items:RadarTheme[]};

const byName=(a:Pick<Label,'name'>,b:Pick<Label,'name'>)=>a.name.localeCompare(b.name,'pt-BR');

/** Labels ativas que formam grupos: a label Radar marca o tema e nunca é grupo nem opção (RL01, RL03). */
export function groupLabels(labels:Label[],radarId?:string){
 return labels.filter(label=>!label.archived&&label.id!==radarId).sort(byName);
}
/** Opções para um tema: as da área dele, mais as que ele já tem (RL06). */
export function themeLabelOptions(labels:Label[],area:Task['area'],selected:string[],radarId?:string){
 return labels
  .filter(label=>label.id!==radarId)
  .filter(label=>selected.includes(label.id)||(!label.archived&&labelMatchesArea(label,area)))
  .sort(byName);
}
/** Grupos em ordem alfabética, "Sem label" no fim. Tema com duas labels entra nos dois (RL02); a ordem dos temas é mantida. */
export function groupThemes(themes:RadarTheme[],labels:Label[],radarId?:string):ThemeGroup[]{
 const active=groupLabels(labels,radarId);
 const named=active.map(({id,name,color})=>({id,name,color,items:themes.filter(({task})=>task.labelIds?.includes(id))}));
 const unlabeled=themes.filter(({task})=>!active.some(({id})=>task.labelIds?.includes(id)));
 return [...named,{id:noLabelGroup,name:'Sem label',items:unlabeled}].filter(group=>group.items.length);
}
/** Marca ou desmarca uma label sem tocar nas outras (Radar e arquivadas continuam). */
export function toggleLabel(labelIds:string[],id:string){
 return labelIds.includes(id)?labelIds.filter(value=>value!==id):[...labelIds,id];
}
