import StudioTools from '@/components/StudioTools';
import { brandWorkspace } from '@/lib/brand-workspace';
import type { StudioRecord } from '@/lib/studio-records';
export default async function Page(){const {db,workspace}=await brandWorkspace();const {data,error}=await db.from('studio_records').select('*').eq('workspace_id',workspace.id).eq('archived',false).order('updated_at',{ascending:false}).limit(1000);if(error)throw Error('Brand marketing records could not be loaded.');return <><p className="eyebrow">Fresnel Studio · Brand marketing</p><StudioTools admin kind="newsletters" studioId={workspace.id} initialRecords={(data??[]) as StudioRecord[]}/></>;}
