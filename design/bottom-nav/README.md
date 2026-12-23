<div dir="rtl">

# סרגל ניווט תחתון (משימה 5)

רכיב ניווט אחד למסכים המרכזיים. `code.html` הוא גרסה עצמאית של הסרגל, ו-`screen.png` מציג את הפריט הפעיל בארבעה מצבים.

## מבנה, מימין לשמאל
| פריט | אייקון | יעד |
|---|---|---|
| בית | בית | מסך הבית |
| לוח מטלות | רשימה | לוח המטלות |
| מטלה חדשה (+) | כפתור עגול מוגבה | תחילת יצירת מטלה |
| נקודות | כוכב | מאזן הנקודות |
| פרופיל | משתמש | פרופיל והגדרות |

לפריט הפעיל רקע מעוגל בהיר וטקסט מודגש. לכל פריט אייקון ותווית, ושטח לחיצה של 44 פיקסלים לפחות.

## מצב ב-Stitch (פרויקט "Domus AI Chore Tracker")
| מסך | פריט פעיל |
|---|---|
| Domus - מסך הבית (Dashboard) | בית |
| Domus - לוח מטלות | לוח מטלות |
| Domus - בירוקרטיה וקניות הדירה | לוח מטלות |

## מה עוד חסר
- אין רכיב משותף ב-Stitch: הסרגל מופיע בנפרד בכל מסך.
- הפריטים לא מחוברים ב-Stitch. את זה מחברים ידנית במצב Prototype.
- לא נמצאו מסך נקודות ומסך פרופיל.
- `design/dashboard/code.html` נשמר לפני הוספת התווית "מטלה חדשה".
- ב-`code.html` כאן הקישורים רק מחליפים את הפריט הפעיל, והאייקונים צוירו מקומית.
- כחול (`#2559be`) כמו ב-Stitch, ולא אינדיגו כמו ב-`CLAUDE.md`.

## הפרומפטים ל-Stitch
```
Edit ONLY the bottom navigation bar of this selected screen. Keep all other content, text, images, layout and colors exactly as they are. Replace the existing bottom bar with a bar identical to the one in the Dashboard screen. RTL order from right to left: "בית", "לוח מטלות", raised round primary "+" button in the center, "נקודות", "פרופיל". Active item with a subtle pill background. The bar is fixed to the bottom and never hides content.
```
```
In the bottom navigation bar only, add a short visible Hebrew label "מטלה חדשה" under the raised round "+" button. Do not change anything else.
```

</div>
