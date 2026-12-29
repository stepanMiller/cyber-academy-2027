const base=Deno.env.get('SUPABASE_URL');
const issuer=base+'/functions/v1/academy';
const site='https://stepanmiller.github.io/cyber-academy-2027';
const origin=new URL(site).origin;
const publish=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default||Deno.env.get('SUPABASE_ANON_KEY');
const admin=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const resource=issuer+'/mcp',scope='academy.read';
const callback='https://chatgpt.com/connector_platform_oauth_redirect',client='cyber-academy-chatgpt';
const grants=['authorization_code','refresh_token'];
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, PUT, OPTIONS',
 'Access-Control-Allow-Headers':'Authorization, Content-Type, X-Academy, X-Academy-Profile',
 'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const json=(body,status=200,extra={})=>new Response(status===202?null:JSON.stringify(body),
 {status,headers:{...cors,'Content-Type':'application/json',...extra}});
const error=(name='invalid_request',status=400)=>json({error:name},status);
function fail(status){throw error('request_failed',status)}
const enc=new TextEncoder();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const hash=async s=>b64(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const idOK=x=>typeof x==='string'&&/^[\w-]{43}$/.test(x);
const stamp=async id=>{const key=await crypto.subtle.importKey('raw',enc.encode(admin),{name:'HMAC',hash:'SHA-256'},false,['sign']);return b64(await crypto.subtle.sign('HMAC',key,enc.encode('academy:client:'+id)))};
async function known(x){
 if(x===client)return true;
 if(!/^[\w-]{43}\.[\w-]{43}$/.test(x||''))return false;
 const [a,b]=x.split('.');return (await stamp(a))===b;
}
function fields(search){
 const o=Object.create(null);for(const [k,v] of search){if(k in o)fail(400);o[k]=v}return o;
}
async function body(req,form=false,max=32768){
 if(!(req.headers.get('content-type')||'').toLowerCase().startsWith(form?'application/x-www-form-urlencoded':'application/json'))fail(415);
 if(Number(req.headers.get('content-length'))>max)fail(413);
 const raw=await req.text();if(enc.encode(raw).length>max)fail(413);
 if(form)return fields(new URLSearchParams(raw));
 try{return JSON.parse(raw,(key,x)=>{if(['__proto__','constructor','prototype'].includes(key))throw Error();return x})}
 catch{fail(400)}
}
async function upstream(path,payload,jwt,privileged=false){
 const key=privileged?admin:publish;
 if(!key)fail(503);
 const headers={apikey:key,'Content-Type':'application/json'};
 if(jwt)headers['Authorization']='Bearer '+jwt;
 else if(key.startsWith('eyJ'))headers['Authorization']='Bearer '+key;
 const r=await fetch(base+path,{method:payload?'POST':'GET',headers,body:payload?JSON.stringify(payload):undefined,
  redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)fail(r.status===429?429:r.status>=500?502:path.startsWith('/auth/')?401:r.status===403?403:400);
 return r.status===204?null:r.json();
}
const oauth=(op,p)=>upstream('/rest/v1/rpc/academy_oauth',{op,p},null,true);
const read=(jwt,rpc,params={})=>upstream('/rest/v1/rpc/academy_'+rpc,params,jwt);
function profile(row){
 if(!row||!Number.isSafeInteger(row.revision)||row.revision<0)fail(502);
 return {revision:row.revision,state:row.state===null?null:parseCopy(JSON.stringify(row.state))};
}
function verify(q){
 return q&&q.redirect_uri===callback&&q.resource===resource&&q.response_type==='code'&&q.code_challenge_method==='S256'&&
  idOK(q.code_challenge)&&typeof q.state==='string'&&q.state.length>0&&q.state.length<=2048&&(!q.scope||q.scope===scope);
}
async function api(path,req,jwt){
 if(req.headers.get('x-academy')!=='1')fail(403);
 if(path==='login'||path==='refresh'){
  if(req.method!=='POST')fail(405);
  const b=await body(req);
  const login=path==='login';
  const params=login?{email:b.email,password:b.password}:{refresh_token:b.refresh_token};
  if(Object.values(params).some(x=>typeof x!=='string'||!x))fail(400);
  const t=await upstream('/auth/v1/token?grant_type='+(login?'password':'refresh_token'),params);
  if(!t.user?.id||!t.access_token||!t.refresh_token)fail(401);
  const data=login?profile(await read(t.access_token,'read')):{};
  return json({id:t.user.id,...data,access_token:t.access_token,refresh_token:t.refresh_token,expires:t.expires_at});
 }
 if(!jwt||!jwt.startsWith('eyJ'))fail(401);
 const user=await upstream('/auth/v1/user',null,jwt);
 if(!user?.id||user.is_anonymous)fail(401);
 const id=user.id,owner=req.headers.get('x-academy-profile');
 if(owner&&owner!==id)fail(403);
 const route=req.method+' '+path;
 if(route==='POST logout'){
  await upstream('/auth/v1/logout?scope=local',{},jwt);return json({ok:true});
 }
 if(route==='GET progress')return json({id,...profile(await read(jwt,'read'))});
 if(route==='POST consent'){
  const q=await body(req);
  if(!verify(q)||!(await known(q.client_id)))fail(400);
  const code=random();
  await oauth('approve',{owner:id,code:await hash(code),challenge:q.code_challenge,client:q.client_id});
  return json({code});
 }
 if(owner!==id)fail(403);
 if(route==='POST mcp/revoke')return json(await oauth('revoke_all',{owner:id}));
 if(route==='GET backups')return json(await read(jwt,'backups'));
 if(/^GET backups\/\d{1,15}$/.test(route)){
  const item=await read(jwt,'backup',{p_revision:Number(path.slice(8))});
  if(!item)fail(404);return json(item);
 }
 if(route==='PUT progress'){
  const b=await body(req,false,1800512);
  if(b.id!==id)fail(403);
  if(!Number.isSafeInteger(b.revision)||b.revision<0)fail(400);
  try{parseCopy(JSON.stringify(b.state));if(b.source!==undefined)parseCopy(JSON.stringify(b.source))}catch{fail(400)}
  if(b.revision){
   const current=profile(await read(jwt,'read'));
   if(current.revision!==b.revision||!AcademyYear.retains(current.state,b.state))fail(409);
  }
  if(b.source&&!AcademyYear.retains(b.source,b.state))fail(409);
  const result=await read(jwt,'write',{p_revision:b.revision,p_state:b.state,p_source:b.source??null});
  if(result.conflict)fail(409);return json(result);
 }
 fail(404);
}
async function handler(req){
 const url=new URL(req.url),path=url.pathname.replace(/^\/(?:functions\/v1\/)?academy\/?/,'');
 const browser=req.headers.get('origin');
 if(browser&&browser!==origin)return error('invalid_origin',403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 const bearer=/^Bearer ([A-Za-z0-9._~-]+)$/i.exec(req.headers.get('authorization')||'')?.[1];
 if(path.startsWith('api/'))return api(path.slice(4),req,bearer);
 if(path==='mcp'){
  const denied=()=>json({error:'invalid_token'},401,{'WWW-Authenticate':'Bearer resource_metadata="'+issuer+'/.well-known/oauth-protected-resource", scope="'+scope+'"'});
  if(!idOK(bearer))return denied();
  if(req.method!=='POST')return json({},405,{Allow:'POST'});
  const message=await body(req,false,65536);
  const row=await oauth('read',{access:await hash(bearer),method:message?.method});
  if(row.denied)return denied();
  const r=validateHeaders(message,req.headers)??await dispatch(message,async()=>profile(row));
  return json(r,httpStatus(message,r));
 }
 const route=req.method+' '+path;
 if(route==='GET .well-known/oauth-protected-resource'||route==='GET .well-known/oauth-protected-resource/mcp')
  return json({resource,authorization_servers:[issuer],scopes_supported:[scope],bearer_methods_supported:['header']});
 if(route==='GET .well-known/openid-configuration'||route==='GET .well-known/oauth-authorization-server')
  return json({issuer,authorization_endpoint:issuer+'/authorize',token_endpoint:issuer+'/token',
   revocation_endpoint:issuer+'/revoke',registration_endpoint:issuer+'/register',response_types_supported:['code'],
   grant_types_supported:grants,scopes_supported:[scope],authorization_response_iss_parameter_supported:true,
   code_challenge_methods_supported:['S256'],token_endpoint_auth_methods_supported:['none'],revocation_endpoint_auth_methods_supported:['none']});
 if(route==='POST register'){
  const r=await body(req);
  if(!Array.isArray(r.redirect_uris)||r.redirect_uris.length!==1||r.redirect_uris[0]!==callback||
     (r.scope&&r.scope!==scope)||(r.token_endpoint_auth_method&&r.token_endpoint_auth_method!=='none'))return error('invalid_client_metadata');
  const id=random();
  return json({client_id:id+'.'+await stamp(id),redirect_uris:[callback],client_name:'ChatGPT',
   token_endpoint_auth_method:'none',grant_types:grants,response_types:['code'],scope},201);
 }
 if(route==='GET authorize'){
  const q=fields(url.searchParams);
  if(q.redirect_uri!==callback||!(await known(q.client_id)))return error();
  const dest=verify(q)?site+'/authorize.html#'+url.searchParams.toString():
    callback+'?'+new URLSearchParams({error:'invalid_request',state:q.state||'',iss:issuer});
  return new Response(null,{status:302,headers:{...cors,Location:dest}});
 }
 if(route==='POST token'||route==='POST revoke'){
  const f=await body(req,true);
  if(!await known(f.client_id)||f.client_secret||bearer)return error('invalid_client');
  if(route==='POST revoke'){
   if(!idOK(f.token))return error();
   await oauth('revoke',{client:f.client_id,token:await hash(f.token)});return json({});
  }
  if(f.resource!==resource)return error('invalid_target');
  if(f.scope&&f.scope!==scope)return error('invalid_scope');
  const initial=f.grant_type==='authorization_code';
  if(!grants.includes(f.grant_type))return error('unsupported_grant_type');
  if(initial&&(f.redirect_uri!==callback||!/^[\w.~\-]{43,128}$/.test(f.code_verifier||'')))return error('invalid_grant');
  const old=initial?f.code:f.refresh_token;
  if(!idOK(old))return error('invalid_grant');
  const access=random(),refresh=random();
  const result=await oauth(initial?'exchange':'refresh',{client:f.client_id,old:await hash(old),
   challenge:initial?await hash(f.code_verifier):null,access:await hash(access),refresh:await hash(refresh)});
  if(result.denied)return error('invalid_grant');
  return json({access_token:access,refresh_token:refresh,token_type:'Bearer',scope,expires_in:result.seconds});
 }
 return error('not_found',404);
}
Deno.serve(async req=>{
 try{return await handler(req)}
 catch(e){return e instanceof Response?e:error('server_error',500)}
});
