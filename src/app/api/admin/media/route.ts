import { brandWorkspace } from '@/lib/brand-workspace';
export async function GET(){
 const {db,workspace}=await brandWorkspace();
 const assets=[];
 for(let offset=0;;offset+=1000){
  const {data,error}=await db.from('studio_media').select('id,name,kind,source_url').eq('workspace_id',workspace.id).order('name').order('id').range(offset,offset+999);
  if(error)return Response.json({error:'The media library could not be loaded.'},{status:503,headers:{'Cache-Control':'no-store'}});
  assets.push(...data);if(data.length<1000)break;
 }
 return Response.json({media:assets},{headers:{'Cache-Control':'private, no-store'}});
}

export async function POST(request:Request){
 const {db,workspace}=await brandWorkspace();
 const form=await request.formData();const file=form.get('file');
 if(!(file instanceof File)||!file.size||file.size>3*1024*1024)return Response.json({error:'Choose a JPEG, PNG or WebP image under 3 MB.'},{status:400});
 const sharp=(await import('sharp')).default;
 let image:Buffer;
 try{const input=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:40000000});const metadata=await input.metadata();if(!['jpeg','png','webp'].includes(metadata.format??''))throw Error('Unsupported image');image=await input.rotate().resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).jpeg({quality:88}).toBuffer();}catch{return Response.json({error:'This image could not be read. Choose a JPEG, PNG or WebP.'},{status:400});}
 const id=crypto.randomUUID();const path=workspace.id+'/brand/'+id+'.jpg';
 const upload=await db.storage.from('studio-originals').upload(path,image,{contentType:'image/jpeg',upsert:false});
 if(upload.error)return Response.json({error:'The image could not be uploaded. Please try again.'},{status:503});
 const source_url=new URL('/api/admin/media/'+id,request.url).href;
 const {error}=await db.from('studio_media').insert({id,workspace_id:workspace.id,name:file.name.slice(0,150)||'Brand image',kind:'photo',source_url});
 if(error){await db.storage.from('studio-originals').remove([path]);return Response.json({error:'The image could not be saved. Please try again.'},{status:503});}
 return Response.json({ok:true,media:{id,name:file.name.slice(0,150)||'Brand image',kind:'photo',source_url}},{headers:{'Cache-Control':'no-store'}});
}
