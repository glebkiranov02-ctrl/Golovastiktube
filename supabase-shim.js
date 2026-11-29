// Подменяет claude.use('db' | 'user' | 'assets') на Supabase, остальной код приложения не меняется.
const sb=supabase.createClient(GT.url,GT.key);
let uid=null;
const authP=(async()=>{let {data}=await sb.auth.getSession();if(!data.session){data=(await sb.auth.signInAnonymously()).data}uid=data.session.user.id})();
const rid=()=>crypto.randomUUID().replace(/-/g,'');
const mkDoc=path=>({id:path.split('/')[1],path,
  async set(d){await authP;const {error}=await sb.from('docs').upsert({path,col:path.split('/')[0],data:d});if(error)throw error},
  async delete(){await authP;const {error}=await sb.from('docs').delete().eq('path',path);if(error)throw error}});
const mkCol=c=>({doc:id=>mkDoc(c+'/'+id),
  async add(d){const r=mkDoc(c+'/'+rid());await r.set(d);return r},
  onSnapshot(next,err){let on=true;
    const load=async()=>{const {data,error}=await sb.from('docs').select('data').eq('col',c);if(!on)return;if(error){err&&err(error);return}next({docs:data.map(r=>({data:()=>r.data}))})};
    const ch=sb.channel('c-'+c+rid()).on('postgres_changes',{event:'*',schema:'public',table:'docs'},load).subscribe();
    authP.then(load);
    return()=>{on=false;sb.removeChannel(ch)}}});
window.claude={async use(n){await authP;
  if(n==='db')return{doc:mkDoc,collection:mkCol};
  if(n==='user')return{id:async()=>uid};
  if(n==='assets')return{
    async upload(b){const id=rid()+'.'+((b.type.split('/')[1]||'mp4').replace(/[^a-z0-9]/gi,''));
      const {error}=await sb.storage.from('videos').upload(id,b,{contentType:b.type});if(error)throw error;
      return{id,url:sb.storage.from('videos').getPublicUrl(id).data.publicUrl}},
    async delete(id){await sb.storage.from('videos').remove([id])}};
  return null}};
