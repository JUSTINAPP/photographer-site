'use server';
import { revalidatePath } from 'next/cache';
import { brandWorkspace } from '@/lib/brand-workspace';
export async function addBrandAsset(_state:{message:string}, form:FormData){
 const {db,workspace}=await brandWorkspace();
 const name=String(form.get('name')??'').trim();const source_url=String(form.get('url')??'').trim();const kind=String(form.get('kind'));
 try{const url=new URL(source_url);if(url.protocol!=='https:'||url.username||url.password)throw Error();}catch{return {message:'Use a complete HTTPS image or video address.'};}
 if(!name||name.length>150||source_url.length>2048||!['photo','video'].includes(kind))return {message:'Add a name and choose an image or video.'};
 const {error}=await db.from('studio_media').upsert({workspace_id:workspace.id,name,source_url,kind},{onConflict:'workspace_id,source_url'});
 if(error)return {message:'The asset could not be saved.'};revalidatePath('/admin/media');revalidatePath('/admin/social','layout');return {message:'Brand asset saved.'};
}
