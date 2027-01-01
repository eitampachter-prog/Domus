export const CATEGORIES = { cleaning: 'ניקיון', shopping: 'קניות', bills: 'חשבונות', maintenance: 'תחזוקה', other: 'אחר' };
export const COMPLEXITY = { low: 'נמוכה', medium: 'בינונית', high: 'גבוהה' };
export const LEVELS = ['low', 'medium', 'high'];

// Every status has an icon and text, never color alone.
export const STATUS = {
  open: ['open', 'פתוחה', 'open'],
  claimed: ['user', 'נלקחה', 'claimed'],
  pending_verification: ['hourglass', 'ממתינה לאימות', 'claimed'],
  needs_review: ['search', 'בבדיקה נוספת', 'claimed'],
  completed: ['done', 'הושלמה', 'completed'],
  rejected: ['return', 'לא אושרה', 'rejected'],
  cancelled: ['cross', 'בוטלה', 'completed'],
};

export const MESSAGES = {
  voted: 'ההצבעה נשמרה',
  away_on: 'מצב חופשה הופעל. מטלות שלקחת חזרו ללוח',
  away_off: 'טוב לראות אותך שוב! הפעילות שלך חזרה',
  away_failed: 'לא הצלחנו לעדכן. יש לבדוק שהתאריך הוא מהיום והלאה',
  updated: 'השותפות במטלה עודכנה',
  published: 'המטלה פורסמה',
  claimed: 'לקחת את המטלה',
  released: 'המטלה חזרה ללוח',
  cancelled: 'המטלה בוטלה',
  appealed: 'ביקשת בדיקה נוספת. שותף אחר יכריע בה',
  reviewed: 'ההחלטה נשמרה',
  action_unconfirmed: 'לא התקבל אישור לפעולה. כדאי לבדוק את מצב המטלה לפני שמנסים שוב.',
  noted: 'ההערה נשמרה',
  note_failed: 'לא הצלחנו לשמור את ההערה. אפשר לנסות שוב.',
  taken: 'המטלה כבר נלקחה על ידי שותף אחר, או שאי אפשר לקחת אותה',
  failed: 'הפעולה לא בוצעה. ייתכן שמישהו כבר טיפל במטלה',
  renamed: 'השם עודכן',
  rotated: 'קוד ההזמנה הוחלף',
  invalid: 'חסרים פרטים',
  leave_failed: 'העזיבה לא הושלמה, ולא יצאת מהבית. אפשר לנסות שוב.',
  delete_home_failed: 'המחיקה לא הושלמה, והדירה עדיין קיימת. אפשר לנסות שוב.',
  delete_failed: 'המחיקה לא הושלמה, ושום דבר לא נמחק. אפשר לנסות שוב.',
  photo_deleted: 'התמונה נמחקה. הנקודות וההיסטוריה של המטלה נשארו',
  photo_in_use: 'אי אפשר למחוק עכשיו. התמונה עדיין משמשת מטלה פתוחה או בבדיקה',
  tip_saved: 'הטיפ נשמר במדריך',
  tip_deleted: 'הטיפ נמחק',
  tip_full: 'במדריך כבר יש 100 טיפים. אפשר לערוך טיפ קיים או למחוק אחד ישן',
  tip_failed: 'השינוי לא נשמר. ייתכן ששותף אחר כבר מחק את הטיפ',
};

// Neutral wording: events describe what happened, never who was right or wrong.
export function eventText(e) {
  const who = e.member_name ?? 'שותף';
  const task = e.task_title ? ` "${e.task_title}"` : '';
  switch (e.type) {
    case 'away': return `${who} יצא/ה לחופשה`;
    case 'back': return `${who} חזר/ה מהחופשה`;
    case 'left_home': return `${who} עזב/ה את הבית`;
    case 'became_admin': return `${who} מנהל/ת את הבית מעכשיו`;
    case 'voted': return `${who} הצביע/ה על הניקוד${task}`;
    case 'shared': return `${who} עדכן/ה את אפשרות ההצטרפות${task}`;
    case 'joined_task': return `${who} הצטרף/ה לביצוע${task}`;
    case 'left_task': return `${who} עזב/ה את הביצוע המשותף${task}`;
    case 'swapped': return `${who} קיבל/ה אחריות בהחלפה${task}`;
    case 'swap_offer': return `${who} הציע/ה החלפה${task}`;
    case 'published': return `${who} פרסם/ה את המטלה${task}`;
    case 'claimed': return `${who} לקח/ה את המטלה${task}`;
    case 'released': return `${who} החזיר/ה את המטלה${task} ללוח`;
    case 'cancelled': return `${who} ביטל/ה את המטלה${task}`;
    case 'submitted': return `${who} הגיש/ה תמונה אחרי הביצוע${task ? ` למטלה${task}` : ''}`;
    case 'retake': return `נדרשת תמונה נוספת${task ? ` במטלה${task}` : ''}`;
    case 'rejected': return `הבדיקה לא אישרה את הביצוע${task ? ` של${task}` : ''}`;
    case 'needs_review': return `המטלה${task} ממתינה לבדיקה אנושית`;
    case 'appealed': return `${who} ביקש/ה בדיקה נוספת${task ? ` על${task}` : ''}`;
    case 'arbiter_assigned': return `${who} נבחר/ה לבורר${task ? ` במטלה${task}` : ''}`;
    case 'review_approved': return `${who} אישר/ה בבדיקה את המטלה${task}`;
    case 'review_rejected': return `${who} בדק/ה את המטלה${task} והיא לא אושרה`;
    case 'completed': return `המטלה${task} הושלמה והנקודות נזקפו`;
    case 'note': return `${who} הוסיף/ה הערה${task}: ${e.note}`;
    default: return `${who}: ${e.type}`;
  }
}

// An alert about something that happened to the reader: their chore was taken or done, or their work disputed.
export function alertText(e) {
  const who = e.name ?? 'שותף';
  switch (e.personal) {
    case 'claimed': return `${who} לקח/ה את המטלה שפרסמת: "${e.title}"`;
    case 'performed': return `${who} ביצע/ה את המטלה שפרסמת: "${e.title}"`;
    case 'disputed': return `${who} ערער/ה על הביצוע שלך במטלה "${e.title}"`;
    default: return eventText({ type: e.type, member_name: e.name, task_title: e.title });
  }
}

// What a screen reader says for a photo: which photo it is, and what its uploader wrote about it.
export const photoAlt = (which, description) => (description ? `${which}: ${description}` : which);

export const when = (iso) =>
  new Date(iso).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', dateStyle: 'short', timeStyle: 'short' });

// What the performer has to photograph to finish a task, so the button can name it.
const PROOF = {
  laundry: ['צילום הכביסה הנקייה', 'יש לצלם את הכביסה הנקייה, מקופלת או תלויה.'],
  cleaning: ['צילום אחרי הניקוי', 'יש לצלם את אותו אזור אחרי הניקוי.'],
  shopping: ['צילום הקבלה', 'יש לצלם את קבלת הקנייה. יש להסתיר שם ופרטי תשלום.'],
  bills: ['צילום אישור התשלום', 'יש לצלם את אישור התשלום או את הקבלה. יש להסתיר שם, כתובת ופרטי תשלום.'],
  maintenance: ['צילום אחרי התיקון', 'יש לצלם את מה שתוקן.'],
  other: ['צילום התוצאה', 'יש לצלם את התוצאה.'],
};

export function proofOf({ title = '', category }) {
  const [button, hint] = PROOF[category === 'cleaning' && title.includes('כביסה') ? 'laundry' : category] ?? PROOF.other;
  return { button, hint };
}
