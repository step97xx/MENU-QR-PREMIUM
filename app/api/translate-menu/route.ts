import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const authorization = request.headers.get('authorization') || '';
    const token = authorization.replace(/^Bearer\s+/i, '').trim();
    if (!token) return NextResponse.json({ error: 'Accesso non autorizzato.' }, { status: 401 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !anonKey) {
      return NextResponse.json({ error: 'Configurazione Supabase mancante.' }, { status: 500 });
    }

    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!authResponse.ok) return NextResponse.json({ error: 'Sessione non valida. Accedi di nuovo.' }, { status: 401 });

    const body = await request.json();
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text) return NextResponse.json({ translation: '' });
    if (new TextEncoder().encode(text).length > 500) {
      return NextResponse.json({ error: 'Testo troppo lungo per una singola traduzione (massimo 500 byte).' }, { status: 400 });
    }

    const url = new URL('https://api.mymemory.translated.net/get');
    url.searchParams.set('q', text);
    url.searchParams.set('langpair', 'it|en');
    const translationResponse = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
    if (!translationResponse.ok) {
      return NextResponse.json({ error: 'Servizio di traduzione temporaneamente non disponibile.' }, { status: 502 });
    }
    const result = await translationResponse.json();
    const translation = result?.responseData?.translatedText;
    if (result?.responseStatus !== 200 || typeof translation !== 'string' || !translation.trim()) {
      return NextResponse.json({ error: result?.responseDetails || 'Traduzione non riuscita.' }, { status: 502 });
    }
    return NextResponse.json({ translation: translation.trim() });
  } catch (error) {
    const message = error instanceof Error && error.name === 'TimeoutError'
      ? 'Il servizio gratuito di traduzione non risponde. Riprova tra qualche minuto.'
      : 'Errore durante la traduzione.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
