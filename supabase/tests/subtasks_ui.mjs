// Subtarefas nos editores de tarefa e de tema, com o Supabase simulado; nenhuma conta real é usada.
// Uso: TORRE_TEST_URL=http://127.0.0.1:5173/ node supabase/tests/subtasks_ui.mjs
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const modulePath=process.env.PLAYWRIGHT_MODULE;
const playwright=await import(modulePath?pathToFileURL(modulePath).href:'playwright');
const chromium=playwright.chromium??playwright.default.chromium;
const baseUrl=process.env.TORRE_TEST_URL??'http://127.0.0.1:5173/';
const shots='.db-validation/subtasks';
await mkdir(shots,{recursive:true});

const userId='a7ba7610-735e-4da5-a17f-104419ace002';
const user={id:userId,email:'test@example.com',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-10-05T00:00:00Z'};
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date());
const task=(id,title,fields={})=>({id,user_id:userId,title,description:'',area:'professional',duration_minutes:30,duration_estimated:false,status:'todo',source:'torre',priority:'none',due_date:today,created_at:'2026-10-05T00:00:00Z',capture_position:0,...fields});
const subtask=(id,task_id,title,position,done=false)=>({id,user_id:userId,task_id,title,position,done,created_at:'2026-10-05T00:00:00Z'});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});

async function open({theme='light',width=1440,height=1000,start='Tarefas'}={}){
 const state={fail:false,errors:[]};
 const tables={
  torre_tasks:[task('t1','Organizar evento'),task('t2','Tarefa simples'),task('p1','Projeto portal')],
  torre_subtasks:[subtask('s1','t1','Reservar sala',1,true),subtask('s2','t1','Enviar convites',2),subtask('s3','p1','Definir escopo',1)],
  torre_labels:[{id:'radar',user_id:userId,name:'Radar',description:'',color:'#2563eb',archived:false,area:'both'}],
  torre_task_labels:[{user_id:userId,task_id:'p1',label_id:'radar'}],
  torre_radar:[{task_id:'p1',user_id:userId,temperature:'atencao',review_interval_days:15,next_review_date:'2099-01-01',last_reviewed_at:null,notes:''}],
  torre_preferences:[{user_id:userId,timezone:'America/Sao_Paulo',theme}],
  torre_work_hours:Array.from({length:7},(_,weekday)=>({weekday,user_id:userId,enabled:true,start_time:'09:00',end_time:'18:00'})),
 };
 const context=await browser.newContext({viewport:{width,height},timezoneId:'America/Sao_Paulo',hasTouch:width<768,isMobile:width<768});
 await context.route('https://nvxwqrpztecrvrxoddxf.supabase.co/**',async route=>{
  const request=route.request();
  const url=new URL(request.url());
  const headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
  const reply=(body,status=200)=>route.fulfill({status,headers,body:JSON.stringify(body)});
  if(request.method()==='OPTIONS')return reply({});
  if(url.pathname.startsWith('/auth/'))return reply(user);
  if(url.pathname.includes('/functions/'))return reply({ok:true});
  if(url.pathname.endsWith('/torre_save_task')){
   const {p_task,p_fields}=request.postDataJSON();
   const existing=tables.torre_tasks.find(item=>item.id===p_task);
   if(existing)Object.assign(existing,p_fields);
   else tables.torre_tasks.push(task(p_task,p_fields.title,p_fields));
  }
  if(url.pathname.includes('/rpc/'))return reply(null);
  const name=url.pathname.split('/').pop();
  tables[name]??=[];
  const filters=[...url.searchParams].filter(([,value])=>value.startsWith('eq.'));
  const matches=row=>filters.every(([key,value])=>String(row[key])===value.slice(3));
  let rows=tables[name].filter(matches);
  if(name==='torre_subtasks'&&request.method()!=='GET'){
   if(state.fail)return reply({message:'falha simulada'},400);
   if(request.method()==='POST'){rows=[request.postDataJSON()].flat();tables[name].push(...rows);}
   if(request.method()==='PATCH')rows.forEach(row=>Object.assign(row,request.postDataJSON()));
   if(request.method()==='DELETE')tables[name]=tables[name].filter(row=>!matches(row));
  }
  return reply(request.headers().accept?.includes('object+json')?rows[0]??null:rows);
 });
 await context.addInitScript(({user,userId,start})=>{
  const token=btoa(JSON.stringify({alg:'HS256',typ:'JWT'}))+'.'+btoa(JSON.stringify({sub:userId,role:'authenticated',exp:4102444800}))+'.test';
  localStorage.setItem('sb-nvxwqrpztecrvrxoddxf-auth-token',JSON.stringify({access_token:token,refresh_token:'test',token_type:'bearer',expires_at:4102444800,expires_in:3600,user}));
  localStorage.setItem(`torre:${userId}:page`,JSON.stringify(start));
 },{user,userId,start});
 const page=await context.newPage();
 page.setDefaultTimeout(10000);
 page.on('pageerror',error=>state.errors.push(error.message));
 page.on('console',message=>{if(message.type()==='error'&&!state.fail)state.errors.push(message.text());});
 await page.goto(baseUrl);
 return {page,context,tables,state};
}

