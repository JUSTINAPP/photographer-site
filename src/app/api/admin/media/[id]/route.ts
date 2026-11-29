import {brandWorkspace} from '@/lib/brand-workspace';
import {workspaceIdPattern} from '@/lib/studio-access';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const {db,workspace}=await brandWorkspace();const {id}=await params;
 if(!workspaceIdPattern.test(id))return new Response('Not found',{status:404});
 const {data,error}=await db.storage.from('studio-originals').download(workspace.id+'/brand/'+id+'.jpg');
 if(error||!data)return new Response('Not found',{status:404});
 return new Response(data,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
