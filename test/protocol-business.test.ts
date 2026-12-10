import {expect,test} from 'bun:test';
import {Database} from 'bun:sqlite';
import {mkdtemp,rm,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import commands,{prepareMemeRequest} from '../lotus.ts';
import {generateMemeReply,fetchAvatar,type FallbackContext} from '../generate-reply.ts';
import {publishMemeProvider,catalogPolicy,type LocalMemeProvider} from '../catalog-policy.ts';
import {handleCatalogUpdate} from '../catalog-update.ts';
import {nativeCatalogTable} from '../catalog-file.ts';
import {memeActor} from '../context-identity.ts';
import {handleMemeSettings,isMemeOwner,isMemeMaintainer} from '../settings.ts';
import {issueScopedBusinessIdentity} from '../../../lib/scoped-business-identity.ts';
import {protocolConversationKey,type ProtocolIncomingMessage} from '../../../lib/adapters/optional-protocol.ts';
const png=Uint8Array.fromBase64('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');
function context():FallbackContext {
 const protocolMessage:ProtocolIncomingMessage={scope:{adapter:'qqbot',instance:'test',account:'app'},actor:'opaque-user',messageId:'m1',conversation:{kind:'channel',id:'channel',parentId:'guild'},parts:[{type:'text',text:'#合成图'}]};
 return {protocolMessage,message_type:'group',isMaster:false,isBotMaster:()=>false,message:[{type:'image',file:png}]};
}
async function fixture(run:(root:string,provider:LocalMemeProvider,rendered:FormData[])=>Promise<void>){
 const root=await mkdtemp(join(tmpdir(),'meme-protocol-'));
 const old={LOTUS_MEME_CONFIG_DIR:Bun.env.LOTUS_MEME_CONFIG_DIR,LOTUS_MEME_DB:Bun.env.LOTUS_MEME_DB};
 const rendered:FormData[]=[];let withdraw:()=>void=()=>{};
 try{
  Bun.env.LOTUS_MEME_CONFIG_DIR=root;Bun.env.LOTUS_MEME_DB=join(root,'catalog.db');
  await writeFile(join(root,'stat.yaml'),'enable: false\n');
  const db=new Database(Bun.env.LOTUS_MEME_DB);
  db.exec(`CREATE TABLE ${nativeCatalogTable}(key TEXT PRIMARY KEY,keyWords TEXT,min_images INTEGER,max_images INTEGER,min_texts INTEGER,max_texts INTEGER,params TEXT,defText TEXT,tags TEXT,info TEXT);CREATE TABLE preset(name TEXT PRIMARY KEY,key TEXT,arg_name TEXT,arg_value TEXT);CREATE TABLE lotus_catalog_provider(id INTEGER PRIMARY KEY,identity TEXT);`);
  db.run('INSERT INTO lotus_catalog_provider VALUES(1,?)',['lotus-skia:protocol-fixture']);
  for(const [key,word,min,max,minTexts,maxTexts] of [['image_demo','合成图',1,1,0,0],['text_demo','合成字',0,0,1,1]] as const)
   db.run(`INSERT INTO ${nativeCatalogTable} VALUES(?,?,?,?,?,?,?,?,?,?)`,[key,JSON.stringify([word]),min,max,minTexts,maxTexts,JSON.stringify({min_images:min,max_images:max,min_texts:minTexts,max_texts:maxTexts}),'[]','[]','{}']);
  db.close();
  const provider:LocalMemeProvider={catalogIdentity:'lotus-skia:protocol-fixture',timeout:1000,async keys(){return ['image_demo','text_demo'];},async info(){throw Error('fixture catalog already initialized');},async generate(_key,body){rendered.push(body);return png;},async preview(){return png;}};
  withdraw=publishMemeProvider(provider);
  await run(root,provider,rendered);
 }finally{withdraw();for(const [key,value] of Object.entries(old)){if(value===undefined)delete Bun.env[key];else Bun.env[key]=value;}await rm(root,{recursive:true,force:true});}
}

test('QQBot public meme explicit image/text generation crosses both fallback gates and preserves access lists',()=>fixture(async(root,_provider,rendered)=>{
 const ctx=context(),actor=memeActor(ctx)!;
 expect(typeof actor).toBe('string');expect(ctx.user_id).toBeUndefined();
 expect(await commands.fallback('#合成图',ctx)).toEqual({type:'image',file:png});
 expect(rendered[0]?.getAll('images')).toHaveLength(1);
 expect(await commands.fallback('#合成字 hello',{...ctx,message:[]})).toEqual({type:'image',file:png});
 expect(rendered[1]?.getAll('texts')).toEqual(['hello']);
 await writeFile(join(root,'access.yaml'),'enable: true\nmode: 0\nuserWhiteList: [42]\n');
 expect(catalogPolicy(actor,true).allowed).toBe(false);
 expect(await commands.fallback('#合成图',ctx)).toBeUndefined();expect(rendered).toHaveLength(2);
 await writeFile(join(root,'access.yaml'),Bun.YAML.stringify({enable:true,mode:0,userWhiteList:[actor]}));
 expect(await commands.fallback('#合成图',ctx)).toEqual({type:'image',file:png});
 await writeFile(join(root,'access.yaml'),Bun.YAML.stringify({enable:true,mode:1,userBlackList:[actor]}));
 expect(await commands.fallback('#合成图',ctx)).toBeUndefined();expect(rendered).toHaveLength(3);
}));

test('QQBot quote images use protocol media reader and missing avatars never call QQ avatar service',()=>fixture(async(_root,provider,rendered)=>{
 const originalFetch=globalThis.fetch;const fetched:string[]=[];
 globalThis.fetch=(async(url:URL|RequestInfo)=>{fetched.push(String(url));throw Error('unexpected network');}) as unknown as typeof fetch;
 try{
  const ctx={...context(),reply_id:'opaque-reply',message:[],lookupMediaReply:async()=>({message:[{type:'image',file:png}]}),lookupReply:async()=>{throw Error('legacy reader must not run');}};
  expect(await generateMemeReply(ctx,input=>prepareMemeRequest('#合成图',input),provider)).toEqual({type:'image',file:png});
  expect(rendered).toHaveLength(1);
  const missing=await generateMemeReply({...context(),message:[{type:'at',qq:'12345'}]},input=>prepareMemeRequest('#合成图',input),provider);
  expect(typeof missing).toBe('string');expect(missing).toContain('图片');expect(rendered).toHaveLength(1);
  expect(await fetchAvatar(String(memeActor(context())))).toBeUndefined();expect(fetched).toEqual([]);
 }finally{globalThis.fetch=originalFetch;}
}));

test('QQBot authenticated permissions and revocation enforce generation/settings/maintenance boundaries',()=>fixture(async(root,provider,rendered)=>{
 const base=context(),current={value:true};
 const cap=(permissions:readonly ('game-settings'|'host-maintenance')[]=[])=>issueScopedBusinessIdentity({realmKey:'b'.repeat(64),principal:'a'.repeat(64),storageOwnerKey:'qqbot_'+'a'.repeat(64),conversationKey:protocolConversationKey(base.protocolMessage!),authRevision:'fixture',protocolActor:base.protocolMessage!.actor,dataRoot:root,store:{} as never,current:()=>current.value,signal:new AbortController().signal,permissions});
 const denied={...base,profileOwner:cap(),isMaster:true};
 expect(isMemeOwner(denied)).toBe(false);expect(isMemeMaintainer(denied)).toBe(false);
 const allowed={...base,profileOwner:cap(['game-settings'])};
 expect(isMemeOwner(allowed)).toBe(true);expect(isMemeMaintainer(allowed)).toBe(false);
 expect(handleMemeSettings('#表情设置 强制触发开启',allowed)).toBe('强制触发：开启');
 expect((Bun.YAML.parse(await readFile(join(root,'meme.yaml'),'utf8')) as any).forceSharp).toBe(true);
 expect(isMemeMaintainer({...base,profileOwner:cap(['host-maintenance'])})).toBe(true);
 expect(isMemeOwner({...allowed,isDelegated:true})).toBe(false);
 expect(memeActor({...base,profileOwner:{} as never,user_id:42})).toBeUndefined();
 expect(memeActor({...allowed,protocolMessage:{...base.protocolMessage!,conversation:{kind:'private',id:'other'}}})).toBeUndefined();
 const crossActor={...allowed,user_id:42,isMaster:true,protocolMessage:{...base.protocolMessage!,actor:'different-actor'}};
 expect(memeActor(crossActor)).toBeUndefined();expect(isMemeOwner(crossActor)).toBe(false);expect(isMemeMaintainer(crossActor)).toBe(false);
 expect(await commands.fallback('#合成图',crossActor)).toBeUndefined();
 expect(await generateMemeReply(crossActor,input=>prepareMemeRequest('#合成图',input),provider)).toBeUndefined();
 expect(rendered).toEqual([]);
 const result=await generateMemeReply(allowed,async(input)=>{const prepared=await prepareMemeRequest('#合成图',input);current.value=false;return prepared;},provider);
 expect(result).toBeUndefined();expect(rendered).toEqual([]);
 current.value=true;
 const original=await readFile(join(root,'catalog.db'));
 const unpublish=publishMemeProvider({...provider,async keys(){current.value=false;return ['image_demo','text_demo'];}});
 try{
  await handleCatalogUpdate('#表情强制更新资源',{...base,profileOwner:cap(['host-maintenance'])});
  expect(await readFile(join(root,'catalog.db'))).toEqual(original);
 }finally{unpublish();}
}));

test('QQBot official avatar hooks receive self or trusted raw actors, never business hashes or typed IDs',()=>fixture(async(_root,provider,rendered)=>{
 const requests:(string|undefined)[]=[];
 const base=context();
 const avatar=async(actor?:string)=>{requests.push(actor);return png;};
 expect(await generateMemeReply({...base,message:[],protocolAvatar:avatar},input=>prepareMemeRequest('#合成图',input),provider)).toEqual({type:'image',file:png});
 expect(requests).toEqual([undefined]);
 requests.length=0;
 const mentioned={...base,message:[],protocolAvatar:avatar,protocolMessage:{...base.protocolMessage!,parts:[{type:'mention' as const,id:'raw-platform-actor'}]}};
 expect(await generateMemeReply(mentioned,input=>prepareMemeRequest('#合成图',input),provider)).toEqual({type:'image',file:png});
 expect(requests).toContain('raw-platform-actor');expect(requests.every(id=>id===undefined||id==='raw-platform-actor')).toBe(true);
 requests.length=0;
 await generateMemeReply({...base,message:[],protocolAvatar:avatar},input=>prepareMemeRequest('#合成图 @12345',input),provider);
 expect(requests).toEqual([undefined]);
 expect(rendered).toHaveLength(3);
}));

test('QQBot protocol quotes preserve raw actor and byte images, with avatar fallback only through official capability',()=>fixture(async(_root,provider,rendered)=>{
 const base=context(),requests:(string|undefined)[]=[];
 const quoted={...base,message:[],protocolMessage:{...base.protocolMessage!,replyTo:'raw-message-id'},protocolAvatar:async(actor?:string)=>{requests.push(actor);return png;},protocolQuote:async()=>({actor:'quoted-raw-actor',actorProfile:{username:'Quoted user'},messageId:'raw-message-id',message:[{type:'image',file:png}]})};
 expect(await generateMemeReply(quoted,input=>prepareMemeRequest('#合成图',input),provider)).toEqual({type:'image',file:png});
 expect(requests).toEqual([]);
 expect(await generateMemeReply({...quoted,protocolQuote:async()=>({actor:'quoted-raw-actor',messageId:'raw-message-id',message:[]})},input=>prepareMemeRequest('#合成图',input),provider)).toEqual({type:'image',file:png});
 expect(requests).toEqual(['quoted-raw-actor']);expect(rendered).toHaveLength(2);
 const abort=new AbortController();
 const stale=await generateMemeReply({...base,message:[],calculationSignal:abort.signal,protocolAvatar:async()=>{abort.abort();return png;}},input=>prepareMemeRequest('#合成图',input),provider);
 expect(stale).toBeUndefined();expect(rendered).toHaveLength(2);
}));

test('QQBot real protocol_id ingress downloads only through the controlled dispatcher reader before meme generation',()=>fixture(async(_root,_provider,rendered)=>{
 const {CommandRegistry}=await import('../../../lib/commands.ts');
 const {createOptionalProtocolDispatcher}=await import('../../../lib/adapters/optional-protocol-dispatch.ts');
 let downloads=0,failSecond=false;const sent:unknown[]=[];
 const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(){downloads++;return new Response(png,{headers:{'content-type':'image/png'}});}});
 try{
  const base=context().protocolMessage!,input={...base,parts:[{type:'text' as const,text:'#合成图'},{type:'image' as const,id:'actual-provider-reference'}]};
  const dispatch=createOptionalProtocolDispatcher(new CommandRegistry(),()=>true,{
   readAttachment:async(message,part,signal)=>{expect(message.parts.includes(part)).toBe(true);expect(part.id).toBe('actual-provider-reference');if(failSecond)return;return new Uint8Array(await(await fetch(`http://127.0.0.1:${server.port}/controlled`,{signal})).arrayBuffer());},
   business:async(_message,event)=>{
    expect(event.user_id).toBeUndefined();
    expect(event.message).toContainEqual({type:'image',protocol_id:'actual-provider-reference',name:undefined});
    const output=await commands.fallback('#合成图',{...event,isBotMaster:()=>false} as unknown as FallbackContext);
    if(output)await event.reply(output as never);return true;
   },
  });
  const life=new AbortController();
  await dispatch(input,life.signal,async(parts)=>{sent.push(parts);return{status:'accepted',messageId:'receipt'};});
  expect(downloads).toBe(1);expect(rendered).toHaveLength(1);expect(rendered[0]?.getAll('images')).toHaveLength(1);
  failSecond=true;
  await dispatch({...input,messageId:'new'},life.signal,async(parts)=>{sent.push(parts);return{status:'accepted',messageId:'receipt2'};});
  expect(rendered).toHaveLength(1);expect(JSON.stringify(sent.at(-1))).toContain('图片');
  life.abort();
 }finally{server.stop(true);}
}));