async function editor(){
 const {page,context,tables,state}=await open();
 const saved=id=>tables.torre_subtasks.find(row=>row.id===id);
 const titles=()=>page.locator('.st-title').evaluateAll(list=>list.map(input=>input.value));
 const row=page.locator('[data-task-id=t1]');
 await row.getByLabel('1 de 2 subtarefas concluídas').waitFor();
 assert.equal(await page.locator('[data-task-id=t2] .st-badge').count(),0);

 await row.getByRole('button',{name:'Editar Organizar evento'}).click();
 const group=page.getByRole('group',{name:'Subtarefas'});
 const add=group.getByLabel('Nova subtarefa');
 await add.fill('Contratar buffet');
 assert.equal(await page.getByText('● Alterações não salvas').count(),0,'digitar a subtarefa não altera a tarefa');
 await page.getByRole('button',{name:'Fechar detalhes'}).click();
 await page.getByRole('button',{name:'Continuar editando'}).click();
 await add.press('Enter');
 await group.getByText('1 de 3 subtarefas concluídas').waitFor();
 assert.equal(await add.inputValue(),'');
 assert.equal(tables.torre_subtasks.at(-1).task_id,'t1');

 await group.getByLabel('Concluir subtarefa Enviar convites').click();
 await group.getByText('2 de 3 subtarefas concluídas').waitFor();
 await group.getByRole('button',{name:'Subir Contratar buffet'}).click();
 assert.deepEqual(await titles(),['Reservar sala','Contratar buffet','Enviar convites']);
 await group.getByLabel('Título da subtarefa Contratar buffet').fill('Contratar café');
 await page.keyboard.press('Enter');
 await group.getByLabel('Título da subtarefa Contratar café').waitFor();
 await group.getByRole('button',{name:'Remover Enviar convites'}).click();
 await group.getByRole('button',{name:'Desfazer remoção'}).waitFor();
 assert.equal(saved('s2'),undefined);
 await group.getByRole('button',{name:'Desfazer remoção'}).click();
 await group.getByLabel('Título da subtarefa Enviar convites').waitFor();
 await group.getByRole('button',{name:'Desfazer remoção'}).waitFor({state:'detached'});
 assert.equal(saved('s2').done,true);

 await add.evaluate(input=>{const data=new DataTransfer();data.setData('text','- Um\n- Dois');input.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));});
 await group.getByText('2 de 5 subtarefas concluídas').waitFor();
 assert.deepEqual((await titles()).slice(-2),['Um','Dois']);

 state.fail=true;
 await add.fill('Não salva');
 await add.press('Enter');
 await group.getByRole('alert').waitFor();
 assert.equal(await add.inputValue(),'Não salva','falha preserva o texto');
 assert.equal((await titles()).length,5);
 await group.getByLabel('Reabrir subtarefa Reservar sala').click();
 await group.getByLabel('Reabrir subtarefa Reservar sala').waitFor();
 assert.equal(saved('s1').done,true);
 state.fail=false;
 await add.fill('');

 await page.getByRole('button',{name:'Fechar detalhes'}).click();
 await row.getByLabel('2 de 5 subtarefas concluídas').waitFor();
 await page.reload();
 await row.getByLabel('2 de 5 subtarefas concluídas').waitFor();
 assert.equal(tables.torre_tasks.length,3,'subtarefas não viram tarefas');
 assert.deepEqual(state.errors,[]);
 await context.close();
}

async function radar(){
 const {page,context,tables,state}=await open({start:'Radar'});
 const theme=page.locator('[data-theme-row=p1]');
 // Tema não usa subtarefas; as que vieram de quando era tarefa viram tarefas vinculadas, sem perda.
 await theme.click();
 await page.getByRole('tab',{name:'Tarefas'}).click();
 const notice=page.getByRole('group',{name:'Subtarefas anteriores'});
 await notice.waitFor();
 assert.equal(await page.getByLabel('Nova subtarefa').count(),0);
 assert.equal(await theme.locator('.st-badge').count(),0);
 await notice.getByRole('button',{name:'Transformar em tarefas vinculadas'}).click();
 await page.getByRole('region',{name:'Tarefas vinculadas'}).getByRole('button',{name:'Definir escopo',exact:true}).waitFor();
 await notice.waitFor({state:'detached'});
 assert.equal(tables.torre_subtasks.some(row=>row.task_id==='p1'),false);
 assert.deepEqual(tables.torre_tasks.filter(row=>row.radar_task_id==='p1').map(row=>[row.id,row.title]),[['s3','Definir escopo']]);
 await page.screenshot({path:`${shots}/radar.png`});
 await page.getByRole('button',{name:'Fechar tema'}).click();
 assert.deepEqual(state.errors,[]);
 await context.close();
}

async function layout(theme,width,start){
 const {page,context,state}=await open({theme,width,height:width<768?844:1000,start});
 const row=page.locator('[data-task-id=t1]').first();
 await row.getByLabel('1 de 2 subtarefas concluídas').waitFor();
 await page.screenshot({path:`${shots}/${start}-${width}-${theme}-lista.png`});
 await row.getByRole('button',{name:'Editar Organizar evento'}).click();
 await page.getByLabel('Título da subtarefa Enviar convites').waitFor();
 await page.waitForTimeout(400);
 await page.screenshot({path:`${shots}/${start}-${width}-${theme}-editor.png`});
 const overflow=await page.evaluate(()=>[document.documentElement,document.querySelector('.tc-panel-body')].some(el=>el.scrollWidth>el.clientWidth+1));
 assert.equal(overflow,false,`rolagem horizontal em ${width}px ${theme}`);
 assert.deepEqual(state.errors,[]);
 await context.close();
}

try{
 const results=await Promise.allSettled([editor(),radar(),layout('light',1440,'Home'),layout('dark',1440,'Tarefas'),layout('light',390,'Tarefas'),layout('dark',390,'Home')]);
 const failed=results.filter(result=>result.status==='rejected');
 for(const result of failed)console.error(result.reason);
 if(failed.length)process.exitCode=1;
 else console.log('PASS: subtarefas na tarefa, no Radar, com falha simulada e nos layouts');
}finally{await browser.close();}
