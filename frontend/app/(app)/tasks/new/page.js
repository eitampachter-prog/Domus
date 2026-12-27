import Pilot from '../../../Pilot.js';
import {api} from '../../../../lib/api.js';
import NewTaskFlow from './NewTaskFlow.js';

export const metadata = { title: 'מטלה חדשה' };

export default async function NewTask() {
  const pilot=await api('/pilot');
  return (
    <>
      <h1>מטלה חדשה</h1>
      {pilot.ok&&<Pilot templates data={pilot.data}/>}
      <NewTaskFlow flags={pilot.data.options||{}} />
    </>
  );
}
