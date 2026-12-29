import {useState} from 'react';
import {Maximize2,Minimize2,X} from 'lucide-react';
import {Sheet,SheetContent,SheetTitle,SheetDescription} from '@/components/ui/sheet';
import {formatDue} from '@/ui-kit/format';
import type {Label} from '@/features';
import {primaryPerson,type Task} from '@/task';
import type {useRadar} from './useRadar';
import {ThemeForm} from './ThemeForm';
import {LinkedTasks,type NewAction} from './LinkedTasks';
import {usePreference} from '@/uiState';
import {ThemeSubtasks} from './ThemeSubtasks';
import type {Subtask} from '@/subtasks/subtaskModel';
import {draftChanged,draftError,draftFromTheme,sameLabels,linkedActions,nextReviewDate,reviewPending,type RadarTheme,type ThemeDraft} from './radarModel';

type Tab='theme'|'tasks';
type Props={
 userId:string;
 theme:RadarTheme;
 tasks:Task[];
 radar:ReturnType<typeof useRadar>;
 onClose:()=>void;
 onEditTask:(id:string)=>void;
 onCompleteTask:(id:string)=>Promise<unknown>;
 onReopenTask:(id:string)=>Promise<unknown>;
 people:{id:string;name:string}[];
 labels:Label[];
 onSaveTask:(taskId:string,fields:Pick<ThemeDraft,'title'|'description'|'link'|'area'|'personName'|'labelIds'>)=>Promise<boolean>;
 onCreateAction:(theme:Task,action:NewAction)=>Promise<boolean>;
 onConvertSubtasks:(theme:Task,items:Subtask[])=>Promise<boolean>;
 onEndWaiting:(id:string)=>Promise<boolean>;
 onEnd:()=>Promise<boolean>;
 radarId?:string;
 onRefresh:()=>Promise<void>;
};