test('QQBot ingress rejects missing, partial, invalid and excessive image reads before provider generation',()=>fixture(async(_root,provider,rendered)=>{
 const base=context(),raw=base.protocolMessage!;
 const make=(count:number)=>({...base,message:Array.from({length:count},(_,i)=>({type:'image',protocol_id:`ref-${i}`})),protocolMessage:{...raw,parts:Array.from({length:count},(_,i)=>({type:'image' as const,id:`ref-${i}`}))}});
 for(const bytes of [[png], [png,undefined], [png,Uint8Array.of(1)], 'too-many'] as const){
  const reply=await generateMemeReply({...make(2),readCharacterGalleryImages:async()=>bytes},input=>prepareMemeRequest('#合成图',input),provider);
  expect(typeof reply).toBe('string');expect(reply).toContain('图片');
 }
 let called=0;
 await generateMemeReply({...make(6),readCharacterGalleryImages:async()=>{called++;return[];}},input=>prepareMemeRequest('#合成图',input),provider);
 expect(called).toBe(0);expect(rendered).toEqual([]);
 const abort=new AbortController();
 expect(await generateMemeReply({...make(1),calculationSignal:abort.signal,readCharacterGalleryImages:async()=>{abort.abort();return[png];}},input=>prepareMemeRequest('#合成图',input),provider)).toBeUndefined();
 expect(rendered).toEqual([]);
}));
