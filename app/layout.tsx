import './style.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'MENU QR PREMIUM – Manager', description: 'Gestisci il menu digitale del tuo ristorante' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="it"><body>{children}</body></html>; }
