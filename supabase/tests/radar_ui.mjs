import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';

// Rodar com PLAYWRIGHT_MODULE (playwright fora do repo) e, opcionalmente, TORRE_TEST_URL (dev server já aberto).
const server=process.env.TORRE_TEST_URL?null:spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5185','--strictPort'],{stdio:'ignore'});
if(server){
 for(let i=0;i<40;i++){
  try{if((await fetch('http://127.0.0.1:5185/')).ok)break;}catch{}
  await new Promise(resolve=>setTimeout(resolve,250));
 }
}
const playwright=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const chromium=playwright.chromium??playwright.default.chromium;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});

const uid='10000000-0000-4000-8000-000000000001';
const radarLabel='20000000-0000-4000-8000-000000000001';
const contracts='20000000-0000-4000-8000-000000000002';
const portal='20000000-0000-4000-8000-000000000003';
const themeA='30000000-0000-4000-8000-000000000001';
const themeB='30000000-0000-4000-8000-000000000002';
const plain='30000000-0000-4000-8000-000000000003';
const user={id:uid,email:'test@example.com',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-10-08T00:00:00Z'};
const day=offset=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date(Date.now()+offset*86400000));
const task=(id,title,fields={})=>({id,user_id:uid,title,description:'',area:'professional',duration_minutes:30,due_date:null,status:'todo',priority:'none',source:'torre',archived_at:null,created_at:'2026-10-01T12:00:00Z',radar_task_id:null,...fields});
const tables={
 torre_tasks:[
  task(themeA,'Programa de integração',{description:'Acompanhar entregas do fornecedor',due_date:day(-20)}),
  task(themeB,'Orçamento 2027'),
  task(plain,'Enviar relatório',{due_date:day(-3)}),
 ],
 torre_labels:[{id:radarLabel,user_id:uid,name:'Radar',description:'',color:'#2563eb',archived:false,area:'both'},
  {id:portal,user_id:uid,name:'Portal',description:'',color:'#0f766e',archived:false,area:'both'},
  {id:contracts,user_id:uid,name:'Contratos',description:'',color:'#b45309',archived:false,area:'both'}],
 torre_task_labels:[
  {user_id:uid,task_id:themeA,label_id:radarLabel},
  {user_id:uid,task_id:themeB,label_id:radarLabel},
 ],
 torre_radar:[{task_id:themeA,user_id:uid,temperature:'critico',review_interval_days:7,next_review_date:day(-5),last_reviewed_at:null,notes:'Contexto inicial',updated_at:'2026-10-01T12:00:00Z'}],
 torre_people:[],torre_task_people:[],torre_captures:[],torre_attachments:[],torre_scheduled_blocks:[],torre_calendars:[],torre_calendar_events:[],torre_google_lists:[],torre_google_status:[],torre_work_hours:[],torre_preferences:[],torre_ai_settings:[],
};
const writes=[];
const errors=[];
let failLabels=false;

