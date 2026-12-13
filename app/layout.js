import './globals.css';

export const metadata = { title: 'Domus · לוח מטלות' };

export default function RootLayout({ children }) {
  return (
    <html lang="he" dir="rtl">
      <body>
        <a className="skip" href="#main">דלג לתוכן הראשי</a>
        {children}
      </body>
    </html>
  );
}
