import {useEffect,useMemo,useState} from 'react';
import {Plus,Search,Share} from 'lucide-react';
import type {Task} from '@/task';
import type {Label} from '@/features';
import type {Subtask} from '@/subtasks/subtaskModel';
import {Seg} from '@/ui-kit/Seg';
import {Sw} from '@/ui-kit/Sw';
import {usePreference} from '@/uiState';
import {RadarDetail} from './RadarDetail';
import type {NewAction} from './LinkedTasks';
import {linkedSummary} from './linkedTasksModel';
import {NewThemeDialog} from './NewThemeDialog';
import {ExportThemesDialog} from './ExportThemesDialog';
import {useRadar} from './useRadar';
import {RadarGroup} from './RadarGroup';
import {ThemeRow} from './ThemeRow';
import {filterThemes,isActiveTheme,noFilters,radarCounters,radarLabelId,sortThemes,temperatureNames,type RadarFilters,type ThemeDraft,type RadarTheme,type Temperature} from './radarModel';
import {groupThemes,noLabelGroup} from './themeGroups';

type Props={
 focus?:{key:number;id:string};
 userId:string;
 tasks:Task[];
 labels:Label[];
 people:{id:string;name:string}[];
 ensurePerson:(name:string)=>Promise<{id:string;name:string}>;
 /** Filtro de área do topo: 'Tudo', 'Pessoal' ou 'Profissional'. */
 area:string;
 defaultArea:Task['area'];
 onRefresh:()=>Promise<void>;
 onOpenTask:(id:string)=>void;
 onCompleteTask:(id:string)=>Promise<unknown>;
 onReopenTask:(id:string)=>Promise<unknown>;
 onSaveTask:(taskId:string,fields:Pick<ThemeDraft,'title'|'description'|'link'|'area'|'personName'|'labelIds'>)=>Promise<boolean>;
 onToggleLabel:(taskId:string,labelId:string)=>Promise<boolean>;
 onCreated:()=>void;
 onCreateAction:(theme:Task,action:NewAction)=>Promise<boolean>;
 onConvertSubtasks:(theme:Task,items:Subtask[])=>Promise<boolean>;
 onEndWaiting:(themeId:string)=>Promise<boolean>;
 onClose:(themeId:string)=>Promise<boolean>;
};

type Mode='label'|'flat';
const modes=[{value:'label' as const,label:'Por label'},{value:'flat' as const,label:'Lista única'}];

