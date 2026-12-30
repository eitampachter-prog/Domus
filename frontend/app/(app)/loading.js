import HouseLoader from '../HouseLoader.js';

// מוצג במעבר בין מסכים, עד שהנתונים של המסך הבא מגיעים.
export default function Loading() {
  return (
    <div className="page-loading">
      <HouseLoader />
      <p role="status">טוענים…</p>
    </div>
  );
}
