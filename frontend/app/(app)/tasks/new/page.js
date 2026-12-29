import Pilot from '../../../Pilot.js';
import {api} from '../../../../lib/api.js';
import NewTaskFlow from './NewTaskFlow.js';
import { AwayBanner } from '../../../Away.js';
import { requireMe } from '../../../../lib/session.js';

export const metadata = { title: 'מטלה חדשה' };

export default async function NewTask() {
  const me=await requireMe();
  const [pilot,home]=await Promise.all([api('/pilot'),api('/household')]);
  const until=home.data.away?.[me.id];
  return (
    <>
      <h1>מטלה חדשה</h1>
      {until ? <AwayBanner until={until} /> : <>
        {pilot.ok&&<Pilot templates data={pilot.data}/>}
        <NewTaskFlow flags={pilot.data.options||{}} />
      </>}
    </>
  );
}
