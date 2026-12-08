const http = require('node:http');
const requests=[];
const user={id:'00000000-0000-4000-8000-000000000001',email:'person@example.test',aud:'authenticated',role:'authenticated',email_confirmed_at:'2026-12-03T00:00:00Z',app_metadata:{provider:'email',providers:['email']},user_metadata:{},identities:[],created_at:'2026-12-03T00:00:00Z'};
function session() {
 const exp=Math.floor(Date.now()/1000)+3600;
 const token=[{alg:'HS256',typ:'JWT'},{sub:user.id,exp,aud:'authenticated'},'test-signature'].map((v,i)=>i===2?v:Buffer.from(JSON.stringify(v)).toString('base64url')).join('.');
 return {access_token:token,refresh_token:'synthetic-refresh-token',expires_in:3600,expires_at:exp,token_type:'bearer',user};
}
http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://fixture');
 const chunks=[];for await(const chunk of req)chunks.push(chunk);
 const body=req.body ?? (chunks.length?JSON.parse(Buffer.concat(chunks).toString()):{});
 const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','X-Supabase-Api-Version':'2024-01-01'});res.end(value===undefined?undefined:JSON.stringify(value));};
 if(url.pathname==='/test/requests')return send(200,requests);
 requests.push({method:req.method,path:url.pathname,grant:url.searchParams.get('grant_type'),hasAuthorization:!!req.headers.authorization,hasChallenge:typeof body.code_challenge==='string',hasVerifier:typeof body.code_verifier==='string',hasUserId:Object.hasOwn(body,'user_id'),hasPassword:typeof body.password==='string',redirect:url.searchParams.get('redirect_to'),schema:req.headers['content-profile']??req.headers['accept-profile'],fixtureIdentity:req.headers.authorization==='Bearer account-A-token'?'A':req.headers.authorization==='Bearer account-B-token'?'B':null,payload:url.pathname.startsWith('/rest/v1/')?body:undefined});
 if(url.pathname.startsWith('/rest/v1/')){
  const mode=req.headers['x-fixture-mode'];
  if(mode==='offline')return send(503,{code:'service_unavailable',message:'Fixture offline'});
  if(mode==='denied')return send(403,{code:'42501',message:'Fixture revoked'});
  const identity=req.headers.authorization==='Bearer account-A-token'?'A':req.headers.authorization==='Bearer account-B-token'?'B':null;
  if(!identity)return send(401,{code:'42501',message:'unauthenticated'});
  if((req.headers['content-profile']??req.headers['accept-profile'])!=='dailycards')return send(406,{code:'PGRST106'});
  const id=identity==='A'?user.id:'00000000-0000-4000-8000-000000000002';
  const area='00000000-0000-4000-8000-000000000010';
  const card='00000000-0000-4000-8000-000000000020';
  if(url.pathname.endsWith('/profiles'))return send(200,{id,relationship:'studies',locale:'pt-BR',country:'BR',timezone:'America/Sao_Paulo'});
  if(url.pathname.endsWith('/areas'))return send(200,[{id:area,slug:'software',name_key:'area.software',group_key:'technology'}]);
  if(url.pathname.endsWith('/area_countries'))return send(200,[{area_id:area,layer:'full'}]);
  if(url.pathname.endsWith('/user_areas'))return send(200,[{area_id:area,started_on:new Date().toISOString().slice(0,10),created_at:new Date().toISOString()}]);
  if(url.pathname.endsWith('/get_offline_bundle')){
   const now=new Date();const timezone='America/Sao_Paulo';
   const parts=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
   const part=t=>parts.find(p=>p.type===t).value;const today=`${part('year')}-${part('month')}-${part('day')}`;
   const shift=n=>{const d=new Date(today+'T12:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
   return send(200,{user_id:id,area_id:area,primary_area_id:area,timezone,locale:'pt-BR',country:'BR',today,generated_at:now.toISOString(),valid_until:shift(14)+'T03:00:00Z',premium_until:null,cards:Array.from({length:14},(_,i)=>({card_id:card,area_id:area,version:1,day:shift(i),type:'question',layer:'career',widget_text:'Pergunta da fixture',body:null,locked:true,question:{options:['A','B'],answer:1},source_url:'https://example.com',source_label:'Fonte',fact_date:null,community_updated:false,my_rating:null,favorited:false})),favorites:[]});
  }
  if(url.pathname.endsWith('/get_track')||url.pathname.endsWith('/list_favorites'))return send(200,[]);
  if(url.pathname.endsWith('/save_profile')||url.pathname.endsWith('/follow_area')||url.pathname.endsWith('/rate_card'))return send(204);
  if(url.pathname.endsWith('/toggle_favorite'))return body.p_card==='denied'?send(403,{code:'42501',message:'denied'}):send(200,true);
  if(url.pathname.endsWith('/report_card'))return send(200,card);
 }
 if(req.method==='POST'&&url.pathname==='/auth/v1/signup')return send(200,{...user,email_confirmed_at:null});
 if(req.method==='POST'&&url.pathname==='/auth/v1/resend')return send(200,{});
 if(req.method==='POST'&&url.pathname==='/auth/v1/recover')return send(200,{});
 if(req.method==='POST'&&url.pathname==='/auth/v1/token'){
  if(body.refresh_token==='offline-cache-refresh')return send(503,{code:'fixture_offline',msg:'Network unavailable'});
  if(body.email==='limited@example.test')return send(429,{code:'over_request_rate_limit',msg:'Too many requests'});
  if(body.password==='incorrect')return send(400,{code:'invalid_credentials',msg:'Invalid login credentials'});
  if(body.auth_code==='expired')return send(400,{code:'flow_state_expired',msg:'Expired flow'});
  return send(200,session());
 }
 if(req.method==='PUT'&&url.pathname==='/auth/v1/user')return send(200,user);
 if(req.method==='POST'&&url.pathname==='/auth/v1/logout')return send(204);
 if(req.method==='POST'&&url.pathname==='/api/account/delete')return send(204);
 return send(501,{code:'unmodelled_route'});
}).listen(process.env.PORT||4079);
