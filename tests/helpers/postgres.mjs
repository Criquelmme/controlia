import { PGlite } from '@electric-sql/pglite';
import { readdir, readFile } from 'node:fs/promises';
export const ownerA='11111111-1111-4111-8111-111111111111',ownerB='22222222-2222-4222-8222-222222222222';
export const blank={
  schemaVersion:2,
  settings:{businessName:'Mi tienda',taxId:'',phone:'',email:'',address:'',currency:'CLP',timezone:'America/Santiago'},
  categories:[],
  suppliers:[],
  stores:[],
  clients:[],
  variants:[],
  orders:[],
  supplies:[],
  movements:[],
  priceChanges:[],
  operations:[],
};
export async function createDatabase(){
  const db=new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $uid$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $uid$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    grant execute on function auth.uid() to authenticated;
    insert into auth.users values ('${ownerA}'),('${ownerB}');`);
  const dir=new URL('../../supabase/migrations/',import.meta.url);
  const files=(await readdir(dir)).filter(file=>file.endsWith('.sql')).sort();
  for(const file of files) await db.exec(await readFile(new URL(file,dir),'utf8'));
  return db;
}
export async function asRole(db,role,owner,sql,params=[]){
  if(!['anon','authenticated','service_role'].includes(role))throw new Error('Invalid test role');
  return db.transaction(async tx=>{
    await tx.exec(`set local role ${role}`);
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[owner||'']);
    return tx.query(sql,params);
  });
}
