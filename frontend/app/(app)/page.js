import Icon from '../icons.js';
import { AwayBanner, AwayChip } from '../Away.js';
import { readAlerts } from '../actions.js';
import { alertText, when } from '../../lib/labels.js';
import Link from 'next/link';
import { api } from '../../lib/api.js';
import { requireMe } from '../../lib/session.js';
import { Avatar, CategoryTile, Events, Flash, TaskCard } from '../components.js';
import RecentDone from '../RecentDone.js';

export const dynamic = 'force-dynamic';

const MINE_GROUPS = [['לא אושרו', ['rejected']], ['בביצוע', ['claimed']], ['ממתינות לבדיקה', ['pending_verification', 'needs_review']]];
const MINE = MINE_GROUPS.flatMap(([, statuses]) => statuses);
const ICONS = ['🛋️', '🛡️', '👑', '✨', '🏆'];
const MEDALS = ['🥇', '🥈', '🥉'];

const names = (list) => list.map((m) => m.name).join(', ');

export const metadata = { title: 'בית' };

export default async function Dashboard({ searchParams }) {
  const me = await requireMe();
  const { msg } = await searchParams;
  const [{ data }, all, recent] = await Promise.all([api('/dashboard'), api('/tasks'), api('/tasks/recent')]);
  const tasks = all.data.tasks;
  const suggested=tasks.filter(t=>t.status==='open'&&t.published_by!==me.id&&data.preferences?.[t.category]===1).slice(0,3);
  const self = data.members.find((m) => m.id === me.id);
  const balance = self?.balance ?? 0;
  const level = self?.level;
  const mine = tasks.filter((t) => (t.claimed_by === me.id || t.helpers?.includes(me.id)) && MINE.includes(t.status));
  const house = tasks.filter((t) => !mine.includes(t) && !['completed', 'cancelled'].includes(t.status))
    .sort((a,b)=>(data.preferences?.[b.category]??0)-(data.preferences?.[a.category]??0)).slice(0,5);
  const total = data.members.reduce((sum, m) => sum + m.balance, 0);
  const share = total > 0 ? Math.min(100, Math.max(0, Math.round((balance / total) * 100))) : 0;
  const count = (status) => tasks.filter((t) => t.status === status).length;

  return (
    <>
      <div className="box greet">
        <div className="grow">
          <h1>היי {me.name}, איזה כיף שחזרת!</h1>
          <p className="hint">{count('open') === 1 ? 'מטלה פתוחה אחת' : `${count('open')} מטלות פתוחות`} בדירה</p>
        </div>
        {me.household_photo ? <Avatar className="tile" name={me.household_name} photo={me.household_photo} /> : <CategoryTile category="cleaning" />}
      </div>
      <Flash code={msg} />
      {data.away[me.id] && <AwayBanner until={data.away[me.id]} />}
      {!!suggested.length&&<section className="box"><h2>לפי ההעדפות שלך</h2>
        {suggested.map(t=><p key={t.id}><Link href={`/tasks/${t.id}`}>{t.title} · {t.points} נק׳</Link></p>)}</section>}
      {data.developer && <Link href="/admin">ניהול המערכת</Link>}
      {!!data.alerts?.length && <details className="box" open={data.alerts.some(e => e.personal)}>
        <summary>התראות חדשות ({data.alerts.length})</summary>
        {[...data.alerts].sort((a, b) => !!b.personal - !!a.personal).map(e => <p key={e.id}>
          <Link href={`/tasks/${e.task_id}`}>{e.personal ? <strong>{alertText(e)}</strong> : alertText(e)}</Link></p>)}
        <form action={readAlerts}><button name="through" value={data.alerts.at(-1).id}>סימון המוצגות כנקראו</button></form>
      </details>}
      {!!data.scheduled?.length && <details className="box">
        <summary>מטלות חוזרות מתוכננות ({data.scheduled.length})</summary>
        {data.scheduled.map(t => <p key={t.id}><Link href={`/tasks/${t.id}`}>{t.title} · {when(t.available_at)}</Link></p>)}
      </details>}
      <section aria-labelledby="bal" className="box karma">
        <div className="row">
          <h2 id="bal"><span aria-hidden="true">⭐ </span>מאזן הקארמה שלי החודש</h2>
          <p className="total"><bdi dir="ltr">{balance}</bdi> נק׳</p>
        </div>
        {level && (
          <div className="level">
            <div className="who">
              <span className="badge" aria-hidden="true">🧹</span>
              <span>
                <strong>{level.title} <span aria-hidden="true">{ICONS[level.level - 1]}</span></strong>
                <small>{level.next ? 'הדרגה הבאה: הפתעה 🤫' : 'הדרגה הגבוהה ביותר'}</small>
              </span>
              {level.next && <span className="left">עוד {level.remaining} נק׳ לשדרוג! <span aria-hidden="true">🚀</span></span>}
            </div>
            <div className="goal">
              <span>שלב {level.level}</span>
              <b>{level.next ? `${level.total} / ${level.level * 200}` : level.total} נק׳ מאז ההצטרפות</b>
            </div>
            <progress aria-label="ההתקדמות לשלב הבא" max="100" value={level.progress} />
          </div>
        )}
        <ul className="kchips">
          <li>{share}% מהנקודות בבית</li>
          <li>{data.completed === 1 ? 'מטלה אחת בסך הכול' : `${data.completed} מטלות בסך הכול`}</li>
        </ul>
        <Link className="touch-link" href="/points">להיסטוריית הניקוד ‹</Link>
      </section>
      <section aria-labelledby="mates" className="box kboard">
        <h2 id="mates"><span aria-hidden="true">🏅 </span>זירת הקארמה של החודש</h2>
        <ol className="mates">
          {data.members.map((m) => (
            <li key={m.id} className={[m.id === me.id && 'me', m.rank === 1 && 'first'].filter(Boolean).join(' ') || undefined}>
              {m.rank === 1 && <span className="crown" aria-hidden="true">👑</span>}
              <Link href={m.id === me.id ? '/settings' : `/members/${m.id}`}>
                <Avatar name={m.name} photo={m.avatar} />
                <span>{m.name}{m.id === me.id ? ' (אני)' : ''}</span>
                {m.level && <small className="title">{m.level.title}</small>}
                <span className="points"><bdi dir="ltr">{m.balance}</bdi> נק׳</span>
                {data.away[m.id] ? <AwayChip until={data.away[m.id]} /> : <small><span aria-hidden="true">{MEDALS[m.rank - 1]}</span> מקום {m.rank}</small>}
              </Link>
            </li>
          ))}
        </ol>
        <p className="hint">בסוף החודש הנקודות מתאפסות. המקום הראשון מתחיל את החודש הבא עם {data.stakes.bonus} נקודות בונוס, והמקום האחרון בגרעון של {data.stakes.penalty} נקודות. מי שבחופשה שבועיים או יותר באותו חודש לא משתתף בבונוס ובגרעון.</p>
        {data.lastMonth && <p className="notice">בחודש שעבר: מקום ראשון ל{names(data.lastMonth.winners)} (+{data.stakes.bonus}){data.lastMonth.losers.length > 0 && <>, מקום אחרון ל{names(data.lastMonth.losers)} (<bdi dir="ltr">−{data.stakes.penalty}</bdi>)</>}.</p>}
      </section>
      {data.toReview > 0 && (
        <p className="notice"><Icon name="search" /> {data.toReview} מטלות מחכות לבדיקה שלך. <Link href="/review">לבדיקה</Link></p>
      )}
      <ul className="stats">
        <li><b>{count('open')}</b> פתוחות</li>
        <li><b>{count('claimed')}</b> בביצוע</li>
        <li><b>{count('completed')}</b> הושלמו</li>
      </ul>
      <section aria-labelledby="mine">
        <h2 id="mine">המטלות שלי</h2>
        {mine.length ? MINE_GROUPS.map(([label, statuses]) => {
          const list = mine.filter((t) => statuses.includes(t.status));
          return list.length > 0 && (
            <div key={label}>
              <h3>{label} ({list.length})</h3>
              <ul className="cards">{list.map((t) => <TaskCard key={t.id} task={t} />)}</ul>
            </div>
          );
        }) : (
          <div className="box center">
            <p>אין לך כרגע מטלות. אפשר לבחור אחת מהלוח.</p>
            <Link className="button" href="/board">ללוח המטלות</Link>
          </div>
        )}
      </section>
      <section aria-labelledby="house">
        <div className="row"><h2 id="house">מטלות בדירה</h2><Link href="/board">לכל המטלות ‹</Link></div>
        {house.length ? <ul className="cards">{house.map((t) => <TaskCard key={t.id} task={t} meId={me.id} />)}</ul> : <p>אין מטלות פתוחות בדירה.</p>}
      </section>
      <RecentDone tasks={recent.data.tasks} />
      <Link className="scan-card" href="/tasks/new">
        <span className="grow">
          <strong>רואים משהו שצריך טיפול?</strong>
          <span>מצלמים, מקבלים הצעת ניקוד ומפרסמים.</span>
        </span>
        <span className="tile" aria-hidden="true"><Icon name="camera" /></span>
      </Link>
      <section aria-labelledby="recent">
        <h2 id="recent">מה קורה בבית</h2>
        <Events events={data.events} />
        <p><Link href="/activity">כל הפעילות</Link></p>
      </section>
    </>
  );
}
