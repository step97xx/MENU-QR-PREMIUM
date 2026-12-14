-- MENU QR PREMIUM: campi di personalizzazione del solo menu pubblico clienti
alter table public.restaurants
  add column if not exists menu_font text,
  add column if not exists menu_text_color text,
  add column if not exists menu_background_color text,
  add column if not exists menu_title text,
  add column if not exists logo_url text;
