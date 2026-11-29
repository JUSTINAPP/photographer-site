'use client';
import { useActionState } from 'react';
import { addBrandAsset } from '@/app/admin/media/actions';
import { SubmitButton } from '@/components/ActionFeedback';
export default function BrandAssetForm(){const [state,action]=useActionState(addBrandAsset,{message:''});return <form action={action} className="growth-form"><label>Asset name<input name="name" required maxLength={150}/></label><label>Public HTTPS image or video address<input name="url" type="url" required/></label><label>Type<select name="kind"><option value="photo">Image</option><option value="video">Video</option></select></label><SubmitButton className="primary-button">Save brand asset</SubmitButton><p role="status">{state.message}</p></form>}
