import { disputeTask } from './actions.js';

// Another look at a chore that was already completed. The wording stays about the chore, not the person.
export default function Dispute({ id, title }) {
  return (
    <details className="appeal">
      <summary aria-label={`ערעור על הביצוע: ${title}`}>ערעור על הביצוע</summary>
      <form action={disputeTask} className="decision">
        <input type="hidden" name="id" value={id} />
        <label htmlFor={`dispute-${id}`}>מה כדאי לבדוק שוב?</label>
        <textarea id={`dispute-${id}`} name="note" maxLength={200} required aria-describedby={`dispute-help-${id}`} />
        <small id={`dispute-help-${id}`}>הנימוק יופיע ביומן הבית. הנקודות נשארות עד שמתקבלת החלטה, ואפשר לערער פעם אחת על כל מטלה.</small>
        <button>שליחה לבדיקה</button>
      </form>
    </details>
  );
}
