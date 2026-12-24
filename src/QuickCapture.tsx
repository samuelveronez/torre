import {useEffect,useRef,useState} from 'react';
import {FileText,Paperclip,X} from 'lucide-react';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from './components/ui/dialog';
import {CaptureModelPicker} from './CaptureModelPicker';
import {captureDefault,captureProfileNames,type CaptureProfile} from './captureProfiles';
import {VoiceCapture} from './VoiceCapture';
import type {Features} from './features';

type Props={open:boolean;onClose:()=>void;onSaved?:()=>void;features:Features};
type Mode='list'|'free';

const modeOptions:{value:Mode;title:string;hint:string}[]=[
 {value:'list',title:'Lista de itens',hint:'Cada linha ou item vira uma sugestão de tarefa.'},
 {value:'free',title:'Texto livre / ditado',hint:'A IA interpreta o texto inteiro, como uma conversa ou ata.'},
];

export function QuickCapture({open,onClose,onSaved,features}:Props){
 const captureText=useRef<HTMLTextAreaElement>(null),fileInput=useRef<HTMLInputElement>(null),opener=useRef<HTMLElement|null>(null),form=useRef<HTMLFormElement>(null);
 const [profile,setProfile]=useState<CaptureProfile>(captureDefault(features.ai));
 const [mode,setMode]=useState<Mode>('list');
 const id=useRef(crypto.randomUUID());
 const [text,setText]=useState(''),[files,setFiles]=useState<File[]>([]),[saving,setSaving]=useState(false),[error,setError]=useState(''),[dropping,setDropping]=useState(false);

 useEffect(()=>{
  if(open){
   opener.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
   id.current=crypto.randomUUID();
   setText('');
   setFiles([]);
   setMode('list');
   setDropping(false);
   setProfile(captureDefault(features.ai));
   setError('');
   captureText.current?.focus();
  }else if(opener.current?.isConnected){
   opener.current.focus();
  }
 },[open]);

 const submit=async(e:React.FormEvent)=>{
  e.preventDefault();
  setSaving(true);
  setError('');
  try{
   await features.capture(id.current,text,files,mode,profile);
   onSaved?.();
   onClose();
  }catch(error){setError((error as Error).message);}
  finally{setSaving(false);}
 };
 const addFiles=(list:File[])=>setFiles(current=>[...current,...list]);

 const aiStatus=features.ai?.enabled?captureProfileNames[profile]:'IA desativada';
 const hasFiles=(data:DataTransfer)=>data.types.includes('Files');

 return <Dialog open={open} onOpenChange={value=>{if(!value&&!saving)onClose();}}>
  <DialogContent showCloseButton={false} className="tc tc-modal quick-capture-dialog" data-dropping={dropping}
   onOpenAutoFocus={e=>{e.preventDefault();captureText.current?.focus();}}
   onEscapeKeyDown={e=>{if(saving)e.preventDefault();}}
   onPointerDownOutside={e=>e.preventDefault()}
   onDragOver={e=>{if(hasFiles(e.dataTransfer)){e.preventDefault();setDropping(true);}}}
   onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setDropping(false);}}
   onDrop={e=>{if(!hasFiles(e.dataTransfer))return;e.preventDefault();setDropping(false);if(!saving)addFiles(Array.from(e.dataTransfer.files));}}
   onPaste={e=>{const pasted=Array.from(e.clipboardData.files);if(pasted.length&&!saving&&!e.clipboardData.getData('text/plain')){e.preventDefault();addFiles(pasted);}}}>
   <button type="button" className="btn btn-g tc-modal-x" disabled={saving} onClick={onClose} aria-label="Fechar captura"><X size={16} aria-hidden="true"/></button>
   <DialogTitle className="tc-modal-title">Captura rápida</DialogTitle>
   <DialogDescription className="sr-only">Guarde texto e anexos na caixa de entrada para organizar depois.</DialogDescription>
   <form id="quick-capture-form" ref={form} className="tc-modal-body" onSubmit={e=>void submit(e)} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();form.current?.requestSubmit();}}}>
    <fieldset className="tc-fs" disabled={saving}>
     <div className="qc-box">
      <textarea id="quick-capture-text" ref={captureText} className="inp" aria-label="O que você quer guardar?" autoFocus rows={5} maxLength={20000} value={text} onChange={e=>setText(e.target.value)} placeholder="Uma tarefa, uma ideia, várias pendências…"/>
      <div className="qc-tools">
       <VoiceCapture disabled={saving||!open} onStart={()=>setMode('free')} onText={part=>setText(current=>(current+' '+part).trim().slice(0,20000))}/>
       <button type="button" className="btn btn-g btn-sm" onClick={()=>fileInput.current?.click()}><Paperclip size={16} aria-hidden="true"/>Anexar</button>
       <input ref={fileInput} aria-label="Anexar arquivos" type="file" hidden tabIndex={-1} multiple onChange={e=>{addFiles(Array.from(e.target.files??[]));e.target.value='';}}/>
      </div>
     </div>
     {text.length>18000&&<p className="desc" role="status">{text.length.toLocaleString('pt-BR')} / 20.000 caracteres</p>}
     {files.map((file,i)=><div className="tc-filerow" key={i}>
      <FileText size={16} color="var(--muted-foreground)" aria-hidden="true"/>
      <span style={{flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{file.name}</span>
      <span className="desc">{(file.size/1024).toFixed(0)} KB</span>
      <button type="button" className="btn btn-g btn-sm" style={{padding:'0 8px',color:'var(--muted-foreground)'}} onClick={()=>setFiles(current=>current.filter((_,j)=>j!==i))}>Retirar</button>
     </div>)}
     <details className="tc-details">
      <summary>Detalhes <span className="qc-status">· {aiStatus}</span></summary>
      <div style={{marginTop:12,display:'flex',flexDirection:'column',gap:16}}>
       <p className="desc">{features.ai?.enabled?'A IA cria as tarefas a partir da captura e você pode desfazer.':'Com a IA desativada, a triagem é manual na caixa de entrada.'} Anexos: até 10 arquivos de 20 MB, privados. Também dá para arrastar ou colar.</p>
       <CaptureModelPicker value={profile} onChange={setProfile} disabled={saving}/>
       <fieldset style={{margin:0,padding:0,border:0,display:'flex',flexDirection:'column',gap:10}}>
        <legend className="lab" style={{padding:0,marginBottom:10}}>Como processar</legend>
        {modeOptions.map(option=><label key={option.value} style={{display:'flex',flexDirection:'row',gap:10,alignItems:'flex-start',cursor:'pointer'}}>
         <input type="radio" name="capture-mode" className="cb" style={{marginTop:2}} checked={mode===option.value} onChange={()=>setMode(option.value)}/>
         <span><span style={{fontWeight:500}}>{option.title}</span><br/><span className="desc">{option.hint}</span></span>
        </label>)}
       </fieldset>
      </div>
     </details>
     {error&&<p role="alert" className="desc" style={{color:'var(--tc-danger)'}}>{error}</p>}
    </fieldset>
   </form>
   <div className="tc-modal-actions">
    <span className="desc" style={{flex:1}}>Ctrl + Enter para guardar</span>
    <button type="button" className="btn" disabled={saving} onClick={onClose}>Cancelar</button>
    <button type="submit" form="quick-capture-form" className="btn btn-p" disabled={saving}>{saving?'Guardando…':'Guardar'}</button>
   </div>
  </DialogContent>
 </Dialog>;
}
