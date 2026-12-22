import './globals.css';

export const metadata = { title: 'Domus · לוח מטלות' };
export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="he" dir="rtl">
      <body>
        <a className="skip" href="#main">דלג לתוכן הראשי</a>
        {children}
        <footer className="foot"><a href="/accessibility">הצהרת נגישות</a></footer>
      </body>
    </html>
  );
}