export function Radar({focus,userId,tasks,labels,people,ensurePerson,area,defaultArea,onRefresh,onOpenTask,onCompleteTask,onReopenTask,onSaveTask,onToggleLabel,onCreated,onCreateAction,onConvertSubtasks,onEndWaiting,onClose}:Props){
 const radarId=radarLabelId(labels);
 const themeTasks=useMemo(()=>tasks.filter(t=>isActiveTheme(t,radarId)),[tasks,radarId]);
 const radar=useRadar(userId,useMemo(()=>themeTasks.map(t=>t.id),[themeTasks]));
 const [filters,setFilters]=useState<RadarFilters>(noFilters);
 const [openId,setOpenId]=useState('');
 // Link vindo do Modo IA: abre o tema pedido.
 useEffect(()=>{if(focus)setOpenId(focus.id);},[focus?.key]);
 // Labels já marcadas em "Novo tema"; null = formulário fechado.
 const [newLabels,setNewLabels]=useState<string[]|null>(null);
 const [exporting,setExporting]=useState(false);
 const [mode,setMode]=usePreference<Mode>(userId,'radar-mode','label');
 const [closed,setClosed]=usePreference<string[]>(userId,'radar-closed-groups',[]);
 const themes:RadarTheme[]=themeTasks.flatMap(task=>radar.records[task.id]?[{task,record:radar.records[task.id]}]:[]);
 const inArea=themes.filter(({task})=>area==='Tudo'||task.area===area);
 const counters=radarCounters(inArea,radar.today);
 const shown=sortThemes(filterThemes(inArea,filters,radar.today),radar.today);
 const open=themes.find(t=>t.task.id===openId);
 const filtered=!!filters.query||filters.temperature!=='todas'||filters.pendingOnly;
 const groups=groupThemes(shown,labels,radarId);
 const allClosed=groups.every(group=>closed.includes(group.id));

 async function changeLabel(taskId:string,labelId:string){
  const saved=await onToggleLabel(taskId,labelId);
  // O tema pode ter mudado de grupo: devolve o foco à linha onde ele está agora.
  if(saved)requestAnimationFrame(()=>document.querySelector<HTMLElement>(`[data-theme-row="${taskId}"]`)?.focus());
 }
 const row=(theme:RadarTheme,groupId?:string)=><ThemeRow key={theme.task.id} theme={theme} linked={linkedSummary(tasks,theme.task.id,radar.today)} today={radar.today} labels={labels} radarId={radarId} groupId={groupId} onOpen={()=>setOpenId(theme.task.id)} onToggleLabel={labelId=>void changeLabel(theme.task.id,labelId)}/>;

 return <div className="radar tc" style={{maxWidth:920,width:'100%',display:'flex',flexDirection:'column',gap:16}}>
  <div style={{display:'flex',flexWrap:'wrap',alignItems:'flex-start',gap:12}}>
   <div style={{flex:'1 1 280px'}}>
    <h1 style={{margin:0,fontSize:24,lineHeight:1.2,fontWeight:600}}>Radar</h1>
    <p className="desc" style={{marginTop:4,fontSize:14}}>Temas para acompanhar de perto. O Radar monitora; a tarefa executa. Temas não entram no planejamento da semana.</p>
   </div>
   <button type="button" className="btn" disabled={!shown.length} onClick={()=>setExporting(true)}><Share size={16} aria-hidden="true"/>Exportar</button>
   <button type="button" className="btn btn-p" onClick={()=>setNewLabels([])}><Plus size={16} aria-hidden="true"/>Novo tema</button>
  </div>
  <div className="tc-summary">
   <div className="tc-card-s" style={{padding:'12px 16px'}}><div className="desc">Monitorados</div><div style={{fontSize:24,fontWeight:600}}>{counters.monitored}</div></div>
   <div className="tc-card-s" style={{padding:'12px 16px'}}><div className="desc">Em atenção ou críticos</div><div style={{fontSize:24,fontWeight:600}}>{counters.attention}</div></div>
   <div className="tc-card-s" style={{padding:'12px 16px'}}><div className="desc">Revisão pendente</div><div style={{fontSize:24,fontWeight:600,color:counters.pending?'var(--tc-danger)':undefined}}>{counters.pending}</div></div>
  </div>
  <div style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'center'}}>
   <div style={{position:'relative',flex:'1 1 220px'}}>
    <Search size={14} aria-hidden="true" style={{position:'absolute',left:10,top:11,color:'var(--muted-foreground)'}}/>
    <input className="inp" style={{paddingLeft:30}} type="search" aria-label="Buscar temas" placeholder="Buscar por título ou anotação" value={filters.query} onChange={e=>setFilters({...filters,query:e.target.value})}/>
   </div>
   <select className="inp" style={{width:'auto'}} aria-label="Temperatura" value={filters.temperature} onChange={e=>setFilters({...filters,temperature:e.target.value as RadarFilters['temperature']})}>
    <option value="todas">Todas as temperaturas</option>
    {(Object.keys(temperatureNames) as Temperature[]).map(key=><option key={key} value={key}>{temperatureNames[key]}</option>)}
   </select>
   <span style={{display:'inline-flex',alignItems:'center',gap:8,fontSize:14}}>
    <Sw checked={filters.pendingOnly} onChange={pendingOnly=>setFilters({...filters,pendingOnly})} label="Só revisão pendente"/>
    Só revisão pendente
   </span>
  </div>
  <div style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'center',justifyContent:'space-between'}}>
   <Seg label="Organização da lista" value={mode} options={modes} onChange={setMode}/>
   {mode==='label'&&!filtered&&groups.length>0&&<button type="button" className="btn btn-g btn-sm" onClick={()=>setClosed(allClosed?[]:groups.map(group=>group.id))}>{allClosed?'Expandir todos':'Recolher todos'}</button>}
  </div>
  {radar.error&&<div role="alert" className="notice">Não foi possível sincronizar o Radar: {radar.error}</div>}
  {!radar.ready&&<p className="desc" role="status">Carregando o Radar…</p>}
  {radar.ready&&!shown.length&&<section className="tc-card-s" style={{padding:24}}>
   <h2 style={{margin:0,fontSize:16,fontWeight:600}}>{filtered?'Nenhum tema com esses filtros':area==='Tudo'?'Nenhum tema no Radar':`Nenhum tema na área ${area}`}</h2>
   <p className="desc" style={{marginTop:4}}>{filtered?'Ajuste a busca ou os filtros.':'Use “Novo tema” para criar o primeiro, ou aplique a label Radar a uma tarefa.'}</p>
  </section>}
  {mode==='flat'&&shown.length>0&&<section className="tc-card-s rd-list" aria-label="Temas">{shown.map(theme=>row(theme))}</section>}
  {mode==='label'&&groups.map(group=><RadarGroup key={group.id} group={group} today={radar.today} open={filtered||!closed.includes(group.id)} locked={filtered}
   onToggle={()=>setClosed(ids=>ids.includes(group.id)?ids.filter(id=>id!==group.id):[...ids,group.id])}
   onNew={group.id===noLabelGroup?undefined:()=>setNewLabels([group.id])}>
   {group.items.map(theme=>row(theme,group.id))}
  </RadarGroup>)}
  {open&&<RadarDetail key={open.task.id} onConvertSubtasks={onConvertSubtasks} onEndWaiting={onEndWaiting} userId={userId} onCompleteTask={onCompleteTask} onReopenTask={onReopenTask} theme={open} tasks={tasks} radar={radar} people={people} labels={labels} radarId={radarId} onRefresh={onRefresh} onSaveTask={onSaveTask} onClose={()=>setOpenId('')} onEditTask={onOpenTask} onCreateAction={onCreateAction} onEnd={async()=>{const ok=await onClose(open.task.id);if(ok)setOpenId('');return ok;}}/>}
 {exporting&&<ExportThemesDialog themes={shown} tasks={tasks} labels={labels} radarId={radarId} today={radar.today} defaultArea={defaultArea} onClose={()=>setExporting(false)}/>}
 {newLabels&&<NewThemeDialog people={people} labels={labels} radarId={radarId} defaultArea={defaultArea} defaultLabelIds={newLabels} onClose={()=>setNewLabels(null)} onCreate={async draft=>{const result=await radar.createTheme(draft,ensurePerson,onRefresh);if('error' in result)return result.error;setNewLabels(null);setOpenId(result.id);onCreated();return '';}}/>}
 </div>;
}
