// Nova Home com o Supabase simulado; nenhuma conta real é usada.
// Uso: PLAYWRIGHT_MODULE=<playwright-core/index.mjs> TORRE_TEST_URL=http://127.0.0.1:5173/ node supabase/tests/home_ui.mjs
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const modulePath=process.env.PLAYWRIGHT_MODULE;
const {chromium}=await import(modulePath?pathToFileURL(modulePath).href:'playwright');
const baseUrl=process.env.TORRE_TEST_URL??'http://127.0.0.1:5173/';
const shots='.db-validation/home';
await mkdir(shots,{recursive:true});

const userId='a7ba7610-735e-4da5-a17f-104419ace001';
const user={id:userId,email:'test@example.com',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-10-05T00:00:00Z'};
const key=offset=>{
 const date=new Date();
 date.setDate(date.getDate()+offset);
 return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
};
const row=(id,title,fields={})=>({
 id,user_id:userId,title,description:'',area:'professional',duration_minutes:30,duration_estimated:fields.duration_minutes!==undefined,status:'todo',source:'torre',priority:'none',
 due_date:null,focus_date:null,waiting_for:null,follow_up_date:null,completed_at:null,created_at:'2026-10-05T00:00:00Z',capture_position:0,...fields,
});

function fixture(theme){
 return {
  torre_tasks:[
   row('t1','Revisar proposta comercial',{focus_date:key(0),due_date:key(0),priority:'high',duration_minutes:45,description:'Revisar escopo, valores e próximos passos antes de enviar.'}),
   row('t2','Preparar reunião de produto',{focus_date:key(0),due_date:key(1)}),
   row('t3','Enviar orçamento revisado',{due_date:key(-1),priority:'high'}),
   row('t4','Validar contrato',{due_date:key(-2),priority:'medium',duration_minutes:15}),
   row('t5','Separar documentos pessoais',{due_date:key(0),area:'personal'}),
   row('t6','Confirmar prazo da proposta',{status:'waiting',waiting_for:'Ana',follow_up_date:key(0)}),
   row('t9','Retorno esquecido',{status:'waiting',waiting_for:'Bruno',follow_up_date:key(-3),priority:'medium'}),
   row('t7','Ideia sem data'),
   row('t8','Tarefa já concluída',{status:'completed',completed_at:new Date().toISOString()}),
  ],
  torre_task_labels:[{user_id:userId,task_id:'t1',label_id:'l1'}],
  torre_labels:[{id:'l1',user_id:userId,name:'Comercial',color:'#0f766e',archived:false,area:'both'}],
  torre_captures:[{id:'c1',user_id:userId,state:'pending',raw_text:'Captura de exemplo',created_at:'2026-10-05T00:00:00Z'}],
  torre_preferences:[{user_id:userId,timezone:'America/Sao_Paulo',theme}],
  torre_work_hours:Array.from({length:7},(_,weekday)=>({weekday,user_id:userId,enabled:true,start_time:'09:00',end_time:'18:00'})),
 };
}

const browser=await chromium.launch({channel:'msedge',headless:true});

async function open({theme='light',width=1440,height=1000}={}){
 const tables=fixture(theme);
 const errors=[];
 const context=await browser.newContext({viewport:{width,height}});
 await context.route('https://nvxwqrpztecrvrxoddxf.supabase.co/**',async route=>{
  const request=route.request();
  const url=new URL(request.url());
  const headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
  const reply=body=>route.fulfill({status:200,headers,body:JSON.stringify(body)});
  if(request.method()==='OPTIONS')return reply({});
  if(url.pathname.startsWith('/auth/'))return reply(user);
  if(url.pathname.includes('/functions/'))return reply({ok:true});
  const name=url.pathname.split('/').pop();
  if(url.pathname.includes('/rpc/')){
   if(name==='torre_save_task'){
    const payload=request.postDataJSON();
    let task=tables.torre_tasks.find(t=>t.id===payload.p_task);
    if(!task){
     task=row(payload.p_task,'');
     tables.torre_tasks.push(task);
    }
    Object.assign(task,payload.p_fields);
    task.completed_at=task.status==='completed'?task.completed_at??new Date().toISOString():null;
   }
   return reply(null);
  }
  if(name==='torre_preferences'&&request.method()==='POST')Object.assign(tables.torre_preferences[0],request.postDataJSON());
  const rows=tables[name]??[];
  return reply(request.headers().accept?.includes('object+json')?rows[0]??null:rows);
 });
 await context.addInitScript(({user,userId})=>{
  const token=btoa(JSON.stringify({alg:'HS256',typ:'JWT'}))+'.'+btoa(JSON.stringify({sub:userId,role:'authenticated',exp:4102444800}))+'.test';
  localStorage.setItem('sb-nvxwqrpztecrvrxoddxf-auth-token',JSON.stringify({access_token:token,refresh_token:'test',token_type:'bearer',expires_at:4102444800,expires_in:3600,user}));
  if(!localStorage.getItem(`torre:${userId}:page`))localStorage.setItem(`torre:${userId}:page`,JSON.stringify('Home'));
 },{user,userId});
 const page=await context.newPage();
 page.on('pageerror',error=>errors.push(error.message));
 page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
 await page.goto(baseUrl);
 await page.getByRole('complementary',{name:'Contexto do dia'}).waitFor();
 return {page,context,tables,errors};
}

async function behaviour(){
 const {page,context,tables,errors}=await open();
 const card=page.getByRole('article',{name:'Tarefa em destaque'});
 const context2=page.getByRole('complementary',{name:'Contexto do dia'});
 const task=id=>tables.torre_tasks.find(t=>t.id===id);
 const saved=()=>page.locator('.cloud-workspace:disabled').waitFor({state:'hidden'});

 await card.getByRole('heading',{name:'Revisar proposta comercial'}).waitFor();
 assert(await page.getByText('Em destaque',{exact:true}).isVisible());
 await context2.getByText('2 tarefas atrasadas').waitFor();
 await context2.getByText('2 retornos para acompanhar').waitFor();
 await context2.getByText('1 acompanhamento vencido').waitFor();
 const forgotten=page.locator('[data-task-id=t9]');
 assert.equal(await forgotten.locator('.dh-danger').innerText(),'Acompanhamento venceu há 3 dias');
 assert.equal(await forgotten.getByText('Média').count(),0,'só a prioridade alta aparece');
 assert.equal(await page.locator('[data-task-id=t6] .dh-danger').count(),0);
 assert.equal(await forgotten.getByText('Profissional',{exact:true}).count(),1);
 await page.getByRole('button',{name:'Profissional',exact:true}).first().click();
 await forgotten.getByText('Profissional',{exact:true}).waitFor({state:'detached'});
 await page.getByRole('button',{name:'Limpar filtros'}).click();
 await forgotten.getByText('Profissional',{exact:true}).waitFor();
 assert(await context2.getByText('/ 8 concluídas').isVisible());
 assert(await context2.getByText('1 captura').isVisible());
 assert.equal(await page.getByText('Ideia sem data').count(),0);

 await card.getByRole('button',{name:'Próxima tarefa em foco'}).click();
 await card.getByRole('heading',{name:'Preparar reunião de produto'}).waitFor();
 await card.getByRole('button',{name:'Concluir tarefa'}).click();
 await card.getByRole('heading',{name:'Revisar proposta comercial'}).waitFor();
 assert.equal(task('t2').status,'completed');
 await page.getByRole('button',{name:'Desfazer',exact:true}).click();
 await page.getByText('Alteração desfeita.').waitFor();
 assert.equal(task('t2').status,'todo');

 await page.getByLabel('Ordenar tarefas').selectOption('duration');
 assert.equal(await page.getByRole('region',{name:'Atrasadas'}).locator('article').first().getAttribute('data-task-id'),'t4');
 await context2.getByText('2 tarefas atrasadas').click();
 assert.equal(await page.locator('.dh-task').count(),2);
 assert.equal(await card.count(),0);
 await page.getByRole('button',{name:'Remover filtro Só atrasadas'}).click();

 await page.getByRole('tab',{name:/^Todas/}).focus();
 await page.keyboard.press('ArrowRight');
 assert.equal(await page.getByRole('tab',{name:/^Em foco/}).getAttribute('aria-selected'),'true');
 await page.getByRole('button',{name:'Escolher tarefas'}).click();
 await page.getByRole('button',{name:'Escolher como foco: Ideia sem data'}).click();
 await page.getByRole('button',{name:'Retirar do foco: Ideia sem data'}).waitFor();
 assert.equal(task('t7').focus_date,key(0));
 await saved();

 for(const title of ['Ideia sem data','Preparar reunião de produto','Revisar proposta comercial']){
  await page.getByRole('button',{name:`Retirar do foco: ${title}`}).click();
  await page.getByRole('button',{name:`Escolher como foco: ${title}`}).waitFor();
  await saved();
 }
 assert.equal(await card.count(),0,'sem foco, o cartão some');

 await page.getByRole('button',{name:/^Ver concluídas/}).click();
 await page.getByLabel('Reabrir Tarefa já concluída').click();
 await page.getByText('Ainda não há tarefas concluídas.').waitFor();
 assert.equal(task('t8').status,'todo');
 await page.getByRole('button',{name:'Voltar às abertas'}).click();
 await saved();

 await page.getByRole('button',{name:'Nova tarefa',exact:true}).click();
 assert.equal(await page.getByRole('textbox',{name:'Prazo',exact:true}).inputValue(),key(0));
 await page.keyboard.press('c');
 assert.equal(await page.getByRole('dialog',{name:'Captura rápida'}).count(),0,'C não abre captura sobre um diálogo');
 await page.getByLabel('Tarefa',{exact:true}).fill('Criada pela Home');
 await page.getByLabel('Descrição',{exact:true}).fill('Contexto visível');
 await page.getByRole('button',{name:'Criar tarefa',exact:true}).click();
 await page.getByRole('region',{name:'Hoje'}).getByRole('button',{name:'Editar Criada pela Home'}).waitFor();
 await saved();
 const created=tables.torre_tasks.find(t=>t.title==='Criada pela Home');
 assert.equal(created.description,'Contexto visível');
 assert.equal(created.duration_estimated,false);
 const createdRow=page.locator(`[data-task-id="${created.id}"]`);
 assert.equal(await createdRow.getByText('30 min').count(),0,'sem estimativa, a linha não mostra tempo');
 assert(await context2.getByText('sem estimativa').isVisible());

 await createdRow.getByRole('button',{name:'Editar Criada pela Home'}).click();
 await page.getByLabel('Duração',{exact:true}).selectOption('30');
 await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();
 await saved();
 await page.getByRole('button',{name:'Fechar detalhes',exact:true}).click();
 await createdRow.getByText('30 min').waitFor();
 assert.equal(created.duration_estimated,true);

 await page.getByRole('button',{name:'Profissional',exact:true}).first().click();
 await page.getByRole('button',{name:'Nova tarefa',exact:true}).click();
 assert.equal(await page.getByRole('dialog').getByRole('button',{name:'Profissional',exact:true}).getAttribute('aria-pressed'),'true');
 await page.getByRole('button',{name:'Retirar prazo'}).click();
 assert.equal(await page.getByRole('textbox',{name:'Prazo',exact:true}).inputValue(),'');
 await page.getByRole('button',{name:'Cancelar',exact:true}).click();
 await page.getByRole('button',{name:'Limpar filtros'}).click();

 await page.keyboard.press('Control+k');
 await page.keyboard.type('contrato');
 assert.equal(await page.getByRole('dialog',{name:'Captura rápida'}).count(),0,'C não captura durante a digitação');
 await page.waitForFunction(()=>document.querySelectorAll('.dh-task').length===1);
 await page.getByRole('button',{name:'Limpar filtros'}).click();

 await page.getByRole('button',{name:'Ativar tema escuro'}).click();
 await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
 await saved();
 await page.getByRole('button',{name:'Próximo dia'}).click();
 await page.getByRole('button',{name:'Hoje',exact:true}).click();

 await page.getByRole('button',{name:'Voltar à Home anterior'}).click();
 await page.getByRole('heading',{name:'Meu dia'}).waitFor();
 await page.reload();
 await page.getByRole('heading',{name:'Meu dia'}).waitFor();
 await page.getByRole('button',{name:'Usar a nova Home'}).click();
 await page.getByRole('complementary',{name:'Contexto do dia'}).waitFor();

 await page.getByRole('button',{name:'Planejar semana'}).click();
 await page.getByRole('heading',{name:'Agenda semanal'}).waitFor();
 await page.getByRole('button',{name:'Pessoas e conversas',exact:true}).first().click();
 await page.keyboard.press('Control+k');
 await page.keyboard.type('contrato');
 await page.keyboard.press('Enter');
 await page.getByText('Validar contrato').first().waitFor();
 assert.deepEqual(errors,[]);
 await context.close();
}

async function layout(theme,width,height){
 const {page,context,errors}=await open({theme,width,height});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
 await page.screenshot({path:`${shots}/${width}-${theme}.png`,fullPage:width<1000});
 assert.equal(overflow,false,`rolagem horizontal em ${width}px ${theme}`);
 assert.deepEqual(errors,[]);
 await context.close();
}

try{
 const results=await Promise.allSettled([
  behaviour(),
  layout('light',1440,1000),
  layout('dark',1440,1000),
  layout('light',390,844),
  layout('dark',390,844),
  layout('light',900,1000),
  layout('light',768,1024),
 ]);
 const failed=results.filter(r=>r.status==='rejected');
 for(const result of failed)console.error(result.reason);
 if(failed.length)process.exitCode=1;
 else console.log('PASS: destaque, foco, concluir/desfazer, reabrir, atrasadas, ordem, criação, busca, tema, retorno à Home anterior e layouts.');
}finally{
 await browser.close();
}
