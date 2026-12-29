import {BayMap,createBaySession} from '@/BayMap';
import {Notification} from './components/Notification';
import {supabase} from './supabase';
import {SettingsPage} from './settings/SettingsPage';
import {normalizeSection} from './settings/sections';
import {AgendaRangeContext} from './AgendaRange';
import {FocusReview} from './FocusReview';
import {needsReservationChoice,chooseReservation} from './reservationChoices';
import {ReservationDecision} from './ReservationDecision';
import {hiddenReservationCount} from './reservationVisibility';
import {labelMatchesArea} from './labelArea';
import {Conversations} from './Conversations';
import {PriorityContext,InlinePriority} from './InlinePriority';
import {priorities,type Priority} from './priority';
import React, {useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import './ux.css';
import {HiddenReservations,PageHeading} from './components/Experience';
import {Button} from './components/ui/button';
import {ChevronLeft,ChevronRight,Sparkles,X} from 'lucide-react';
import {TaskList} from './TaskList';
import {TaskDetails} from './TaskDetails';
import {ActiveFilters} from './ui-kit/ActiveFilters';
import {AppShell} from './AppShell';
import {Cloud} from './Cloud';
import {WeekPlanner,type Placement} from './WeekPlanner';
import {slotAt,reservationError,reservationWarning,workHoursWarning} from './scheduling';
import {AllDayAgenda,TimedAgenda,eventsForDay,agendaColumns} from './AgendaEvents';
import {useCloudData} from './useCloudData';
import {useFeatures,invoke} from './features';
import {Inbox} from './Inbox';
import {QuickCapture} from './QuickCapture';
import {NewTaskDialog,ReserveDialog} from './TaskDialogs';
import Home from './Home';
import {DayHome} from './home/DayHome';
import {shortcutFor} from './shell/shortcuts';
import {WeekGrid} from './week/WeekGrid';
import {WeekUnscheduled} from './week/WeekUnscheduled';
import {weekRangeLabel,hoursSummary} from './dayLoad';
import {AgentChat} from './AgentChat';
import {Painel} from './painel/Painel';
import {Radar} from './radar/Radar';
import {executableTasks,isActiveTheme,isRadarTheme,leavePlanning,listedTasks,radarLabelId} from './radar/radarModel';
import {toggleLabel} from './radar/themeGroups';
import {usePreference} from './uiState';
import {SubtasksContext,useSubtasks} from '@/subtasks/useSubtasks';
import type {Subtask} from '@/subtasks/subtaskModel';
import {composePeople,endWaiting,primaryPerson,type Task} from './task';
import {defaultMinutes,durationValue,isEstimated,readDuration} from './duration';
import type {BatchChange} from './BulkActions';
import {writeTaskDrag} from './taskDrag';
import {matchesTask,dayGroups} from './taskView';
import './design-system.css';
import './ui-kit.css';

type Area='Pessoal'|'Profissional';
type Hours={enabled:boolean;start:number;end:number};
const days=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const dateKey=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const monday=(d:Date)=>{const r=new Date(d);r.setHours(0,0,0,0);r.setDate(r.getDate()-(r.getDay()+6)%7);return r;};
const plus=(d:Date,n:number)=>{const r=new Date(d);r.setDate(r.getDate()+n);return r;};
const today=dateKey(new Date());
const searchPages=['Home','Painel','Tarefas','Planejamento'];
const defaultHours=Array.from({length:7},(_,i)=>({enabled:i>0&&i<6,start:9,end:i===5?17:18}));
function App({userId,email,account}:{userId:string;email:string;account:React.ReactNode}){
 const {agendaRange,setAgendaRange,tasks,setTasks:writeTasks,saveBayChange,theme,setTheme,hours,setHours,setLunch,ready,pending:syncing,error:cloudError,needsRefresh,retry}=useCloudData(userId,defaultHours);
 const baySession=useMemo(()=>createBaySession(),[userId]);
 const [bayOpen,setBayOpen]=useState(false);
 const [bayPerson,setBayPerson]=useState('');
 const [homeDate,setHomeDate]=useState(new Date());
 const [week,setWeek]=useState(monday(new Date()));const [focus,setFocus]=useState(()=>window.matchMedia('(max-width:767px)').matches?today:'');
 useEffect(()=>{if(window.matchMedia('(max-width:767px)').matches)setFocus(dateKey(week)<=today&&dateKey(plus(week,6))>=today?today:dateKey(week));},[week]);
 const features=useFeatures(userId,week,retry);
 const radarId=radarLabelId(features.labels);
 const subtasks=useSubtasks(userId);
 const [agentProposal,setAgentProposal]=useState('');const [agentDraft,setAgentDraft]=useState<{key:number;text:string}|undefined>();
 const [preview,setPreview]=useState<Placement[]>([]),[drag,setDrag]=useState<{id:string;day:string;minute:number}|null>(null),[detailId,setDetailId]=useState('');const dragId=useRef('');
 const [captureOpen,setCaptureOpen]=useState(false),[labelFilter,setLabelFilter]=useState<string[]>([]);
 useEffect(()=>{const listener=(e:KeyboardEvent)=>{if(e.key==='Escape'){dragId.current='';setDrag(null);}const shortcut=shortcutFor(e);if(shortcut==='search'){e.preventDefault();document.querySelector<HTMLInputElement>('[data-global-search]')?.focus();}if(shortcut==='capture'){e.preventDefault();setCaptureOpen(true);}};window.addEventListener('keydown',listener);return()=>window.removeEventListener('keydown',listener);},[]);
 const filteredTasks=tasks.filter(t=>!labelFilter.length||labelFilter.includes('none')&&!t.labelIds?.length||labelFilter.some(id=>t.labelIds?.includes(id)));
 const [radarFocus,setRadarFocus]=useState<{key:number;id:string}>(),[personFocus,setPersonFocus]=useState<{key:number;id:string;fresh?:boolean}>();const [query,setQuery]=useState(''); const [area,setArea]=useState('Tudo');const [limit,setLimit]=useState(0);const [sideOpen,setSideOpen]=useState(false);const [phone,setPhone]=useState(()=>window.matchMedia('(max-width: 767px)').matches);useEffect(()=>{const media=window.matchMedia('(max-width: 767px)');const update=()=>setPhone(media.matches);media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);const [page,setStoredPage]=usePreference(userId,'page','Tarefas');
 useEffect(()=>{if(!features.labels.length)return;setLabelFilter(ids=>{const visible=ids.filter(id=>id==='none'||features.labels.some(label=>label.id===id&&labelMatchesArea(label,area)));return visible.length===ids.length?ids:visible;});},[features.labels,area]);
 useEffect(()=>{
  if(page!=='Conversas'&&personFocus?.fresh)setPersonFocus(undefined);
 },[page,personFocus]);
 const [homeVersion,setHomeVersion]=usePreference<'new'|'classic'>(userId,'home-version','new');
 const [density,setDensity]=usePreference(userId,'density','comfortable');const [storedSection,setSettingsSection]=usePreference(userId,'settings-section','Google');const settingsSection=normalizeSection(storedSection);const [plannerKey,setPlannerKey]=useState(0),[newIds,setNewIds]=useState<string[]>([]),[recentKey,setRecentKey]=useState(0),[newNotice,setNewNotice]=useState<string[]>([]);const known=useRef<Set<string>|null>(null);const scrolls=useRef<Record<string,number>>({});const previousPage=useRef(page);const setPage=(next:string)=>{scrolls.current[page]=window.scrollY;setStoredPage(next);};
 useEffect(()=>{document.documentElement.dataset.density=density;},[density]);
 useEffect(()=>{if(phone&&page==='Painel')setStoredPage('Home');},[phone,page]);
 useEffect(()=>{if(!ready)return;const ids=new Set(tasks.map(t=>t.id));if(known.current){const added=tasks.filter(t=>!known.current!.has(t.id)&&!isRadarTheme(t,radarId));if(added.length){setNewIds(added.map(t=>t.id));setNewNotice(added.map(t=>t.id));}}known.current=ids;},[tasks,ready]);
 useEffect(()=>{if(!newNotice.length)return;const timer=setTimeout(()=>setNewNotice([]),12000);return()=>clearTimeout(timer);},[newNotice]);
 useEffect(()=>{if(!newIds.length)return;const timer=setTimeout(()=>setNewIds([]),8000);return()=>clearTimeout(timer);},[newIds]);
 useEffect(()=>{if(previousPage.current!==page){previousPage.current=page;requestAnimationFrame(()=>window.scrollTo(0,scrolls.current[page]??0));}},[page]);
 const clearFilters=()=>{setQuery('');setArea('Tudo');setLabelFilter([]);};const matchingTasks=filteredTasks.filter(t=>matchesTask(t,area,query));const detailTask=tasks.find(t=>t.id===detailId);
 const detailTheme=!!detailTask&&isActiveTheme(detailTask,radarId);
 function openTheme(id:string){
  setDetailId('');
  setRadarFocus({key:Date.now(),id});
  setPage('Radar');
 }
 // Tema abre sempre no Radar, venha o clique da agenda, das conversas, do Modo IA ou de uma tarefa que acabou de virar tema.
 useEffect(()=>{if(detailTheme)openTheme(detailId);},[detailTheme,detailId]);
 // Sem isso, voltar ao Radar pelo menu reabriria o último tema aberto por um link.
 useEffect(()=>{if(page!=='Radar'&&radarFocus)setRadarFocus(undefined);},[page,radarFocus]);
 const [showDeclined,setShowDeclined]=useState(false),[planDay,setPlanDay]=useState(today),[planTime,setPlanTime]=useState('19:00'),[planDuration,setPlanDuration]=useState('');
 const [modal,setModal]=useState<'new'|'plan'|null>(null);const [selected,setSelected]=useState('');const [message,setMessage]=useState('');
 useEffect(()=>{void features.load().catch(()=>{});},[page,detailId,modal]);
 const [newTaskArea,setNewTaskArea]=useState<Area>('Pessoal'),[newTaskLabelIds,setNewTaskLabelIds]=useState<string[]>([]);
 async function saveTheme(id:string,fields:{title:string;description:string;link:string;area:Task['area'];personName:string;labelIds:string[]}){const old=tasks.find(t=>t.id===id);if(!old)return false;const name=fields.personName.trim();const before=primaryPerson(old).primary?.name??'';const person=name&&name!==before?await features.ensurePerson(name):null;const people=name===before?old.people:composePeople(person&&{name:person.name,personId:person.id},old.situation==='waiting',primaryPerson(old).others);const saved=await setTasks(ts=>ts.map(t=>t.id===id?{...t,title:fields.title,description:fields.description,link:fields.link,area:fields.area,people,labelIds:[...(radarId?[radarId]:[]),...fields.labelIds]}:t));if(!saved)setMessage('Não foi possível salvar o tema.');return saved;}
 async function endThemeWaiting(id:string){
  const saved=await setTasks(ts=>ts.map(t=>t.id===id?endWaiting(t):t));
  setMessage(saved?'Espera encerrada.':'Não foi possível encerrar a espera.');
  return saved;
 }
 /** As tarefas reaproveitam o id das subtarefas: repetir após uma falha não duplica. */
 function convertSubtasks(theme:Task,items:Subtask[]){
  return setTasks(ts=>[...ts,...items.filter(item=>!ts.some(t=>t.id===item.id)).map((item):Task=>({id:item.id,title:item.title,area:theme.area,minutes:defaultMinutes,estimated:false,due:'',priority:'none',source:'Torre',done:item.done,situation:'todo',description:'',radarTaskId:theme.id,labelIds:[]}))]);
 }
 async function toggleThemeLabel(id:string,labelId:string){
  const saved=await setTasks(ts=>ts.map(t=>t.id===id?{...t,labelIds:toggleLabel(t.labelIds??[],labelId)}:t));
  if(!saved)setMessage('Não foi possível salvar as labels do tema.');
  return saved;
 }
 function openNewTask(){setBayPerson('');const filtered=page==='Tarefas'||page==='Home';setNewTaskArea(filtered&&area==='Profissional'?'Profissional':'Pessoal');setNewTaskLabelIds(filtered?labelFilter.filter(id=>id!=='none'&&features.labels.some(label=>label.id===id&&!label.archived)):[]);setMessage('');setModal('new');}
 const [undoEntries,setUndoEntries]=useState<{before?:Task;after:Task;keys:(keyof Task)[]}[]|null>(null),[undoBusy,setUndoBusy]=useState(false);const latestTasks=useRef(tasks);latestTasks.current=tasks;
 const editable:(keyof Task)[]=['priority','title','description','link','area','minutes','estimated','due','done','situation','waitingFor','followUp','labelIds','at','focusDate','reservationKind'];
 useEffect(()=>{if(!message||undoBusy)return;const timer=setTimeout(()=>{setMessage('');setUndoEntries(null);},12000);return()=>clearTimeout(timer);},[message,undoEntries,undoBusy]);
 const [reservationChoice,setReservationChoice]=useState<{tasks:Task[];resolve:(keep:boolean|null)=>void}|null>(null);
 async function setTasks(action:React.SetStateAction<Task[]>){setUndoEntries(null);const current=latestTasks.current;let next=(typeof action==='function'?action(current):action).map(after=>leavePlanning(current.find(t=>t.id===after.id),after,radarId));const affected=next.filter(after=>{const before=current.find(t=>t.id===after.id);return before&&needsReservationChoice(before,after);});if(affected.length){const keep=await new Promise<boolean|null>(resolve=>setReservationChoice({tasks:affected,resolve}));if(keep===null)return false;next=next.map(t=>affected.some(a=>a.id===t.id)?chooseReservation(t,keep):t);}const entries=next.flatMap(after=>{const before=current.find(t=>t.id===after.id);const keys=editable.filter(key=>JSON.stringify(before?.[key])!==JSON.stringify(after[key]));return keys.length||!before?[{before,after,keys}]:[];});const saved=await writeTasks(next);if(saved&&entries.length){setUndoEntries(entries);setMessage('Alterações salvas.');}return saved;}
 async function undo(){if(!undoEntries||undoBusy)return;setUndoBusy(true);try{const current=latestTasks.current;for(const entry of undoEntries){const task=current.find(t=>t.id===entry.after.id);if(!task||entry.keys.some(key=>key!=='estimated'&&JSON.stringify(task[key])!==JSON.stringify(entry.after[key])&&!(key==='situation'&&!entry.after.situation&&task.situation==='todo')))throw new Error('A tarefa mudou depois desta ação. Abra o editor para revisar.');}const restored=current.flatMap(task=>{const entry=undoEntries.find(e=>e.after.id===task.id);if(!entry)return [task];if(!entry.before)return [];const result={...task};for(const key of entry.keys)(result as any)[key]=entry.before[key];return [result];});if(await writeTasks(restored)){setUndoEntries(null);setMessage('Alteração desfeita.');}else{setUndoEntries(null);setMessage('Não foi possível desfazer. Verifique o aviso de salvamento.');}}catch(e){setUndoEntries(null);setMessage((e as Error).message);}finally{setUndoBusy(false);}}
 async function applyBatch(ids:string[],change:BatchChange){const chosen=tasks.filter(t=>ids.includes(t.id));if(!chosen.length)return false;const person=change.kind==='situation'&&change.value==='waiting'&&change.waitingFor?.trim()?await features.ensurePerson(change.waitingFor):null;if(change.kind==='label'&&!features.labels.some(l=>l.id===change.id&&!l.archived)){setMessage('Selecione uma label ativa.');return false;}const saved=await setTasks(ts=>ts.map(t=>{if(!ids.includes(t.id))return t;switch(change.kind){case 'area':return t.area===change.value?t:{...t,area:change.value};case 'priority':return {...t,priority:change.value};case 'label':return {...t,labelIds:change.remove?(t.labelIds??[]).filter(id=>id!==change.id):Array.from(new Set([...(t.labelIds??[]),change.id]))};case 'complete':return t.done?t:{...t,done:true,at:undefined};case 'due':return {...t,due:change.value};case 'minutes':return {...t,minutes:change.value,estimated:true};case 'situation':return {...t,situation:change.value,people:person?composePeople({name:person.name,personId:person.id},true,primaryPerson(t).others):t.people,waitingFor:change.value==='waiting'?person?.name??change.waitingFor:'',followUp:change.value==='waiting'?change.followUp:'',at:t.at};}}));if(saved)setMessage(change.kind==='label'&&change.id===radarId&&!change.remove?`${chosen.length} tarefa(s) agora no Radar, como tema.`:`${chosen.length} tarefa(s) atualizada(s).`);return saved;}
 async function classifyBatch(ids:string[]){try{const data=await invoke('classify-tasks',{taskIds:ids});const saved=await setTasks(ts=>ts.map(t=>{const row=data.results.find((r:{taskId:string})=>r.taskId===t.id);return row?{...t,labelIds:Array.from(new Set([...(t.labelIds??[]),...row.labelIds])) as string[]}:t;}));if(saved)setMessage(`${ids.length} tarefa(s) classificada(s).`);return saved;}catch(e){setMessage((e as Error).message);return false;}}
 useEffect(()=>{document.documentElement.dataset.theme=theme;},[theme]);
 const dates=Array.from({length:7},(_,i)=>plus(week,i));const visibleDates=focus?dates.filter(d=>dateKey(d)===focus):dates; useEffect(()=>{if(page!=='Planejamento'||focus||!window.matchMedia('(max-width: 767px)').matches)return;setFocus(dates.some(d=>dateKey(d)===today)?today:dateKey(week));},[page,focus,week]);
 const active=executableTasks(matchingTasks,radarId).filter(t=>!t.done);
 const pending=active.filter(t=>(!labelFilter.length||filteredTasks.some(x=>x.id===t.id))&&[t.title,t.description].join(' ').toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR'))&&t.situation!=='waiting'&&!t.at&&(!limit||t.minutes<=limit)).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
 function busy(d:Date){const beginning=new Date(d);beginning.setHours(0,0,0,0);const ending=new Date(beginning);ending.setDate(ending.getDate()+1);return eventsForDay(d,features.events,features.calendars).map(e=>{const start=Math.max(beginning.getTime(),Date.parse(e.start_at)),end=Math.min(ending.getTime(),Date.parse(e.end_at));const a=new Date(start),b=new Date(end);return {start:a.getHours()+a.getMinutes()/60,end:end===ending.getTime()?24:b.getHours()+b.getMinutes()/60,title:e.title,blocks:e.blocks_time};});}
 async function plan(id:string,day:string,time:string,duration?:string){const found=tasks.find(x=>x.id===id);if(!found)return;const taskTime=duration===undefined?{minutes:found.minutes,estimated:isEstimated(found)}:readDuration(duration);const t={...found,...taskTime};if(t.done||t.situation==='waiting'){setMessage('Coloque a tarefa em A fazer antes de reservar um horário.');return;}const at=new Date(`${day}T${time}`);const error=reservationError(t,at,hours,tasks,busy(at),Date.now(),agendaRange);if(error){setMessage(error);return;}
 const saved=await setTasks(ts=>ts.map(x=>x.id===id?{...x,...taskTime,at:at.toISOString(),reservationKind:'execution'}:x));if(saved){setSelected('');setModal(null);setMessage(['Tarefa reservada na agenda.',[reservationWarning(t,at,tasks,busy(at)),workHoursWarning(t,at,hours)].filter(Boolean).join(' ')].filter(Boolean).join(' '));}else setMessage('Não foi possível salvar a reserva. Tente novamente.');return saved;}
 async function complete(id:string){const saved=await setTasks(ts=>ts.map(t=>t.id===id?{...t,done:true,at:undefined}:t));if(saved)setMessage(tasks.find(t=>t.id===id)?.googleTaskId?'Conclusão pendente de confirmação no Google.':'Tarefa concluída.');}
 function openPlan(id:string){setSelected(id);setPlanDay(page==='Home'?dateKey(homeDate):focus||today);setPlanTime('19:00');setPlanDuration(durationValue(tasks.find(t=>t.id===id)??{minutes:defaultMinutes,estimated:false}));setMessage('');setModal('plan');}
 const planFound=tasks.find(t=>t.id===selected);const planTask=planFound&&{...planFound,...readDuration(planDuration)};const planAt=new Date(`${planDay}T${planTime}`);const planWarning=planTask&&Number.isFinite(planAt.getTime())?[reservationWarning(planTask,planAt,tasks,busy(planAt)),workHoursWarning(planTask,planAt,hours)].filter(Boolean).join(' '):'';
 if(!ready)return <main><p>{cloudError||'Carregando suas tarefas…'}</p>{cloudError&&<button onClick={retry}>Tentar novamente</button>}</main>;
 const todayGroups=dayGroups(executableTasks(tasks,radarId),new Date());
 const shellCounts={home:new Set([...todayGroups.today,...todayGroups.late,...todayGroups.follow].map(t=>t.id)).size,inbox:features.captures.filter(c=>c.state!=='processed').length,tasks:executableTasks(tasks,radarId).filter(t=>!t.done).length,labels:Object.fromEntries(features.labels.map(l=>[l.id,(l.id===radarId?tasks:executableTasks(tasks,radarId)).filter(t=>!t.done&&t.labelIds?.includes(l.id)).length]))};
 return <SubtasksContext.Provider value={subtasks}><AgendaRangeContext.Provider value={agendaRange}><PriorityContext.Provider value={(id,priority)=>setTasks(ts=>ts.map(t=>t.id===id?{...t,priority}:t))}><ReservationDecision tasks={reservationChoice?.tasks??[]} onDecision={keep=>{reservationChoice?.resolve(keep);setReservationChoice(null);}}/><QuickCapture open={captureOpen} onSaved={()=>setMessage('Captura salva. Acompanhe o processamento na caixa de entrada.')} onClose={()=>setCaptureOpen(false)} features={features}/>{(cloudError||syncing||needsRefresh)&&<Notification placement="top" message={needsRefresh?'Não foi possível atualizar. Suas tarefas continuam visíveis. Atualize antes de continuar.':cloudError?`Falha ao salvar: ${cloudError}`:'Salvando…'} actions={(cloudError||needsRefresh)&&<button disabled={syncing} onClick={()=>void retry()}>Atualizar tarefas</button>}/>}<fieldset className="cloud-workspace [&_.task-title:disabled]:opacity-100!" disabled={syncing||needsRefresh}><AppShell userId={userId} email={email} counts={shellCounts} onArchiveLabel={async id=>{const ok=await features.archiveLabel(id);if(ok){setLabelFilter(current=>current.filter(value=>value!==id));setMessage('Label arquivada. Você pode restaurá-la em Configurações → Labels.');}return ok;}} onSaveLabel={features.saveLabel} labelsBusy={features.working} labelError={features.error} onDropLabel={(ids,label)=>void applyBatch(ids,{kind:'label',id:label})} account={account} labels={features.labels} labelFilter={labelFilter} onLabel={id=>{if(id===radarId){setPage('Radar');return;}setLabelFilter(current=>current.includes(id)?current.filter(x=>x!==id):[...current,id]);}} page={page} area={area} query={query} onPage={next=>{if(next==='Baía'){setBayOpen(true);return;}setPage(next);if(next==='Home')setWeek(current=>dateKey(current)===dateKey(monday(homeDate))?current:monday(homeDate));}} onArea={next=>{setArea(next);setLabelFilter(ids=>ids.filter(id=>id==='none'||features.labels.some(label=>label.id===id&&labelMatchesArea(label,next))));}} onQuery={setQuery} onNew={()=>setCaptureOpen(true)} theme={theme} onTheme={setTheme} onSearch={()=>{if(query.trim()&&!searchPages.includes(page))setPage('Tarefas');}}><main className={page==='Configurações'?'settings-page':page==='Caixa de entrada'?'inbox-page':page==='Tarefas'?'tasks-page':page==='Conversas'?'conversations-page':page==='Home'?'home-page':page==='Painel'?'painel-page':page==='Modo IA'?'agent-page':page==='Planejamento'?'week-page':undefined}>{page!=='Configurações'&&page!=='Caixa de entrada'&&page!=='Tarefas'&&page!=='Home'&&page!=='Painel'&&page!=='Radar'&&page!=='Conversas'&&page!=='Planejamento'&&<PageHeading title={page==='Home'?'Meu dia':page==='Caixa de entrada'?'Caixa de entrada':page==='Tarefas'?'Tarefas':page==='Planejamento'?'Agenda semanal':page==='Modo IA'?'Modo IA':page==='Conversas'?'Pessoas e conversas':'Configurações'} actions={page!=='Conversas'&&<button className="primary" onClick={openNewTask}>＋ Adicionar tarefa</button>}/>}
 {page!=='Configurações'&&page!=='Caixa de entrada'&&page!=='Tarefas'&&page!=='Home'&&page!=='Painel'&&page!=='Radar'&&page!=='Conversas'&&(area!=='Tudo'||query||labelFilter.length>0)&&<div className="active-filters" aria-label="Filtros ativos">{area!=='Tudo'&&<button onClick={()=>setArea('Tudo')}>{area} ×</button>}{query&&<button onClick={()=>setQuery('')}>Busca: {query} ×</button>}{labelFilter.map(id=><button key={id} onClick={()=>setLabelFilter(ids=>ids.filter(x=>x!==id))}>{id==='none'?'Sem label':features.labels.find(l=>l.id===id)?.name} ×</button>)}<button onClick={clearFilters}>Limpar filtros</button><small>{matchingTasks.length} de {tasks.length} tarefas</small></div>}{newNotice.length>0&&<div className="new-task-notice" role="status"><strong>{newNotice.length} tarefa(s) incluída(s)</strong><span>{tasks.filter(t=>newNotice.includes(t.id)).map(t=>t.title).join(' · ')}</span>{newNotice.some(id=>!matchingTasks.some(t=>t.id===id))&&<small>Algumas estão ocultas pelos filtros atuais. <button onClick={clearFilters}>Revelar tarefas</button></small>}<button onClick={()=>{setPage('Tarefas');setRecentKey(k=>k+1);}}>Ver novas tarefas</button>{Array.from(new Set(tasks.filter(t=>newNotice.includes(t.id)).map(t=>t.captureId).filter(Boolean))).map(id=><button key={id} disabled={features.working} onClick={()=>void features.undo(id!)}>Desfazer triagem</button>)}<button aria-label="Fechar confirmação" onClick={()=>setNewNotice([])}><X size={18} aria-hidden="true"/></button></div>}
 <FocusReview tasks={executableTasks(tasks,radarId)} onChange={(id,focusDate)=>setTasks(ts=>ts.map(t=>t.id===id?{...t,focusDate}:t))}/>{features.error&&<div role="alert" className="notice">{features.error}</div>}{features.google?.notice&&<div className="notice">{features.google.notice}</div>}{page==='Painel'?<Painel userId={userId} tasks={executableTasks(matchingTasks,radarId)} labels={features.labels.filter(l=>l.id!==radarId)} labelFilter={labelFilter} theme={theme} syncing={syncing} onTheme={setTheme} onLabel={id=>setLabelFilter(current=>current.includes(id)?current.filter(x=>x!==id):[...current,id])} onOpen={setDetailId} onComplete={complete} onPlan={openPlan} onCharge={text=>{setAgentDraft({key:Date.now(),text});setPage('Modo IA');}}/>:page==='Radar'?<Radar area={area} onConvertSubtasks={convertSubtasks} onEndWaiting={endThemeWaiting} focus={radarFocus} userId={userId} tasks={tasks} labels={features.labels} people={features.people} ensurePerson={features.ensurePerson} defaultArea={area==='Pessoal'?'Pessoal':'Profissional'} onRefresh={async()=>{await Promise.all([retry(),features.load()]);}} onCreated={()=>setMessage('Tema criado no Radar.')} onSaveTask={saveTheme} onToggleLabel={toggleThemeLabel} onOpenTask={setDetailId} onCompleteTask={complete} onReopenTask={id=>setTasks(ts=>ts.map(t=>t.id===id?{...t,done:false,at:undefined}:t))} onCreateAction={async(theme,action)=>{const saved=await setTasks(ts=>[...ts,{id:crypto.randomUUID(),title:action.title,area:theme.area,minutes:defaultMinutes,estimated:false,due:action.due,priority:action.priority,source:'Torre',done:false,situation:'todo',description:'',radarTaskId:theme.id,labelIds:[]}]);setMessage(saved?'Tarefa criada e vinculada ao tema.':'Não foi possível criar a tarefa.');return saved;}} onClose={async id=>{const saved=await setTasks(ts=>ts.filter(t=>t.id!==id));setMessage(saved?'Tema encerrado e arquivado.':'Não foi possível encerrar o tema.');return saved;}}/>:page==='Conversas'?<Conversations focus={personFocus} userId={userId} tasks={tasks} aiEnabled={!!features.ai?.enabled} onOpenTask={setDetailId} onRefresh={retry}/>:page==='Modo IA'?<AgentChat draft={agentDraft} onDraftUsed={()=>setAgentDraft(undefined)} onSchedule={async id=>{const {data,error}=await supabase.from('torre_week_proposals').select('range_start').eq('id',id).single();if(error||!data){setMessage('Não foi possível abrir a proposta. Tente novamente.');return;}setWeek(monday(new Date(data.range_start)));setAgentProposal(id);setPage('Planejamento');}} key={userId} userId={userId} features={features} onRefresh={retry} onTask={setDetailId} onLabel={id=>{if(id===radarId){setPage('Radar');return;}setLabelFilter([id]);setPage('Tarefas');}} onRadar={openTheme} onPerson={id=>{setPersonFocus({key:Date.now(),id});setPage('Conversas');}} onSettings={()=>{setSettingsSection('IA');setPage('Configurações');}}/>:page==='Caixa de entrada'?<Inbox features={features} tasks={tasks} onOpen={setDetailId}/>:(page==='Tarefas'||page==='Home')?(page==='Home'?homeVersion==='new'?<DayHome filters={<ActiveFilters area={area} query={query} labelFilter={labelFilter} labels={features.labels} onRemoveArea={()=>setArea('Tudo')} onRemoveQuery={()=>setQuery('')} onRemoveLabel={id=>setLabelFilter(ids=>ids.filter(x=>x!==id))} onClear={clearFilters}/>}
  filtered={area!=='Tudo'||!!query||labelFilter.length>0}
  showArea={area==='Tudo'}
  date={homeDate}
  tasks={executableTasks(matchingTasks,radarId)}
  labels={features.labels}
  newIds={newIds}
  inboxCount={shellCounts.inbox}
  onDate={d=>{setHomeDate(d);setWeek(monday(d));}}
  onOpen={setDetailId}
  onComplete={id=>void complete(id)}
  onReopen={id=>void setTasks(ts=>ts.map(t=>t.id===id?{...t,done:false,at:undefined}:t))}
  onPlan={openPlan}
  onFocus={(id,focusDate)=>void setTasks(ts=>ts.map(t=>t.id===id?{...t,focusDate}:t))}
  onNew={openNewTask}
  onClearFilters={clearFilters}
  onInbox={()=>setPage('Caixa de entrada')}
  onWeek={()=>{setWeek(monday(homeDate));setPage('Planejamento');}}
  onClassic={()=>setHomeVersion('classic')}/>:<Home onNewHome={()=>setHomeVersion('new')} filters={<ActiveFilters area={area} query={query} labelFilter={labelFilter} labels={features.labels} onRemoveArea={()=>setArea('Tudo')} onRemoveQuery={()=>setQuery('')} onRemoveLabel={id=>setLabelFilter(ids=>ids.filter(x=>x!==id))} onClear={clearFilters}/>} hours={hours} onFocus={(id,focusDate)=>setTasks(ts=>ts.map(t=>t.id===id?{...t,focusDate}:t))} showDeclined={showDeclined} onShowDeclined={setShowDeclined} date={homeDate} onDate={d=>{setHomeDate(d);setWeek(monday(d));}} tasks={executableTasks(matchingTasks,radarId)} allTasks={tasks} onClearFilters={clearFilters} features={features} newIds={newIds} onOpen={setDetailId} onComplete={complete} onPlan={openPlan} onPlace={plan} onCapture={()=>setCaptureOpen(true)} onWeek={suggest=>{setWeek(monday(homeDate));setPage('Planejamento');if(suggest)setPlannerKey(k=>k+1);}}/>:<TaskList onBatch={applyBatch} onClassify={classifyBatch} userId={userId} features={features} tasks={listedTasks(filteredTasks,radarId)} area={area} query={query} labelFilter={labelFilter} onRemoveArea={()=>setArea('Tudo')} onRemoveQuery={()=>setQuery('')} onRemoveLabel={id=>setLabelFilter(ids=>ids.filter(x=>x!==id))} newIds={newIds} recentKey={recentKey} onOpen={setDetailId} onClearFilters={clearFilters} onComplete={complete} onReopen={id=>void setTasks(ts=>ts.map(t=>t.id===id?{...t,done:false,at:undefined}:t))} onPlan={openPlan} onNew={openNewTask}/>):page==='Planejamento'?<>
 <div className="wk-head"><div><h1>Agenda semanal</h1><p className="desc">{weekRangeLabel(week)} · {hoursSummary(hours)}</p></div>
 <div className="wk-nav"><button type="button" className="btn btn-i" aria-label="Semana anterior" style={{width:36}} onClick={()=>{setWeek(plus(week,-7));setFocus('');}}><ChevronLeft size={16} aria-hidden="true"/></button><button type="button" className="btn" onClick={()=>{setWeek(monday(new Date()));setFocus(window.matchMedia('(max-width: 767px)').matches?today:'');}}>Esta semana</button><button type="button" className="btn btn-i" aria-label="Próxima semana" style={{width:36}} onClick={()=>{setWeek(plus(week,7));setFocus('');}}><ChevronRight size={16} aria-hidden="true"/></button><button type="button" className="btn btn-p wk-suggest" onClick={()=>{setPlannerKey(k=>k+1);setSideOpen(true);}}><Sparkles size={16} aria-hidden="true"/>Sugerir minha semana</button>{phone&&<button type="button" className="btn wk-pending-btn" aria-haspopup="dialog" onClick={()=>setSideOpen(true)}>Sem horário · {pending.length}</button>}</div></div>
 <HiddenReservations count={hiddenReservationCount(executableTasks(tasks,radarId),active,visibleDates)} onClear={clearFilters}/>
 <div className="wk-days" role="group" aria-label="Dia da semana">{dates.map(d=><button type="button" key={dateKey(d)} className={'wk-day-pick '+(dateKey(d)===today?'today':'')} aria-pressed={focus===dateKey(d)} aria-label={`${days[d.getDay()]} ${d.getDate()}`} onClick={()=>setFocus(dateKey(d))}><span>{days[d.getDay()]}</span><b>{d.getDate()}</b><i className={active.some(t=>t.at&&dateKey(new Date(t.at))===dateKey(d))?'has':''}/></button>)}</div>
 <div className="wk-layout">
  <WeekGrid dates={visibleDates} focus={focus} onFocus={setFocus} today={today} features={features} tasks={tasks} active={active} preview={preview} showDeclined={showDeclined} onShowDeclined={setShowDeclined} agendaRange={agendaRange} hours={hours} drag={drag} onDrag={setDrag} dragId={dragId} busyBlocks={busy} onPlan={plan} selected={selected} onMessage={setMessage} onOpen={setDetailId}/>
  <WeekPlanner sheet={{phone,open:sideOpen,onOpen:()=>setSideOpen(true),onClose:()=>setSideOpen(false)}} proposalId={agentProposal} autoOpenKey={plannerKey} tasks={pending} week={week} features={features} onPreview={setPreview} onApplied={()=>{setAgentProposal('');retry();}}>{selection=><WeekUnscheduled tasks={pending} today={today} selection={selection} limit={limit} onLimit={setLimit} dragId={dragId} onDragEnd={()=>{dragId.current='';setDrag(null);}} onOpen={setDetailId} onPlan={openPlan} onComplete={complete} onClearFilters={()=>{clearFilters();setLimit(0);}}/>}</WeekPlanner>
 </div>
</>:<SettingsPage features={features} userId={userId} section={settingsSection} onSection={setSettingsSection} theme={theme} onTheme={setTheme} density={density} onDensity={setDensity} agendaRange={agendaRange} onAgendaRange={setAgendaRange} hours={hours} onHours={setHours} onLunch={setLunch} syncing={syncing} labelCounts={Object.fromEntries(features.labels.map(l=>[l.id,tasks.filter(t=>!t.done&&t.labelIds?.includes(l.id)).length]))}/>} </main></AppShell>
 {bayOpen&&<BayMap session={baySession} userId={userId} tasks={tasks} labels={features.labels}
  context={{people:features.people}}
  onNavigate={link=>{
   setBayOpen(false);
   if(link.action==='week'){
    setWeek(monday(new Date()));
    setFocus(dateKey(new Date()));
    setPage('Planejamento');
   }else if(link.action==='reserve'&&link.id){
    openPlan(link.id);
    setPlanDay(dateKey(new Date()));
   }else if(link.action==='new'&&link.name){
    setBayPerson(link.name);
    setNewTaskArea(link.area??'Pessoal');
    setNewTaskLabelIds([]);
    setMessage('');
    setModal('new');
   }else if(link.id){
    setPersonFocus({id:link.id,key:Date.now(),fresh:link.action==='conversation'});
    setPage('Conversas');
   }
  }}
  onSave={change=>{
   setUndoEntries(null);
   return saveBayChange(change);
  }}
  onClose={()=>setBayOpen(false)}
  onOpen={id=>{
   const task=tasks.find(item=>item.id===id&&!item.done);
   setBayOpen(false);
   if(!task)return;
   if(isRadarTheme(task,radarId)){
    openTheme(id);
   }else setDetailId(id);
  }}/>}
 {detailTask&&!detailTheme&&<TaskDetails theme={tasks.find(t=>t.id===detailTask.radarTaskId&&isActiveTheme(t,radarId))} onOpenTheme={openTheme} key={detailTask.id} features={features} task={detailTask} onClose={()=>setDetailId('')} onSave={updated=>setTasks(ts=>ts.map(t=>t.id===updated.id?updated:t))} onComplete={complete} onReopen={id=>void setTasks(ts=>ts.map(t=>t.id===id?{...t,done:false,at:undefined}:t))} onPlan={openPlan} onUnplan={id=>void setTasks(ts=>ts.map(t=>t.id===id?{...t,at:undefined}:t))}/>}<Notification message={message} actions={<>{undoEntries&&<button disabled={undoBusy} onClick={()=>void undo()}>{undoBusy?'Desfazendo…':'Desfazer'}</button>}<button aria-label="Fechar mensagem" onClick={()=>{setMessage('');setUndoEntries(null);}}><X size={18} aria-hidden="true"/></button></>}/>
 {modal==='new'&&<NewTaskDialog defaultDue={page==='Home'&&homeVersion==='new'&&!bayPerson?dateKey(homeDate):''} defaultPerson={bayPerson} labels={features.labels.filter(l=>l.id!==radarId)} people={features.people} ensurePerson={features.ensurePerson}defaultArea={newTaskArea} defaultLabelIds={newTaskLabelIds} message={message} onClose={()=>{setBayPerson('');setModal(null);}} onCreate={async task=>{const saved=await setTasks(ts=>[...ts,task]);if(saved){setBayPerson('');setModal(null);setMessage('Tarefa adicionada às pendências.');}return saved;}}/>}{modal==='plan'&&<ReserveDialog taskTitle={tasks.find(t=>t.id===selected)?.title??''} day={planDay} time={planTime} minDay={today} warning={planWarning} staleCalendar={!!features.google?.connected&&!features.fresh} message={message} duration={planDuration} onDuration={setPlanDuration} onDay={setPlanDay} onTime={setPlanTime} onClose={()=>setModal(null)} onReserve={(day,time)=>void plan(selected,day,time,planDuration)}/>}</fieldset></PriorityContext.Provider></AgendaRangeContext.Provider></SubtasksContext.Provider>;
}
createRoot(document.getElementById('root')!).render(<Cloud>{(user,account)=><App key={user.id} userId={user.id} email={user.email??''} account={account}/>}</Cloud>);
