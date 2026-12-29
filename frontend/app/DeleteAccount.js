import { deleteAccount } from './actions.js';

// Shared by the settings and by the join screen, for someone who signed up and has no home.
export default function DeleteAccount({ home, last }) {
  return (
    <details className="confirm">
      <summary>מחיקת החשבון שלי</summary>
      <form action={deleteAccount}>
        <p>{home ? 'התמונות וההערות שלכם יימחקו, ובמקום השם יופיע "שותף לשעבר". מטלות שלקחתם יחזרו ללוח.' : 'אם השתתפתם בעבר בבית, התמונות וההערות שלכם יימחקו, ובמקום השם יופיע "שותף לשעבר".'} את פרטי ההתחברות, השם והמייל, צוות Domus ימחק בנפרד.</p>
        {home && <p>{last ? 'אין בבית עוד מישהו עם חשבון, ולכן כל הבית יימחק.' : 'אם אין בבית עוד מישהו עם חשבון, כל הבית יימחק.'}</p>}
        <p><strong>בטוחים? אי אפשר לבטל את המחיקה.</strong></p>
        <button className="secondary">כן, למחוק את החשבון</button>
      </form>
    </details>
  );
}