const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Sao_Paulo'});
await context.route('https://nvxwqrpztecrvrxoddxf.supabase.co/**',async route=>{
 const req=route.request();
 const url=new URL(req.url());
 const headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
 const reply=(data,status=200)=>route.fulfill({status,headers,body:JSON.stringify(data)});
 if(req.method()==='OPTIONS')return reply({});
 if(url.pathname.startsWith('/auth/'))return reply(user);
 if(url.pathname.endsWith('/rpc/torre_save_task')){
  const body=req.postDataJSON();
  writes.push({rpc:'torre_save_task',body});
  const existing=tables.torre_tasks.find(row=>row.id===body.p_task);
  if(existing)Object.assign(existing,body.p_fields);
  else tables.torre_tasks.push(task(body.p_task,body.p_fields.title,{due_date:body.p_fields.due_date,priority:body.p_fields.priority,radar_task_id:body.p_fields.radar_task_id}));
  return reply(null);
 }
 if(url.pathname.endsWith('/rpc/torre_create_radar_theme')){
  const body=req.postDataJSON();
  writes.push({rpc:'torre_create_radar_theme',body});
  tables.torre_tasks.push(task(body.p_task,body.p_fields.title,{description:body.p_fields.description,area:body.p_fields.area}));
  for(const label_id of [radarLabel,...body.p_fields.label_ids])tables.torre_task_labels.push({user_id:uid,task_id:body.p_task,label_id});
  tables.torre_radar.push({task_id:body.p_task,user_id:uid,last_reviewed_at:null,updated_at:'2026-10-30T12:00:00Z',temperature:body.p_radar.temperature,review_interval_days:body.p_radar.review_interval_days,next_review_date:body.p_radar.next_review_date,notes:body.p_radar.notes});
  return reply(null);
 }
 if(url.pathname.endsWith('/rpc/torre_link_task_to_radar')){
  const body=req.postDataJSON();
  writes.push({rpc:'torre_link_task_to_radar',body});
  tables.torre_tasks.find(row=>row.id===body.p_task).radar_task_id=body.p_theme;
  return reply(null);
 }
 if(url.pathname.endsWith('/rpc/torre_set_task_labels')){
  const body=req.postDataJSON();
  writes.push({rpc:'torre_set_task_labels',body});
  if(failLabels)return reply({message:'falha simulada'},400);
  tables.torre_task_labels=[...tables.torre_task_labels.filter(row=>row.task_id!==body.p_task),...body.p_labels.map(label_id=>({user_id:uid,task_id:body.p_task,label_id}))];
  return reply(null);
 }
 if(url.pathname.includes('/rpc/'))return reply(null);
 const table=url.pathname.split('/').pop();
 const filters=[...url.searchParams].filter(([,value])=>value.startsWith('eq.'));
 const matches=row=>filters.every(([key,value])=>String(row[key])===value.slice(3));
 if(req.method()==='POST'){
  const raw=req.postDataJSON();
  const rows=Array.isArray(raw)?raw:[raw];
  writes.push({table,method:'POST',rows});
  for(const row of rows){
   const key=table==='torre_radar'?'task_id':'id';
   const defaults=table==='torre_radar'?{temperature:'observar',review_interval_days:15,last_reviewed_at:null,notes:''}:{};
   if(!tables[table].some(existing=>existing[key]===row[key]))tables[table].push({...defaults,...row});
  }
  return reply(rows);
 }
 if(req.method()==='PATCH'){
  const patch=req.postDataJSON();
  writes.push({table,method:'PATCH',patch,filters:Object.fromEntries(filters)});
  for(const row of tables[table].filter(matches))Object.assign(row,patch);
  return reply(null);
 }
 let data=(tables[table]??[]).filter(matches);
 if(table==='torre_tasks'&&url.searchParams.get('archived_at')==='is.null')data=data.filter(row=>!row.archived_at);
 if(req.headers().accept?.includes('object+json'))return reply(data[0]??null);
 return reply(data);
});
await context.addInitScript(({user,uid})=>{
 const token=btoa(JSON.stringify({alg:'HS256',typ:'JWT'}))+'.'+btoa(JSON.stringify({sub:uid,role:'authenticated',exp:4102444800}))+'.test';
 localStorage.setItem('sb-nvxwqrpztecrvrxoddxf-auth-token',JSON.stringify({access_token:token,refresh_token:'x',expires_at:4102444800,expires_in:3600,token_type:'bearer',user}));
},{user,uid});
const page=await context.newPage();
page.on('pageerror',error=>errors.push(error.message));