export function RadarDetail({userId,theme,tasks,radar,people,labels,radarId,onRefresh,onClose,onEditTask,onCompleteTask,onReopenTask,onSaveTask,onCreateAction,onConvertSubtasks,onEndWaiting,onEnd}:Props){
 const {task,record}=theme;
 const saved=draftFromTheme(theme,radarId);
 const [draft,setDraft]=useState<ThemeDraft>(saved);
 const [status,setStatus]=useState<'idle'|'saving'|'saved'|'error'>('idle');
 const [problem,setProblem]=useState('');
 const [actionDraft,setActionDraft]=useState(false);
 // O painel lateral mostra uma aba por vez; a janela ampliada mostra as duas partes lado a lado.
 const [tab,setTab]=usePreference<Tab>(userId,'radar-detail-tab','theme');
 const [wide,setWide]=usePreference(userId,'radar-detail-wide',false);
 const [confirmEnd,setConfirmEnd]=useState(false);
 const [busy,setBusy]=useState(false);
 const dirty=draftChanged(draft,saved);
 const actionCount=linkedActions(tasks,task.id).length;
 const pending=reviewPending(record,radar.today);
 const extraPeople=primaryPerson(task).others.length;

 function requestClose(){
  if((dirty||actionDraft)&&!window.confirm('Há alterações não salvas. Fechar mesmo assim?'))return;
  onClose();
 }
 async function save(){
  const invalid=draftError(draft);
  if(invalid){setProblem(invalid);setTab('theme');return;}
  setProblem('');
  setDraft(current=>({...current,title:current.title.trim(),description:current.description.trim(),link:current.link.trim()}));
  setStatus('saving');
  const taskChanged=(['title','description','link','area','personName'] as const).some(key=>draft[key]!==saved[key])||!sameLabels(draft.labelIds,saved.labelIds);
  const radarChanged=(['temperature','intervalDays','nextReview','notes'] as const).some(key=>draft[key]!==saved[key]);
  const taskOk=!taskChanged||await onSaveTask(task.id,{title:draft.title.trim(),description:draft.description.trim(),link:draft.link.trim(),area:draft.area,personName:draft.personName,labelIds:draft.labelIds});
  const radarOk=taskOk&&(!radarChanged||await radar.saveSettings(task.id,draft));
  setStatus(taskOk&&radarOk?'saved':'error');
 }
 async function confirmReview(){
  if(await radar.review(task.id,record.intervalDays))setDraft(current=>({...current,nextReview:nextReviewDate(new Date(),record.intervalDays)}));
 }
 async function endWaiting(){
  setBusy(true);
  try{await onEndWaiting(task.id);}finally{setBusy(false);}
 }
 async function end(){
  setBusy(true);
  try{await onEnd();}finally{setBusy(false);}
 }

 const saveText=problem||(status==='saving'?'Salvando…':status==='saved'&&!dirty?'Tema salvo.':status==='error'?'Não foi possível salvar. Tente novamente.':dirty?'● Alterações não salvas':'');
 const tabs:{value:Tab;label:string}[]=[{value:'theme',label:'Tema'},{value:'tasks',label:`Tarefas${actionCount?` ${actionCount}`:''}`}];
 function changeTab(e:React.KeyboardEvent){
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  e.preventDefault();
  const next=tab==='theme'?'tasks':'theme';
  setTab(next);
  document.getElementById(`radar-tab-${next}`)?.focus();
 }

 return <Sheet open onOpenChange={value=>{if(!value)requestClose();}}>
  <SheetContent showCloseButton={false} className={'tc tc-panel rd-detail'+(wide?' rd-wide':'')} onEscapeKeyDown={e=>{e.preventDefault();requestClose();}} onPointerDownOutside={e=>{e.preventDefault();requestClose();}}>
   <div className="tc-panel-head">
    <div className="f" style={{minWidth:0}}>
     <SheetTitle style={{margin:0,fontSize:16,fontWeight:600,lineHeight:1.3,color:'var(--foreground)'}}>Editar tema</SheetTitle>
     <SheetDescription className="desc" style={{overflowWrap:'anywhere'}}>{task.title}</SheetDescription>
    </div>
    <div style={{display:'flex',gap:4}}>
     <button type="button" className="btn btn-g btn-i rd-expand" aria-label={wide?'Voltar ao painel lateral':'Ampliar tema'} title={wide?'Voltar ao painel lateral':'Ampliar tema'} onClick={()=>setWide(!wide)}>{wide?<Minimize2 size={16} aria-hidden="true"/>:<Maximize2 size={16} aria-hidden="true"/>}</button>
     <button type="button" className="btn btn-g btn-i" aria-label="Fechar tema" onClick={requestClose}><X size={16} aria-hidden="true"/></button>
    </div>
   </div>
   <div className="tabs rd-tabs" role="tablist" aria-label="Partes do tema" onKeyDown={changeTab}>
    {tabs.map(item=><button key={item.value} id={`radar-tab-${item.value}`} type="button" role="tab" aria-selected={tab===item.value} aria-controls={`radar-pane-${item.value}`} tabIndex={tab===item.value?0:-1} onClick={()=>setTab(item.value)}>{item.label}</button>)}
   </div>
   <hr className="sep"/>
   <div className="rd-panes">
    {/* As duas partes ficam sempre montadas: trocar de aba ou ampliar não perde o que foi digitado. */}
    <div className="rd-pane" id="radar-pane-tasks" data-active={tab==='tasks'||undefined}>
     <ThemeSubtasks themeId={task.id} onConvert={items=>onConvertSubtasks(task,items)}/>
     <LinkedTasks themeId={task.id} tasks={tasks} radarId={radarId} today={radar.today} onOpen={onEditTask} onComplete={onCompleteTask} onReopen={onReopenTask} onLink={(taskId,themeId)=>radar.linkTask(taskId,themeId,onRefresh)} onCreate={action=>onCreateAction(task,action)} onDraft={setActionDraft}/>
    </div>
    <div className="rd-pane" id="radar-pane-theme" data-active={tab==='theme'||undefined}>
     <div className="f">
      <div style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:8}}>
       <span className="desc" style={{color:pending?'var(--tc-danger)':undefined}}>{pending?'Revisão pendente':`Próxima revisão em ${formatDue(record.nextReview)}`}</span>
       <button type="button" className="btn btn-sm" disabled={dirty} title={dirty?'Salve as alterações antes de marcar como revisado':undefined} onClick={()=>void confirmReview()}>Revisado</button>
      </div>
      {record.lastReviewedAt&&<span className="desc" style={{fontSize:13}}>Última revisão em {new Date(record.lastReviewedAt).toLocaleDateString('pt-BR')}</span>}
     </div>
     {task.situation==='waiting'&&<div className="tc-card-s rd-notice" role="group" aria-label="Espera do tema">
      <span>Aguardando retorno{task.waitingFor?` de ${task.waitingFor}`:''}{task.followUp?` · acompanhar em ${new Date(task.followUp+'T12:00:00').toLocaleDateString('pt-BR')}`:''}.</span>
      <button type="button" className="btn btn-sm" disabled={dirty||busy} title={dirty?'Salve as alterações antes':undefined} onClick={()=>void endWaiting()}>Encerrar espera</button>
     </div>}
     <ThemeForm showLink draft={draft} onChange={value=>{setDraft(value);setStatus('idle');setProblem('');}} people={people} labels={labels} radarId={radarId} extraPeople={extraPeople}/>
    </div>
   </div>
   <hr className="sep"/>
   <div className="tc-panel-foot">
    {confirmEnd
     ? <>
        <span className="desc" style={{flex:'1 1 200px'}}>Arquivar este tema? Notas e tarefas são preservadas.</span>
        <button type="button" className="btn btn-sm" onClick={()=>setConfirmEnd(false)}>Cancelar</button>
        <button type="button" className="btn btn-d btn-sm" disabled={busy} onClick={()=>void end()}>Encerrar</button>
       </>
     : <>
        <button type="button" className="btn btn-d btn-sm" onClick={()=>setConfirmEnd(true)}>Encerrar tema</button>
        <span className="desc rd-save-status" role="status" style={{color:problem||status==='error'?'var(--tc-danger)':undefined}}>{saveText}</span>
        <button type="button" className="btn btn-p btn-sm" disabled={!dirty||status==='saving'} onClick={()=>void save()}>Salvar</button>
       </>}
   </div>
  </SheetContent>
 </Sheet>;
}
