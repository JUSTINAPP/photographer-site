'use server';
import {brandWorkspace} from '@/lib/brand-workspace';
import {validDay} from '@/lib/studio-planner';
import {revalidatePath} from 'next/cache';
export async function addBrandEvent(_state:{message:string},form:FormData){const {db,workspace}=await brandWorkspace();const title=String(form.get('title')??'').trim();const day=String(form.get('day'));const notes=String(form.get('notes')??'').slice(0,3000);if(!title||title.length>150||!validDay(day))return {message:'Enter a title and valid date.'};const {error}=await db.from('studio_schedule').insert({workspace_id:workspace.id,kind:'event',title,day,category:'Other',status:'planned',notes});if(error)return {message:'The milestone could not be saved.'};revalidatePath('/admin/calendar');revalidatePath('/admin/social/whats-on');return {message:'Milestone saved.'};}
