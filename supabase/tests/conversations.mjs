import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import {PGlite} from '../../.db-validation/node_modules/@electric-sql/pglite/dist/index.js';
const source=await readFile(new URL('../functions/_shared/conversationModel.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
const {validateConversationExtraction:parse,weekAfter,validDate}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const text='Ana está sobrecarregada. Decidimos reduzir prioridades. Eu reviso amanhã. Ana envia a proposta até sexta.';
const action={title:'Receber proposta',owner:'other',person:'Ana',sourceText:'Ana envia a proposta até sexta.',dueDate:'2026-10-09',dueEvidence:'até sexta',followUpDate:null,followUpEvidence:null};
const output={checkIn:[{text:'Ana está sobrecarregada.',sourceText:'Ana está sobrecarregada.'}],decisions:[{text:'Reduzir prioridades.',sourceText:'Decidimos reduzir prioridades.'}],agreements:[action,{...action,title:'Revisar prioridades',owner:'me',person:null,sourceText:'Eu reviso amanhã.',dueDate:'2026-10-07',dueEvidence:'amanhã'}]};
const result=parse(output,text,'2026-10-06');
assert.equal(result.agreements[0].followUp,'2026-10-13');assert.equal(result.agreements[0].followUpSuggested,true);assert.equal(result.agreements[1].due,'2026-10-07');assert.equal(result.agreements[1].followUp,'');
assert.equal(weekAfter('2026-12-28'),'2027-01-04');assert.equal(validDate('2026-02-30'),false);
assert.equal(parse({checkIn:[],decisions:[],agreements:[]},text,'2026-10-06').agreements.length,0);
assert.throws(()=>parse({...output,agreements:[{...action,person:'Bruno'}]},text,'2026-10-06'));
assert.throws(()=>parse({...output,agreements:[{...action,dueEvidence:'amanhã'}]},text,'2026-10-06'));
assert.throws(()=>parse({...output,agreements:[action,action]},text,'2026-10-06'));
assert.equal(parse({...output,agreements:[{...action,person:null}]},text,'2026-10-06').agreements[0].owner,'unknown');
console.log('PASS: extração sem tarefas, referências, ambiguidade, prazo e acompanhamento distintos.');
const db=new PGlite();
const a='00000000-0000-0000-0000-000000000001',b='00000000-0000-0000-0000-000000000002',person='10000000-0000-0000-0000-000000000001',conversation='20000000-0000-0000-0000-000000000001';
await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon,service_role;grant execute on function auth.uid() to authenticated,anon,service_role;insert into auth.users values('${a}'),('${b}');`);
await db.exec(await readFile(new URL('../migrations/202610040001_torre.sql',import.meta.url),'utf8'));
await db.exec(await readFile(new URL('../migrations/20261007025947_conversation_mvp.sql',import.meta.url),'utf8'));
await db.exec(await readFile(new URL('../migrations/20261007035027_conversation_draft_delete.sql',import.meta.url),'utf8'));
await db.exec(`
 create schema storage;
 create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint);
 create table storage.objects(id uuid primary key, bucket_id text, name text);
 alter table storage.objects enable row level security;
 create schema vault;
 create table vault.secrets(id uuid primary key);
`);
await db.exec(await readFile(new URL('../schema/integrations.sql', import.meta.url), 'utf8'));
await db.exec(await readFile(new URL('../migrations/20261007231813_ai_global_default.sql', import.meta.url), 'utf8'));
await db.exec(await readFile(new URL('../migrations/20261008010000_capture_profiles_people.sql', import.meta.url), 'utf8'));
await db.exec(await readFile(new URL('../migrations/20261224191120_conversation_task_person.sql', import.meta.url), 'utf8'));
await db.exec(`set role authenticated;set request.jwt.claim.sub='${a}';insert into torre_people(id,name) values('${person}','Ana');`);
const content={raw_text:text,check_in:result.check_in,decisions:result.decisions,agreements:result.agreements};
const call=async(id,body,version,state,create,request=crypto.randomUUID())=>(await db.query('select torre_save_conversation($1,$2,$3,$4::jsonb,$5,$6,$7,$8) as r',[id,person,'2026-10-06',JSON.stringify(body),version,state,create,request])).rows[0].r;
let row=await call(conversation,content,0,'draft',false);assert.equal(row.version,1);assert.equal((await db.query('select count(*)::int n from torre_tasks')).rows[0].n,0);
const request=crypto.randomUUID();row=await call(conversation,content,1,'saved',true,request);assert.equal(row.version,2);assert.equal((await db.query('select count(*)::int n from torre_tasks')).rows[0].n,2);
const taskPeople = async () => (await db.query(
 'select task_id, person_id, name, role from torre_task_people order by name'
)).rows;
const anaLink = {task_id: row.agreements[0].taskId, person_id: person, name: 'Ana', role: 'waiting_for'};
assert.deepEqual(await taskPeople(), [anaLink]);
const repeated=await call(conversation,content,1,'saved',true,request);assert.equal(repeated.version,2);assert.equal((await db.query('select count(*)::int n from torre_tasks')).rows[0].n,2);
assert.deepEqual(await taskPeople(), [anaLink]);
await assert.rejects(call(conversation,content,1,'saved',true));
await assert.rejects(call(conversation,{...content,agreements:[]},2,'saved',false));
const edit={...content,agreements:row.agreements.map(x=>({...x,title:'Não sobrescrever tarefa'}))};row=await call(conversation,edit,2,'saved',true);assert.equal(row.agreements[0].title,'Receber proposta');
const other='20000000-0000-0000-0000-000000000002';const invalid={...content,agreements:[{...result.agreements[0],id:crypto.randomUUID()},{...result.agreements[0],id:crypto.randomUUID(),followUp:''}]};
await assert.rejects(call(other,invalid,0,'saved',true), /Informe responsável e acompanhamento/);assert.equal((await db.query('select count(*)::int n from torre_tasks')).rows[0].n,2);assert.equal((await db.query(`select count(*)::int n from torre_conversations where id='${other}'`)).rows[0].n,0);
assert.deepEqual(await taskPeople(), [anaLink]);
const empty={raw_text:'Check-in sem decisões.',check_in:'Tudo bem.',decisions:'',agreements:[]};await call(other,empty,0,'saved',false);
assert.equal((await db.query(`delete from torre_conversations where id='${other}' returning id`)).rows.length,0);
const draft='20000000-0000-0000-0000-000000000003';await call(draft,empty,0,'draft',false);
await db.exec(`set request.jwt.claim.sub='${b}'`);assert.equal((await db.query(`delete from torre_conversations where id='${draft}' returning id`)).rows.length,0);
await db.exec(`set request.jwt.claim.sub='${a}'`);assert.equal((await db.query(`delete from torre_conversations where id='${draft}' returning id`)).rows.length,1);
await db.exec(`set request.jwt.claim.sub='${b}'`);assert.equal((await db.query('select count(*)::int n from torre_conversations')).rows[0].n,0);assert.equal((await db.query('select count(*)::int n from torre_people')).rows[0].n,0);assert.equal((await db.query('select count(*)::int n from torre_conversation_tasks')).rows[0].n,0);await assert.rejects(call(other,empty,1,'saved',false));
assert.deepEqual(await taskPeople(), []);
const foreignPerson = crypto.randomUUID();
await db.query('insert into torre_people(id, name) values ($1, $2)', [foreignPerson, 'Caio']);
await db.exec(`set request.jwt.claim.sub='${a}'`);
const bruna = crypto.randomUUID();
await db.query('insert into torre_people(id, name) values ($1, $2)', [bruna, 'Bruna']);
const waiting = (name) => ({...result.agreements[0], id: crypto.randomUUID(), person: name});
const additional = await call(crypto.randomUUID(), {
 ...empty,
 agreements: [waiting('  bRUNA  '), waiting('Caio')],
}, 0, 'saved', true);
assert.deepEqual(await taskPeople(), [
 anaLink,
 {task_id: additional.agreements[0].taskId, person_id: bruna, name: 'Bruna', role: 'waiting_for'},
]);
const unregistered = await db.query(
 'select status, waiting_for, follow_up_date::text from torre_tasks where id = $1',
 [additional.agreements[1].taskId],
);
assert.deepEqual(unregistered.rows, [{
 status: 'waiting',
 waiting_for: 'Caio',
 follow_up_date: result.agreements[0].followUp,
}]);
const linkedDraft='20000000-0000-0000-0000-000000000004';await call(linkedDraft,{...empty,agreements:[{...result.agreements[1],id:crypto.randomUUID()}]},0,'draft',true);
assert.equal((await db.query(`delete from torre_conversations where id='${linkedDraft}' returning id`)).rows.length,0);
await db.exec('reset role;set role anon');await assert.rejects(db.query('select * from torre_conversations'));await assert.rejects(call(other,empty,1,'saved',false));
await db.close();console.log('PASS: vínculos por responsável, RLS, transação, idempotência, concorrência e exclusão de rascunhos.');
