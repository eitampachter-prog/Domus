import { features } from '../lib/features.js';
import './globals.css';

export async function generateMetadata(){
  const install=(await features()).pwa;
  return {title:{default:'Domus',template:'%s · Domus'},...(install?{manifest:'/manifest.webmanifest',icons:{apple:'/domus-192.png'}}:{})};
}
export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="he" dir="rtl">
      <body>
        <a className="skip" href="#main">דלג לתוכן הראשי</a>
        {children}
        <footer className="foot"><a className="touch-link" href="/accessibility">הצהרת נגישות</a> · <a className="touch-link" href="/privacy">פרטיות</a></footer>
      </body>
    </html>
  );
}