try{
 await page.goto(process.env.TORRE_TEST_URL??'http://127.0.0.1:5185/');
 await page.getByRole('button',{name:'Radar',exact:true}).click();
 await page.getByRole('heading',{name:'Radar',exact:true}).waitFor();

 // CA01: os dois temas aparecem; a tarefa comum não. O registro que faltava foi criado sem duplicar (RN12).
 await page.getByText('Orçamento 2027').waitFor();
 assert.equal(await page.getByText('Enviar relatório').count(),0);
 assert.equal(tables.torre_radar.length,2);
 assert.equal(tables.torre_radar.find(row=>row.task_id===themeB).review_interval_days??15,15);

 // CA05: revisão pendente aparece como "Revisão pendente", não como atraso.
 await page.getByText('Revisão pendente',{exact:true}).first().waitFor();
 assert.equal(await page.getByText(/atrasad/i).count(),0);

 // Filtros.
 await page.getByLabel('Temperatura',{exact:true}).selectOption('critico');
 assert.equal(await page.getByText('Orçamento 2027').count(),0);
 await page.getByLabel('Temperatura',{exact:true}).selectOption('todas');

 // Grupos por label: classificar pela linha, desfazer, falha, dois grupos, recolher, buscar e lista única.
 const labelsOf=id=>tables.torre_task_labels.filter(row=>row.task_id===id).map(row=>row.label_id).sort();
 const group=name=>page.getByRole('region',{name,exact:true});
 const pick=async(scope,theme,label)=>{
  await scope.getByRole('button',{name:new RegExp(`abel(s)? de ${theme}`)}).click();
  assert.equal(await page.getByRole('menuitemcheckbox',{name:'Radar'}).count(),0);
  await page.getByRole('menuitemcheckbox',{name:label}).click();
 };
 await group('Sem label').getByText('Programa de integração').waitFor();
 await pick(group('Sem label'),'Programa de integração','Contratos');
 await group('Contratos').getByText('Programa de integração').waitFor();
 assert.deepEqual(labelsOf(themeA),[radarLabel,contracts]);
 await page.waitForFunction(id=>document.activeElement?.getAttribute('data-theme-row')===id,themeA);
 await page.getByRole('button',{name:'Desfazer'}).click();
 await group('Contratos').waitFor({state:'detached'});
 assert.deepEqual(labelsOf(themeA),[radarLabel]);
 failLabels=true;
 await pick(group('Sem label'),'Programa de integração','Contratos');
 await page.getByText('Não foi possível salvar as labels do tema.').waitFor();
 assert.equal(await group('Contratos').count(),0);
 failLabels=false;
 await pick(group('Sem label'),'Programa de integração','Contratos');
 await group('Contratos').waitFor();
 await pick(group('Contratos'),'Programa de integração','Portal');
 await group('Portal').getByText('Também em Contratos').waitFor();
 assert.equal(await page.locator('.tc-summary > div').first().innerText().then(text=>text.replace(/\s+/g,' ')),'Monitorados 2');
 if(process.env.RADAR_SHOT_DIR)await page.screenshot({path:process.env.RADAR_SHOT_DIR+'/radar-grupos.png'});
 await group('Contratos').getByRole('button',{name:/^Contratos/}).click();
 assert.equal(await group('Contratos').getByText('Programa de integração').count(),0);
 await page.reload();
 await group('Contratos').waitFor();
 assert.equal(await group('Contratos').getByText('Programa de integração').count(),0);
 await page.getByLabel('Buscar temas').fill('integracao');
 await group('Contratos').getByText('Programa de integração').waitFor();
 assert.equal(await group('Sem label').count(),0);
 await page.getByLabel('Buscar temas').fill('');
 assert.equal(await group('Contratos').getByText('Programa de integração').count(),0);
 await page.getByRole('button',{name:'Lista única'}).click();
 assert.equal(await page.getByRole('region',{name:'Temas',exact:true}).locator('.rd-row').count(),2);

 // CA02/CA03/CA12: o detalhe edita tudo numa tela; mudar temperatura e periodicidade preserva o texto.
 await page.getByText('Programa de integração').click();
 const notes=page.getByLabel('Anotações e contexto atual');
 await notes.waitFor();
 assert.equal(await notes.inputValue(),'Contexto inicial');
 for(const label of ['Título','Descrição','Próxima revisão','Área','Temperatura','Revisar a cada'])assert.ok(await page.getByText(label,{exact:true}).first().isVisible(),label);
 await page.getByLabel('Pessoa relacionada').waitFor();
 await notes.fill('Contexto atualizado em reunião');
 await page.getByRole('group',{name:'Temperatura'}).getByRole('button',{name:'Atenção'}).click();
 await page.getByRole('group',{name:'Periodicidade da revisão'}).getByRole('button',{name:'30 dias'}).click();
 await page.getByText('● Alterações não salvas').waitFor();
 await page.getByRole('button',{name:'Salvar',exact:true}).click();
 await page.getByText('Tema salvo.').waitFor();
 const recordA=tables.torre_radar.find(row=>row.task_id===themeA);
 assert.equal(recordA.temperature,'atencao');
 assert.equal(recordA.review_interval_days,30);
 assert.equal(recordA.notes,'Contexto atualizado em reunião');

 // Labels no detalhe: salva sem perder a label Radar.
 await page.getByRole('group',{name:'Labels'}).getByRole('button',{name:'Portal'}).click();
 await page.getByText('● Alterações não salvas').waitFor();
 await page.getByRole('button',{name:'Salvar',exact:true}).click();
 await page.getByText('Tema salvo.').waitFor();
 assert.deepEqual(labelsOf(themeA),[radarLabel,contracts]);

 // CA04: revisar grava a data e agenda a próxima; nenhuma tarefa nasce.
 const tasksBefore=tables.torre_tasks.length;
 await page.getByRole('button',{name:'Revisado',exact:true}).click();
 await page.getByText(/Próxima revisão em/).waitFor();
 assert.ok(recordA.last_reviewed_at);
 assert.equal(recordA.next_review_date,day(30));
 assert.equal(tables.torre_tasks.length,tasksBefore);

 // CA06: tarefa vinculada, sem herdar a etiqueta, tema continua no Radar.
 await page.getByRole('tab',{name:'Tarefas'}).click();
 await page.getByPlaceholder('O que precisa ser feito?').fill('Cobrar cronograma');
 await page.getByLabel('Vencimento da tarefa').fill(day(5));
 await page.getByRole('button',{name:'Criar tarefa',exact:true}).click();
 await page.getByRole('button',{name:/^Cobrar cronograma/}).waitFor();
 const created=tables.torre_tasks.find(row=>row.title==='Cobrar cronograma');
 assert.equal(created.radar_task_id,themeA);
 assert.equal(tables.torre_task_labels.some(row=>row.task_id===created.id),false);

 // CA13/CA14: vincular tarefa já existente muda só o vínculo; temas e tarefas ligadas não são oferecidos.
 const plainRow=tables.torre_tasks.find(row=>row.id===plain);
 const plainBefore=JSON.stringify({...plainRow,radar_task_id:null});
 await page.getByRole('button',{name:'Vincular tarefa existente'}).click();
 const picker=page.getByRole('group',{name:'Vincular tarefa existente'});
 await picker.getByRole('button',{name:/Enviar relatório/}).waitFor();
 assert.equal(await picker.getByRole('button',{name:/Orçamento 2027|Programa de integração|Cobrar cronograma/}).count(),0);
 await picker.getByLabel('Buscar tarefa para vincular').fill('relatorio');
 await picker.getByRole('button',{name:/Enviar relatório/}).click();
 await page.getByText('Tarefa vinculada ao tema.').waitFor();
 await page.getByRole('button',{name:/^Enviar relatório/}).first().waitFor();
 assert.equal(plainRow.radar_task_id,themeA);
 assert.equal(JSON.stringify({...plainRow,radar_task_id:null}),plainBefore);
 assert.equal(tables.torre_task_labels.some(row=>row.task_id===plain),false);
 await page.getByRole('button',{name:'Desvincular Enviar relatório'}).click();
 await page.getByText('Tarefa desvinculada.').waitFor();
 assert.equal(plainRow.radar_task_id,null);
 assert.equal(JSON.stringify(plainRow),plainBefore);

 // Janela ampliada: mostra tarefas e tema juntos e preserva o que não foi salvo.
 assert.equal(await notes.isVisible(),false,'o painel mostra uma aba por vez');
 await page.getByRole('tab',{name:/^Tarefas/}).press('ArrowRight');
 await notes.fill('Rascunho em andamento');
 await page.getByRole('button',{name:'Ampliar tema'}).click();
 const linked=page.getByRole('region',{name:'Tarefas vinculadas'});
 await linked.waitFor();
 assert.equal(await notes.inputValue(),'Rascunho em andamento');
 const box=await page.getByRole('dialog',{name:'Editar tema'}).boundingBox();
 assert.ok(box.width>1000&&Math.abs(box.x-(1440-box.x-box.width))<=2,'janela larga e centralizada');
 if(process.env.RADAR_SHOT_DIR)await page.screenshot({path:process.env.RADAR_SHOT_DIR+'/radar-ampliado.png'});

 // Concluir e reabrir sem sair do tema.
 await linked.getByLabel('Concluir Cobrar cronograma').click();
 await linked.getByText('“Cobrar cronograma” concluída.').waitFor();
 await linked.getByText('1 de 1 concluída').waitFor();
 assert.equal(created.status,'completed');
 await linked.getByRole('button',{name:/^Concluídas/}).click();
 await linked.getByLabel('Reabrir Cobrar cronograma').click();
 await linked.getByLabel('Concluir Cobrar cronograma').waitFor();
 assert.equal(created.status,'todo');

 // Abrir a tarefa por cima e voltar ao tema com o rascunho intacto.
 await linked.getByRole('button',{name:'Cobrar cronograma',exact:true}).click();
 await page.getByRole('dialog',{name:'Editar tarefa'}).waitFor();
 await page.getByRole('button',{name:'Fechar detalhes'}).click();
 assert.equal(await notes.inputValue(),'Rascunho em andamento');
 await notes.fill('Contexto atualizado em reunião');
 await page.getByRole('button',{name:'Voltar ao painel lateral'}).click();
 assert.equal(await linked.isVisible(),false);

 // CA11/CA12: "Novo tema" cria tudo de uma vez (RPC), sem prazo, e o tema aparece na lista.
 await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Por label'}).click();
 await page.getByRole('button',{name:'Novo tema em Contratos'}).click();
 const dialog=page.getByRole('dialog',{name:'Novo tema'});
 await dialog.waitFor();
 assert.equal(await dialog.getByRole('button',{name:'Contratos',pressed:true}).count(),1);
 await dialog.getByRole('button',{name:'Criar tema'}).click();
 await dialog.getByText('Informe um título para o tema.').waitFor();
 assert.equal(writes.some(w=>w.rpc==='torre_create_radar_theme'),false);
 await dialog.getByLabel('Título').fill('Mudança de escola');
 await dialog.getByLabel('Descrição').fill('Avaliar opções para 2027');
 await dialog.getByLabel('Anotações e contexto atual').fill('Visitas em fevereiro');
 await dialog.getByRole('group',{name:'Temperatura'}).getByRole('button',{name:'Crítico'}).click();
 await dialog.getByRole('group',{name:'Periodicidade da revisão'}).getByRole('button',{name:'7 dias'}).click();
 assert.equal(await dialog.getByLabel('Próxima revisão').inputValue(),day(7));
 await dialog.getByRole('group',{name:'Área'}).getByRole('button',{name:'Pessoal'}).click();
 await dialog.getByRole('button',{name:'Criar tema'}).click();
 await page.getByText('Mudança de escola').first().waitFor();
 const call=writes.find(w=>w.rpc==='torre_create_radar_theme').body;
 assert.deepEqual(call.p_fields,{title:'Mudança de escola',description:'Avaliar opções para 2027',area:'personal',label_ids:[contracts]});
 assert.deepEqual(call.p_radar,{temperature:'critico',review_interval_days:7,next_review_date:day(7),notes:'Visitas em fevereiro'});
 assert.equal('due_date' in call.p_fields,false);
 const newTheme=tables.torre_tasks.find(row=>row.title==='Mudança de escola');
 assert.equal(newTheme.due_date,null);
 assert.ok(tables.torre_task_labels.some(row=>row.task_id===newTheme.id&&row.label_id===radarLabel));
 assert.equal(tables.torre_radar.filter(row=>row.task_id===newTheme.id).length,1);
 // O detalhe do tema recém-criado abre direto, com os mesmos campos.
 await page.getByLabel('Anotações e contexto atual').waitFor();
 assert.equal(await page.getByLabel('Anotações e contexto atual').inputValue(),'Visitas em fevereiro');
 await page.keyboard.press('Escape');

 // Exportar: prévia, copiar, baixar e filtro por área.
 await context.grantPermissions(['clipboard-read','clipboard-write']);
 await page.getByRole('button',{name:'Exportar',exact:true}).click();
 const exportDialog=page.getByRole('dialog',{name:'Exportar temas'});
 await exportDialog.getByRole('button',{name:'Todas',exact:true}).click();
 const exported=await exportDialog.getByLabel('Texto exportado').inputValue();
 assert.match(exported,/## Orçamento 2027/);
 assert.match(exported,/### Atualizações no período/);
 await exportDialog.getByRole('button',{name:'Copiar'}).click();
 await exportDialog.getByText('Texto copiado.').waitFor();
 assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).replaceAll('\r\n','\n'),exported);
 const [file]=await Promise.all([page.waitForEvent('download'),exportDialog.getByRole('button',{name:'Baixar .md'}).click()]);
 assert.match(file.suggestedFilename(),/^radar-\d{4}-\d{2}-\d{2}\.md$/);
 if(process.env.RADAR_SHOT_DIR)await page.screenshot({path:process.env.RADAR_SHOT_DIR+'/radar-export.png'});
 await page.setViewportSize({width:390,height:844});
 // A janela desliza ao mudar de tamanho: espera assentar e confere que cabe na tela.
 await page.waitForFunction(()=>{const box=document.querySelector('[role=dialog]').getBoundingClientRect();return box.left>=0&&box.right<=window.innerWidth&&box.bottom<=window.innerHeight;},null,{timeout:5000});
 assert.equal(await exportDialog.evaluate(node=>node.scrollWidth<=node.clientWidth),true);
 if(process.env.RADAR_SHOT_DIR)await page.screenshot({path:process.env.RADAR_SHOT_DIR+'/radar-export-390.png'});
 await page.setViewportSize({width:1440,height:1000});
 await page.keyboard.press('Escape');
 await exportDialog.waitFor({state:'detached'});

 // Mobile: sem rolagem horizontal.
 await page.keyboard.press('Escape');
 await page.setViewportSize({width:390,height:844});
 await page.getByText('Orçamento 2027').waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 await page.screenshot({path:process.env.RADAR_SHOT_DIR?process.env.RADAR_SHOT_DIR+'/radar-390.png':undefined});
 // Detalhe no celular: ocupa a tela, sem botão de ampliar e sem conteúdo cortado, nas duas abas.
 await page.locator('[data-theme-row]').first().click();
 for(const name of [/^Tarefas/,/^Tema/]){
  await page.getByRole('tab',{name}).click();
  assert.equal(await page.locator('.rd-detail,.rd-pane').evaluateAll(list=>list.every(el=>el.scrollWidth<=el.clientWidth+1)),true);
 }
 assert.equal(await page.getByRole('button',{name:'Ampliar tema'}).isVisible(),false);
 await page.getByRole('button',{name:'Fechar tema'}).click();
 await page.setViewportSize({width:1440,height:1000});

 // Encerrar tema: arquiva a tarefa-tema e preserva o registro do Radar (RN14).
 await page.getByText('Orçamento 2027').click();
 await page.getByRole('button',{name:'Encerrar tema'}).click();
 await page.getByRole('button',{name:'Encerrar',exact:true}).click();
 await page.waitForFunction(()=>!document.body.innerText.includes('Orçamento 2027'));
 assert.ok(tables.torre_tasks.find(row=>row.id===themeB).archived_at);
 assert.ok(tables.torre_radar.some(row=>row.task_id===themeB));

 // CA01/CA07: o tema com prazo antigo não vira "atrasada" em Meu dia.
 await page.getByRole('button',{name:'Meu dia',exact:true}).click();
 await page.getByText('Enviar relatório').waitFor();
 assert.equal(await page.getByText('Programa de integração').count(),0);
 assert.equal(await page.getByText('Mudança de escola').count(),0);

 // Tema não é tarefa em nenhuma tela. Dados próprios, para não mexer nas contagens acima.
 tables.torre_tasks.push(
  task('30000000-0000-4000-8000-000000000004','Virar tema',{focus_date:day(0),reference_url:'https://exemplo.com/doc'}),
  task('30000000-0000-4000-8000-000000000005','Tema aguardando',{status:'waiting',waiting_for:'Ana',follow_up_date:day(3)}),
  task('30000000-0000-4000-8000-000000000006','Tema concluído',{status:'completed',completed_at:'2026-10-02T12:00:00Z'}),
  task('30000000-0000-4000-8000-000000000007','Tema com prazo hoje',{due_date:day(0)}),
 );
 tables.torre_task_labels.push(...['5','6','7'].map(end=>({user_id:uid,task_id:`30000000-0000-4000-8000-00000000000${end}`,label_id:radarLabel})));
 const records=tables.torre_radar.length;
 await page.reload();
 await page.getByRole('button',{name:'Radar',exact:true}).click();
 await page.getByText('Tema aguardando').waitFor();
 assert.equal(tables.torre_radar.length,records+2,'tema concluído não ganha registro novo');

 // Área do topo também filtra o Radar.
 await page.getByRole('button',{name:'Pessoal',exact:true}).click();
 await page.getByText('Tema aguardando').waitFor({state:'detached'});
 await page.getByRole('button',{name:'Todas as áreas',exact:true}).click();

 // Tema nunca é tarefa: fora de Tarefas; a label Radar leva ao Radar.
 await page.getByRole('button',{name:/^Tarefas/}).first().click();
 await page.getByRole('heading',{name:'Tarefas',exact:true}).waitFor();
 await page.getByText('Enviar relatório').waitFor();
 assert.equal(await page.getByText('Tema aguardando').count(),0);
 await page.getByRole('button',{name:'Agenda semanal',exact:true}).click();
 await page.getByRole('heading',{name:'Agenda semanal'}).waitFor();
 assert.equal(await page.getByText('Tema com prazo hoje').count(),0,'tema com prazo não entra na agenda');
 await page.getByRole('button',{name:'Radar',exact:true}).click();
 await page.getByRole('heading',{name:'Radar',exact:true}).waitFor();

 // Uma tarefa que recebe a label Radar abre como tema, fora do foco.
 await page.getByRole('button',{name:/^Tarefas/}).first().click();
 await page.getByRole('button',{name:'Editar Virar tema'}).click();
 await page.getByRole('dialog',{name:'Editar tarefa'}).getByRole('group',{name:'Labels'}).getByRole('button',{name:'Radar'}).click();
 await page.getByRole('button',{name:'Salvar alterações'}).click();
 const converted=page.getByRole('dialog',{name:'Editar tema'});
 await converted.waitFor();
 assert.equal(await page.getByRole('dialog',{name:'Editar tarefa'}).count(),0);
 assert.equal(await converted.getByLabel('Título',{exact:true}).inputValue(),'Virar tema');
 assert.equal(await converted.getByRole('button',{name:'Abrir como tarefa'}).count(),0);
 assert.equal(tables.torre_tasks.find(row=>row.title==='Virar tema').focus_date,null);
 assert.equal(await converted.getByLabel('Link de referência').inputValue(),'https://exemplo.com/doc');
 await converted.getByLabel('Link de referência').fill('exemplo');
 await converted.getByRole('button',{name:'Salvar',exact:true}).click();
 await converted.getByText(/O link precisa começar/).waitFor();
 await converted.getByLabel('Link de referência').fill('https://exemplo.com/novo');
 await converted.getByRole('button',{name:'Salvar',exact:true}).click();
 await converted.getByText('Tema salvo.').waitFor();
 assert.equal(tables.torre_tasks.find(row=>row.title==='Virar tema').reference_url,'https://exemplo.com/novo');
 await page.getByRole('button',{name:'Fechar tema'}).click();
 // Voltar ao Radar pelo menu não reabre o tema do link.
 await page.getByRole('button',{name:'Meu dia',exact:true}).click();
 await page.getByRole('button',{name:'Radar',exact:true}).click();
 await page.getByRole('heading',{name:'Radar',exact:true}).waitFor();
 assert.equal(await converted.count(),0);

 // Espera antiga aparece no tema e pode ser encerrada; tema concluído não conta como monitorado.
 await page.getByText('Tema aguardando').click();
 await page.getByText(/Aguardando retorno de Ana/).waitFor();
 await page.getByRole('button',{name:'Encerrar espera'}).click();
 await page.getByText(/Aguardando retorno de Ana/).waitFor({state:'detached'});
 assert.equal(tables.torre_tasks.find(row=>row.title==='Tema aguardando').status,'todo');
 await page.getByRole('button',{name:'Fechar tema'}).click();
 assert.equal(await page.getByText('Tema concluído').count(),0);

 assert.deepEqual(errors,[]);
 console.log('PASS: Radar lista temas, filtra, agrupa por label, edita o tema, revisa, cria tarefa vinculada, vincula tarefa existente, cria tema novo, encerra e mantém temas fora de Meu dia');
}finally{
 await browser.close();
 server?.kill();
}
