'use client';
import {useActionState} from 'react';
import {addBrandEvent} from '@/app/admin/calendar/actions';
import {SubmitButton} from '@/components/ActionFeedback';
export default function BrandEventForm(){const [state,action]=useActionState(addBrandEvent,{message:''});return <form action={action} className="growth-form"><label>Milestone or launch<input name="title" maxLength={150} required/></label><label>Date<input name="day" type="date" required/></label><label>Notes<textarea name="notes" maxLength={3000}/></label><SubmitButton className="primary-button">Save milestone</SubmitButton><p role="status">{state.message}</p></form>}
