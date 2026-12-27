import { appealTask } from './actions.js';

export default function Appeal({ id }) {
  return (
    <details className="appeal">
      <summary>ערעור על ההחלטה</summary>
      <form action={appealTask} className="decision">
        <input type="hidden" name="id" value={id} />
        <label htmlFor="appeal-note">מה כדאי לבדוק שוב? (לא חובה)</label>
        <textarea id="appeal-note" name="note" maxLength={200} aria-describedby="appeal-help" />
        <small id="appeal-help">הנימוק יופיע ביומן הבית. אפשר לערער פעם אחת על הביצוע.</small>
        <button>שליחה לבדיקה אנושית</button>
      </form>
    </details>
  );
}
