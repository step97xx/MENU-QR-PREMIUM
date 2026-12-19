"use client";
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { supabase } from '../lib/supabase';
type Restaurant = { id:string; name:string; slug:string; description?:string|null; is_published:boolean; background_url?:string|null; logo_url?:string|null; menu_backgrounds?:Record<string,string>|null; menu_layout?:string|null };
type Item = { id:string; name:string; name_en:string|null; description:string|null; description_en:string|null; price:number; category_id:string|null; is_available:boolean; image_url?:string|null; language:'it'|'en' };
type Category = { id:string; name:string; name_en:string|null; parent_id:string|null; language:'it'|'en' };
type Subscription = { status:string; trial_ends_at:string; price_cents:number; currency:string; stripe_customer_id?:string|null };
export default function Home(){
 const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [mode,setMode]=useState<'login'|'signup'>('login');
 const [message,setMessage]=useState(''); const [busy,setBusy]=useState(false); const [user,setUser]=useState('');
 const [restaurant,setRestaurant]=useState<Restaurant|null>(null); const [items,setItems]=useState<Item[]>([]); const [categories,setCategories]=useState<Category[]>([]);
 const [subscription,setSubscription]=useState<Subscription|null>(null); const [checkoutBusy,setCheckoutBusy]=useState(false); const [portalBusy,setPortalBusy]=useState(false); const [deletingAccount,setDeletingAccount]=useState(false); const [backgroundFile,setBackgroundFile]=useState<File|null>(null); const [backgroundBusy,setBackgroundBusy]=useState(false); const [logoFile,setLogoFile]=useState<File|null>(null); const [logoBusy,setLogoBusy]=useState(false); const [coverFile,setCoverFile]=useState<File|null>(null); const [coverBusy,setCoverBusy]=useState(false); const [menuLayout,setMenuLayout]=useState('luxury'); const [layoutBusy,setLayoutBusy]=useState(false); const [photoBusyId,setPhotoBusyId]=useState<string|null>(null);
 const [editingItemId,setEditingItemId]=useState<string|null>(null); const [editingEnglishItemId,setEditingEnglishItemId]=useState<string|null>(null); const [showPreview,setShowPreview]=useState(false); const [rName,setRName]=useState(''); const [rNameEn,setRNameEn]=useState(''); const [rDescriptionEn,setRDescriptionEn]=useState(''); const [newCat,setNewCat]=useState(''); const [newCatEn,setNewCatEn]=useState(''); const [newParentCat,setNewParentCat]=useState(''); const [name,setName]=useState(''); const [nameEn,setNameEn]=useState(''); const [desc,setDesc]=useState(''); const [descEn,setDescEn]=useState(''); const [price,setPrice]=useState(''); const [catId,setCatId]=useState(''); const [qr,setQr]=useState(''); const [enCat,setEnCat]=useState(''); const [enParentCat,setEnParentCat]=useState(''); const [enItem,setEnItem]=useState(''); const [enDesc,setEnDesc]=useState(''); const [enPrice,setEnPrice]=useState(''); const [enCatId,setEnCatId]=useState('');
 async function load(uid?:string){ if(!supabase)return; const {data:u}=await supabase.auth.getUser(); const id=uid||u.user?.id; if(!id)return; setUser(u.user?.email||'');
 const {data:sub}=await supabase.from('subscriptions').select('status,trial_ends_at,price_cents,currency,stripe_customer_id').eq('user_id',id).maybeSingle();
setSubscription(sub as Subscription|null);
  const {data:r,error}=await supabase.from('restaurants').select('*').eq('owner_id',id).maybeSingle(); if(error){setMessage('Errore caricamento ristorante: '+error.message);return;}
  if(!r){setRestaurant(null);return;} setRestaurant(r as Restaurant); setMenuLayout(r.menu_layout==='luxury_custom'?'luxury':r.menu_layout==='gallery'?'bar':(r.menu_layout||'luxury')); setRName(r.name); setRNameEn(r.name_en||''); setRDescriptionEn(r.description_en||'');
  const [c,i]=await Promise.all([supabase.from('categories').select('id,name,name_en,parent_id,language').eq('restaurant_id',r.id).order('sort_order'),supabase.from('menu_items').select('id,name,name_en,description,description_en,price,category_id,is_available,image_url,language').eq('restaurant_id',r.id).order('sort_order')]);
  if(c.error||i.error){setMessage(c.error?.message||i.error?.message||'Errore caricamento menu');return;} setCategories((c.data||[]) as Category[]); setItems((i.data||[]) as Item[]);
  const origin=window.location.origin; setQr(await QRCode.toDataURL(`${origin}/menu/${r.slug}`,{width:240,margin:2}));
 }
 useEffect(()=>{ if(!supabase)return; supabase.auth.getSession().then(({data})=>{if(data.session)load(data.session.user.id)}); },[]);
 async function auth(){if(!supabase){setMessage('Configura prima il file .env.local');return;}setBusy(true);setMessage('');const result=mode==='signup'?await supabase.auth.signUp({email,password}):await supabase.auth.signInWithPassword({email,password});setBusy(false);if(result.error){setMessage(result.error.message);return;}if(mode==='signup'&&!result.data.session){setMessage('Registrazione avviata: controlla la posta e conferma l’indirizzo email. Poi torna qui e accedi.');return;}if(result.data.user){await load(result.data.user.id);setMessage('');}}
 async function createRestaurant(){if(!supabase||!rName.trim())return;setBusy(true);const slug=(rName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'ristorante')+'-'+Math.random().toString(36).slice(2,7);const {data:u}=await supabase.auth.getUser();if(!u.user){setMessage('Sessione scaduta: accedi di nuovo.');setBusy(false);return;}const {data,error}=await supabase.from('restaurants').insert({owner_id:u.user.id,name:rName.trim(),slug,is_published:false}).select().single();setBusy(false);if(error){setMessage('Non riesco a creare il ristorante: '+error.message);return;}await load(u.user.id);}
 async function addCategory(){if(!supabase||!restaurant||!newCat.trim())return;const {error}=await supabase.from('categories').insert({restaurant_id:restaurant.id,name:newCat.trim(),name_en:newCatEn.trim()||null,parent_id:newParentCat||null,sort_order:categories.filter(c=>c.language==='it').length,language:'it'});if(error){setMessage(error.message);return;}setNewCat('');setNewCatEn('');setNewParentCat('');await load();}
 async function addItem(){if(!supabase||!restaurant||!name.trim()||price==='')return;const {error}=await supabase.from('menu_items').insert({restaurant_id:restaurant.id,name:name.trim(),name_en:nameEn.trim()||null,description:desc.trim(),description_en:descEn.trim()||null,price:Number(price),category_id:catId||null,is_available:true,sort_order:items.filter(i=>i.language==='it').length,language:'it'});if(error){setMessage(error.message);return;}setName('');setNameEn('');setDesc('');setDescEn('');setPrice('');await load();}
 async function addEnglishCategory(){if(!supabase||!restaurant||!enCat.trim())return;const {error}=await supabase.from('categories').insert({restaurant_id:restaurant.id,name:enCat.trim(),name_en:enCat.trim(),parent_id:enParentCat||null,sort_order:categories.filter(c=>c.language==='en').length,language:'en'});if(error){setMessage(error.message);return;}setEnCat('');setEnParentCat('');await load();}
 async function addEnglishItem(){if(!supabase||!restaurant||!enItem.trim()||enPrice==='')return;const {error}=await supabase.from('menu_items').insert({restaurant_id:restaurant.id,name:enItem.trim(),name_en:enItem.trim(),description:enDesc.trim()||null,description_en:enDesc.trim()||null,price:Number(enPrice),category_id:enCatId||null,is_available:true,sort_order:items.filter(i=>i.language==='en').length,language:'en'});if(error){setMessage(error.message);return;}setEnItem('');setEnDesc('');setEnPrice('');await load();}
 async function removeCategory(id:string){if(!supabase||!window.confirm('Vuoi eliminare questa categoria?'))return;const category=categories.find(c=>c.id===id);const hasChildren=categories.some(c=>c.parent_id===id);const hasItems=items.some(i=>i.category_id===id);if(hasChildren||hasItems){setMessage('Per eliminare “'+(category?.name||'questa categoria')+'”, elimina prima i suoi sottomenu e i piatti associati.');return;}setMessage('Eliminazione categoria in corso…');const {data,error}=await supabase.from('categories').delete().eq('id',id).select('id');if(error){setMessage('Eliminazione non riuscita: '+error.message);return;}if(!data||data.length===0){setMessage('Supabase non ha eliminato la categoria. Verifichiamo i permessi DELETE della tabella categories.');return;}setMessage('Categoria eliminata correttamente.');await load();}
 async function startEditItem(i:Item){setEditingItemId(i.id);setName(i.name);setDesc(i.description||'');setPrice(String(i.price));setCatId(i.category_id||'');document.getElementById('menu')?.scrollIntoView({behavior:'smooth'});}
 async function saveItemEdit(){if(!supabase||!editingItemId||!name.trim()||price==='')return;const {error}=await supabase.from('menu_items').update({name:name.trim(),description:desc.trim(),price:Number(price),category_id:catId||null}).eq('id',editingItemId);if(error){setMessage('Errore modifica piatto: '+error.message);return;}setEditingItemId(null);setName('');setDesc('');setPrice('');setCatId('');setMessage('Piatto aggiornato.');await load();}
 async function startEditEnglishItem(i:Item){setEditingEnglishItemId(i.id);setEnItem(i.name);setEnDesc(i.description||'');setEnPrice(String(i.price));setEnCatId(i.category_id||'');document.querySelector('.english-manager')?.scrollIntoView({behavior:'smooth'});}
 async function saveEnglishItemEdit(){if(!supabase||!editingEnglishItemId||!enItem.trim()||enPrice==='')return;const {error}=await supabase.from('menu_items').update({name:enItem.trim(),name_en:enItem.trim(),description:enDesc.trim(),description_en:enDesc.trim(),price:Number(enPrice),category_id:enCatId||null}).eq('id',editingEnglishItemId);if(error){setMessage('Errore modifica piatto inglese: '+error.message);return;}setEditingEnglishItemId(null);setEnItem('');setEnDesc('');setEnPrice('');setEnCatId('');setMessage('Piatto inglese aggiornato.');await load();}
 async function removeItem(id:string){if(!supabase||!confirm('Eliminare questo piatto?'))return;const {error}=await supabase.from('menu_items').delete().eq('id',id);if(error){setMessage(error.message);return;}await load();}
 async function uploadRestaurantLogo(file:File){
  if(!supabase||!restaurant)return;
  const allowedTypes=['image/jpeg','image/png','image/webp'];
  if(!allowedTypes.includes(file.type)){setMessage('Formato logo non valido. Usa JPG, PNG o WEBP.');return;}
  if(file.size>3*1024*1024){setMessage('Logo troppo grande: il limite è 3 MB.');return;}
  setLogoBusy(true);setMessage('Caricamento logo…');
  try{
   const extension=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
   const path=restaurant.id+'/logo-'+Date.now()+'.'+extension;
   const upload=await supabase.storage.from('menu-backgrounds').upload(path,file,{upsert:false,contentType:file.type});
   if(upload.error)throw upload.error;
   const publicUrl=supabase.storage.from('menu-backgrounds').getPublicUrl(path).data.publicUrl;
   const saved=await supabase.from('restaurants').update({logo_url:publicUrl}).eq('id',restaurant.id);
   if(saved.error)throw saved.error;
   setRestaurant({...restaurant,logo_url:publicUrl});setLogoFile(null);
   setMessage('Logo caricato e salvato. Ora è visibile nel menu pubblico.');
  }catch(err){setMessage('Caricamento logo non riuscito: '+(err instanceof Error?err.message:String(err)));}
  finally{setLogoBusy(false);}
 }
 async function removeRestaurantLogo(){
  if(!supabase||!restaurant)return;
  setLogoBusy(true);
  const {error}=await supabase.from('restaurants').update({logo_url:null}).eq('id',restaurant.id);
  setLogoBusy(false);
  if(error){setMessage('Rimozione logo non riuscita: '+error.message);return;}
  setRestaurant({...restaurant,logo_url:null});setMessage('Logo rimosso.');
 }
 async function uploadRestaurantCover(file:File){
  if(!supabase||!restaurant)return;
  const allowedTypes=['image/jpeg','image/png','image/webp'];
  if(!allowedTypes.includes(file.type)){setMessage('Formato copertina non valido. Usa JPG, PNG o WEBP.');return;}
  if(file.size>5*1024*1024){setMessage('Copertina troppo grande: il limite è 5 MB.');return;}
  setCoverBusy(true);setMessage('Caricamento copertina…');
  try{
   const extension=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
   const path=restaurant.id+'/cover-'+Date.now()+'.'+extension;
   const upload=await supabase.storage.from('menu-backgrounds').upload(path,file,{upsert:false,contentType:file.type});
   if(upload.error)throw upload.error;
   const publicUrl=supabase.storage.from('menu-backgrounds').getPublicUrl(path).data.publicUrl;
   const saved=await supabase.from('restaurants').update({background_url:publicUrl}).eq('id',restaurant.id);
   if(saved.error)throw saved.error;
   setRestaurant({...restaurant,background_url:publicUrl});setCoverFile(null);
   setMessage('Copertina caricata e salvata. Ora è visibile nel menu pubblico.');
  }catch(err){setMessage('Caricamento copertina non riuscito: '+(err instanceof Error?err.message:String(err)));}
  finally{setCoverBusy(false);}
 }
 async function removeRestaurantCover(){
  if(!supabase||!restaurant)return;
  setCoverBusy(true);
  const {error}=await supabase.from('restaurants').update({background_url:null}).eq('id',restaurant.id);
  setCoverBusy(false);
  if(error){setMessage('Rimozione copertina non riuscita: '+error.message);return;}
  setRestaurant({...restaurant,background_url:null});setCoverFile(null);setMessage('Copertina rimossa.');
 }
 async function uploadItemPhoto(itemId:string,file:File){
  if(!supabase||!restaurant)return;
  const allowedTypes=['image/jpeg','image/png','image/webp'];
  if(!allowedTypes.includes(file.type)){setMessage('Formato non valido. Usa JPG, PNG o WEBP.');return;}
  if(file.size>5*1024*1024){setMessage('Foto troppo grande: il limite è 5 MB.');return;}
  setPhotoBusyId(itemId);setMessage('Caricamento foto del piatto…');
  try{
   const extension=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
   const path=restaurant.id+'/'+itemId+'-'+Date.now()+'.'+extension;
   const upload=await supabase.storage.from('menu-backgrounds').upload(path,file,{upsert:false,contentType:file.type});
   if(upload.error)throw upload.error;
   const publicUrl=supabase.storage.from('menu-backgrounds').getPublicUrl(path).data.publicUrl;
   const saved=await supabase.from('menu_items').update({image_url:publicUrl}).eq('id',itemId).eq('restaurant_id',restaurant.id);
   if(saved.error)throw saved.error;
   setItems(current=>current.map(item=>item.id===itemId?{...item,image_url:publicUrl}:item));
   setMessage('Foto del piatto caricata correttamente.');
  }catch(err){setMessage('Caricamento foto non riuscito: '+(err instanceof Error?err.message:String(err)));}
  finally{setPhotoBusyId(null);}
 }
 async function removeItemPhoto(itemId:string){
  if(!supabase||!restaurant)return;
  setPhotoBusyId(itemId);
  const {error}=await supabase.from('menu_items').update({image_url:null}).eq('id',itemId).eq('restaurant_id',restaurant.id);
  setPhotoBusyId(null);
  if(error){setMessage('Rimozione foto non riuscita: '+error.message);return;}
  setItems(current=>current.map(item=>item.id===itemId?{...item,image_url:null}:item));
  setMessage('Foto rimossa dal menu pubblico.');
 }
 async function saveMenuBackground(){
  if(!supabase||!restaurant||!backgroundFile)return;
  if(menuLayout==='luxury'){setMessage('Il Luxury Default è protetto e non può essere modificato.');return;}
  const allowedTypes=['image/jpeg','image/png','image/webp'];
  if(!allowedTypes.includes(backgroundFile.type)){setMessage('Formato non valido. Usa JPG, PNG o WEBP.');return;}
  if(backgroundFile.size>5*1024*1024){setMessage('Immagine troppo grande: il limite è 5 MB.');return;}
  setBackgroundBusy(true);setMessage('Caricamento immagine in corso…');
  try{
   const safeName=backgroundFile.name.toLowerCase().replace(/[^a-z0-9.-]/g,'-');
   const path=restaurant.id+'/'+Date.now()+'-'+safeName;
   const upload=await Promise.race([supabase.storage.from('menu-backgrounds').upload(path,backgroundFile,{upsert:false,contentType:backgroundFile.type}),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Il caricamento supera 30 secondi. Controlla bucket e permessi Supabase.')),30000))]) as any;
   if(upload.error)throw upload.error;
   setMessage('Immagine caricata. Salvataggio del menu…');
   const publicUrl=supabase.storage.from('menu-backgrounds').getPublicUrl(path).data.publicUrl;
   const backgrounds={...(restaurant.menu_backgrounds||{}),[menuLayout]:publicUrl};
   const saved=await Promise.race([supabase.from('restaurants').update({menu_backgrounds:backgrounds}).eq('id',restaurant.id),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Il salvataggio del collegamento supera 20 secondi.')),20000))]) as any;
   if(saved.error)throw saved.error;
   setRestaurant({...restaurant,menu_backgrounds:backgrounds});
   setBackgroundFile(null);setMessage('Sfondo aggiornato correttamente.');
  }catch(err){const detail=err instanceof Error?err.message:String(err);setMessage('Non è stato possibile salvare lo sfondo: '+detail);}
  finally{setBackgroundBusy(false);}
 }
 async function restoreMenuBackground(){
  if(!supabase||!restaurant||menuLayout==='luxury')return;setBackgroundBusy(true);
  const backgrounds={...(restaurant.menu_backgrounds||{})};delete backgrounds[menuLayout];
  const {error}=await supabase.from('restaurants').update({menu_backgrounds:backgrounds}).eq('id',restaurant.id);
  setBackgroundBusy(false);if(error){setMessage('Ripristino non riuscito: '+error.message);return;}
  setRestaurant({...restaurant,menu_backgrounds:backgrounds});setBackgroundFile(null);setMessage('Sfondo originale dello stile ripristinato.');
 }
 async function saveMenuLayout(){
  if(!supabase||!restaurant||layoutBusy)return;
  setLayoutBusy(true);setMessage('Salvataggio dello stile menu in corso…');
  let timeoutId:ReturnType<typeof setTimeout>|undefined;
  try{
   const request=supabase.from('restaurants').update({menu_layout:menuLayout}).eq('id',restaurant.id).select('id').maybeSingle();
   const timeout=new Promise<never>((_,reject)=>{timeoutId=setTimeout(()=>reject(new Error('Supabase non risponde entro 15 secondi. Controlla la connessione e i permessi della tabella restaurants.')),15000);});
   const {data,error}=await Promise.race([request,timeout]);
   if(error||!data){setMessage('Stile non salvato: '+(error?.message||'nessun ristorante aggiornato. Verifica i permessi di UPDATE e SELECT su restaurants.'));return;}
   setRestaurant({...restaurant,menu_layout:menuLayout});
   setMessage('Stile del menu salvato correttamente. Apri il menu pubblico e aggiorna la pagina.');
  }catch(err){setMessage('Salvataggio non riuscito: '+(err instanceof Error?err.message:String(err)));}
  finally{if(timeoutId)clearTimeout(timeoutId);setLayoutBusy(false);}
 }
 async function saveRestaurant(){if(!supabase||!restaurant)return;const {error}=await supabase.from('restaurants').update({name:rName.trim()}).eq('id',restaurant.id);if(error){setMessage(error.message);return;}setMessage('Nome ristorante salvato.');await load();}
 async function togglePublish(){if(!supabase||!restaurant)return;const next=!restaurant.is_published;const {error}=await supabase.from('restaurants').update({is_published:next}).eq('id',restaurant.id);if(error){setMessage(error.message);return;}await load();setMessage(next?'Menu pubblicato.':'Menu non pubblicato.');}
 async function startCheckout(){if(!supabase)return;setCheckoutBusy(true);setMessage('');try{const {data,error}=await supabase.auth.getSession();if(error||!data.session){setMessage('Sessione non valida: esci e accedi di nuovo.');return;}const response=await fetch('/api/stripe/checkout',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token}});const result=await response.json();if(!response.ok||!result.url){setMessage(result.error||'Non riesco ad avviare il pagamento.');return;}window.location.href=result.url;}catch{setMessage('Errore di collegamento con il pagamento. Riprova.');}finally{setCheckoutBusy(false);}}
 async function openBillingPortal(){if(!supabase){setMessage('Connessione al servizio non disponibile. Ricarica la pagina.');return;}setPortalBusy(true);setMessage('Collegamento a Stripe in corso…');try{const {data,error}=await supabase.auth.getSession();if(error)throw new Error('Errore sessione: '+error.message);if(!data.session)throw new Error('Sessione non valida: esci e accedi di nuovo.');const response=await fetch('/api/stripe/portal',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token}});const raw=await response.text();let result:any={};try{result=raw?JSON.parse(raw):{};}catch{throw new Error('Il server ha risposto in modo non valido (HTTP '+response.status+').');}if(!response.ok||!result.url)throw new Error(result.error||'Errore server HTTP '+response.status+'.');setMessage('Apertura della pagina Stripe…');window.location.assign(result.url);}catch(err){setMessage(err instanceof Error?err.message:'Errore imprevisto durante il collegamento a Stripe.');}finally{setPortalBusy(false);}}
 async function logout(){await supabase?.auth.signOut();setRestaurant(null);setUser('');setItems([]);setCategories([]);setMessage('Hai effettuato la disconnessione.');}
 async function deleteAccount(){
  if(!supabase||deletingAccount)return;
  if(!window.confirm('Vuoi eliminare definitivamente il tuo account MENU QR PREMIUM? Questa operazione non si può annullare.'))return;
  const confirmation=window.prompt('Per confermare, scrivi ELIMINA in maiuscolo.');
  if(confirmation!=='ELIMINA'){setMessage('Eliminazione annullata.');return;}
  setDeletingAccount(true);setMessage('Avvio eliminazione account…');
  const controller=new AbortController();
  let timeoutId:number|undefined;
  try{
   const operation=(async()=>{
    setMessage('Verifica della sessione…');
    const sessionResult=await supabase.auth.getSession();
    if(sessionResult.error||!sessionResult.data.session)throw new Error('Sessione non valida. Accedi di nuovo.');
    setMessage('Connessione al server…');
    const response=await fetch('/api/account/delete',{method:'POST',headers:{Authorization:'Bearer '+sessionResult.data.session.access_token},signal:controller.signal});
    setMessage('Eliminazione dei dati e verifica abbonamento…');
    const raw=await response.text();
    let result:any={};
    try{result=raw?JSON.parse(raw):{};}catch{throw new Error('Il server ha risposto in modo non valido (HTTP '+response.status+').');}
    if(!response.ok)throw new Error(result.error||'Eliminazione non riuscita (HTTP '+response.status+').');
    return Boolean(result.adminAccessPreserved);
   })();
   const timeout=new Promise<never>((_,reject)=>{
    timeoutId=window.setTimeout(()=>{
     controller.abort();
     setDeletingAccount(false);
     setMessage('Timeout: il server non ha confermato l’eliminazione. Non riprovare ancora: verifica prima lo stato dell’account con l’assistenza.');
     reject(new Error('Timeout durante l’eliminazione account.'));
    },20000);
   });
   const adminAccessPreserved=await Promise.race([operation,timeout]);
   setRestaurant(null);setItems([]);setCategories([]);setSubscription(null);
   if(adminAccessPreserved){
    setMessage('Dati Manager eliminati. Accesso ADMIN mantenuto.');
    window.location.replace('/admin');
    return;
   }
   setMessage('Account eliminato. Disconnessione…');
   await supabase.auth.signOut({scope:'local'});
   setUser('');
   window.location.replace('/');
  }catch(err){
   const detail=err instanceof Error&&err.name==='AbortError'?'Connessione interrotta per timeout. Il server non ha confermato l’eliminazione.':err instanceof Error?err.message:'Errore durante l’eliminazione account.';
   setMessage(detail);
  }finally{
   if(timeoutId)window.clearTimeout(timeoutId);
   setDeletingAccount(false);
  }
 }
 if(!supabase)return <main className="wrap"><section className="panel"><h1>Configurazione necessaria</h1><p>Controlla il file .env.local e riavvia il server con npm run dev.</p></section></main>;
 return <main className="wrap"><header><div className="mark">MENU <span>QR</span> PREMIUM</div><p>IL TUO MENU DIGITALE, SEMPRE AGGIORNATO</p></header>
 {!user?<section className="panel auth"><h1>Manager</h1><p className="sub">Accedi o crea l’account del tuo ristorante.</p><div className="tabs"><button onClick={()=>setMode('login')} className={mode==='login'?'active':''}>ACCEDI</button><button onClick={()=>setMode('signup')} className={mode==='signup'?'active':''}>REGISTRATI</button></div><label>Email</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="nome@ristorante.it"/><label>Password</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Almeno 8 caratteri"/><button className="gold" disabled={busy} onClick={auth}>{busy?'ATTENDI…':mode==='signup'?'CREA ACCOUNT':'ACCEDI'}</button>{message&&<p className="message">{message}</p>}</section>:<section className="dash"><nav className="topnav"><div className="topnav-brand">MENU <span>QR</span> PREMIUM</div><div className="topnav-links"><a href="#overview" className="topnav-link selected">Dashboard</a><a href="#restaurant" className="topnav-link">Ristorante</a><a href="#menu" className="topnav-link">Gestione menu</a><a href="#qr" className="topnav-link">QR Code</a></div></nav><div className="dashboard-main"><div className="topline" id="overview"><div><span className="eyebrow">AREA RISERVATA</span><h1>Benvenuto nel Manager</h1><p className="muted">{user}</p></div><div className="topline-actions"><button className="delete" disabled={deletingAccount} onClick={deleteAccount}>{deletingAccount?"ELIMINAZIONE…":"ELIMINA ACCOUNT"}</button><button className="ghost" onClick={logout}>Esci</button></div></div>
<div className="card subscription-card" id="subscription">
  <span className="eyebrow">IL MIO ABBONAMENTO</span>
  <h2>MENU QR PREMIUM</h2>
  <p>Prezzo: 20,00 € al mese.</p>
  {subscription?.status !== 'active' && <button className="gold" disabled={checkoutBusy} onClick={startCheckout}>{checkoutBusy?'APERTURA PAGAMENTO…':'ABBONATI – 20 €/MESE'}</button>}
  {subscription?.status === 'active' && <><p>Il tuo abbonamento risulta attivo.</p><button type="button" className="ghost" disabled={portalBusy||!subscription.stripe_customer_id} onClick={openBillingPortal}>{portalBusy?'APERTURA…':'GESTISCI / ANNULLA ABBONAMENTO'}</button>{!subscription.stripe_customer_id&&<p className="muted">Gestione pagamenti disponibile dopo il prossimo rinnovo/accesso Stripe.</p>}</>}
  {subscription ? <>
    <p>Stato: <strong>{subscription.status === 'trialing' ? 'PROVA GRATUITA' : subscription.status.toUpperCase()}</strong></p>
    <p>Data di scadenza: <strong>{subscription.trial_ends_at ? new Date(subscription.trial_ends_at).toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' }) : 'Non disponibile'}</strong></p>
    <p>Giorni rimanenti: <strong>{subscription.trial_ends_at ? Math.max(0, Math.ceil((new Date(subscription.trial_ends_at).getTime() - Date.now()) / 86400000)) : '—'}</strong></p>
  </> : <p>Informazioni abbonamento non disponibili.</p>}
</div>
  {!restaurant?<div className="card"><h2>Crea il tuo ristorante</h2><p className="muted">Questo sarà lo spazio privato in cui gestirai il menu.</p><label>Nome del ristorante</label><input value={rName} onChange={e=>setRName(e.target.value)} placeholder="Es. Trattoria da Mario"/><button className="gold" disabled={busy||!rName.trim()} onClick={createRestaurant}>CREA RISTORANTE</button></div>:<>
 <div className="card layout-picker"><span className="eyebrow">PERSONALIZZA IL MENU</span><h2>Scegli lo stile del menu</h2><p className="muted">Scegli uno dei cinque layout. La scelta modifica solo la grafica: piatti, prezzi, categorie, lingue, fotografie e QR code restano invariati.</p><div className="layout-options">
{[{id:'luxury',name:'LUXURY DEFAULT',desc:'Nero e oro · originale protetto'},{id:'minimal',name:'MINIMAL',desc:'Bianco e beige, pulito e luminoso'},{id:'trattoria',name:'TRATTORIA',desc:'Rustico, caldo e tradizionale'},{id:'modern',name:'MODERN',desc:'Colorato, contemporaneo e dinamico'},{id:'bar',name:'BAR',desc:'Caffetteria, colazioni e aperitivi'}].map(option=><button type="button" key={option.id} className={'layout-option '+(menuLayout===option.id?'selected':'')+(option.id==='luxury'?' protected':'')} onClick={()=>setMenuLayout(option.id)}><span className={'layout-swatch layout-swatch-'+option.id}><i></i><i></i><i></i></span><strong>{option.name}</strong><small>{option.desc}</small><span className="layout-choice">{menuLayout===option.id?'SELEZIONATO':'SCEGLI QUESTO'}</span></button>)}
</div><div className="menu-actions"><button className="gold action-button" disabled={layoutBusy||!menuLayout} onClick={saveMenuLayout}>{layoutBusy?'SALVATAGGIO…':'APPLICA STILE AL MENU'}</button></div></div>
 <div className="card" id="restaurant"><div className="cardhead"><div><span className="eyebrow">IL TUO RISTORANTE</span><h2>{restaurant.name}</h2></div><span className={restaurant.is_published?'status on':'status'}>{restaurant.is_published?'PUBBLICATO':'BOZZA'}</span></div><label>Nome attività</label><input value={rName} onChange={e=>setRName(e.target.value)}/><button className="ghost" onClick={saveRestaurant}>Salva nome</button><label>Logo del ristorante</label>{restaurant.logo_url&&<div className="restaurant-logo-preview"><img src={restaurant.logo_url} alt="Logo attuale" style={{maxWidth:140,maxHeight:100,objectFit:'contain',display:'block',marginBottom:10}}/></div>}<div className="logo-upload-box"><label className="photo-upload-label logo-select-label"> {logoFile?logoFile.name:'SELEZIONA LOGO'} <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setLogoFile(e.target.files?.[0]||null)}/></label><p className="muted">Scegli un’immagine dal computer (JPG, PNG o WEBP, massimo 3 MB).</p></div><div className="menu-actions">{logoFile&&<button className="gold action-button" disabled={logoBusy} onClick={()=>uploadRestaurantLogo(logoFile)}>{logoBusy?'CARICAMENTO…':'CARICA LOGO'}</button>}{restaurant.logo_url&&<button className="ghost action-button" disabled={logoBusy} onClick={removeRestaurantLogo}>RIMUOVI LOGO</button>}</div><p className="muted">JPG, PNG o WEBP · massimo 3 MB. Il logo comparirà nell’intestazione del menu pubblico.</p><div className="restaurant-cover-tools"><label>Copertina del menu</label>{restaurant.background_url&&<img className="restaurant-cover-preview" src={restaurant.background_url} alt="Copertina attuale"/>}<label className="photo-upload-label logo-select-label">{coverFile?coverFile.name:'SELEZIONA COPERTINA'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setCoverFile(e.target.files?.[0]||null)}/></label><p className="muted">Scegli una foto larga per la parte alta del menu (JPG, PNG o WEBP, massimo 5 MB).</p><div className="menu-actions">{coverFile&&<button className="gold action-button" disabled={coverBusy} onClick={()=>uploadRestaurantCover(coverFile)}>{coverBusy?'CARICAMENTO…':'CARICA COPERTINA'}</button>}{restaurant.background_url&&<button className="ghost action-button" disabled={coverBusy} onClick={removeRestaurantCover}>RIMUOVI COPERTINA</button>}</div></div><p className="muted">Indirizzo menu: {typeof window!=='undefined'?window.location.origin:''}/menu/{restaurant.slug}</p><div className="menu-actions"><button className="gold action-button" onClick={togglePublish}>{restaurant.is_published?'NASCONDI MENU':'PUBBLICA MENU'}</button><button className="ghost action-button preview-button" onClick={()=>setShowPreview(v=>!v)}>{showPreview?'CHIUDI ANTEPRIMA':'ANTEPRIMA MENU'}</button></div></div>
{showPreview&&<div className="card preview-card"><div className="preview-top"><span className="eyebrow">ANTEPRIMA CLIENTE</span><span className="preview-tag">MENU DIGITALE</span></div><div className="preview-heading"><h2>{restaurant.name}</h2><p>Benvenuti · Il nostro menu</p></div>{categories.filter(c=>!c.parent_id).map(c=><section className="preview-category" key={c.id}><h3>{c.name}</h3>{categories.filter(x=>x.parent_id===c.id).map(x=><div key={x.id}><h4 className="preview-subcategory">{x.name}</h4>{items.filter(i=>i.category_id===x.id).map(i=><div className="preview-item" key={i.id}><div className="preview-item-copy">{i.image_url&&<img className="preview-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<strong>{i.name}</strong>{i.description&&<p>{i.description}</p>}</div><b>€ {Number(i.price).toFixed(2)}</b></div>)}</div>)}{items.filter(i=>i.category_id===c.id).map(i=><div className="preview-item" key={i.id}><div className="preview-item-copy"><strong>{i.name}</strong>{i.description&&<p>{i.description}</p>}</div><b>€ {Number(i.price).toFixed(2)}</b></div>)}</section>)}{items.filter(i=>!i.category_id||!categories.some(c=>c.id===i.category_id)).length>0&&<section className="preview-category"><h3>Altri piatti</h3>{items.filter(i=>!i.category_id||!categories.some(c=>c.id===i.category_id)).map(i=><div className="preview-item" key={i.id}><div className="preview-item-copy"><strong>{i.name}</strong>{i.description&&<p>{i.description}</p>}</div><b>€ {Number(i.price).toFixed(2)}</b></div>)}</section>}{items.length===0&&<p className="muted">Il menu non contiene ancora piatti.</p>}</div>}
 <div className="card italian-manager" id="menu"><span className="eyebrow">MENU ITALIANO</span><h2>MENU IN ITALIANO</h2><div className="grid" id="menu-forms"><div className="card"><h2>Categorie e sottomenu</h2><label>Nome categoria o sottomenu (italiano)</label><input value={newCat} onChange={e=>setNewCat(e.target.value)} placeholder="Es. Pizze, Classiche..."/><label>Inserisci come sottomenu di</label><select value={newParentCat} onChange={e=>setNewParentCat(e.target.value)}><option value="">Categoria principale</option>{categories.filter(c=>!c.parent_id).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="gold" onClick={addCategory}>AGGIUNGI CATEGORIA</button><ul className="simple">{categories.filter(c=>c.language==='it'&&!c.parent_id).map(c=><li key={c.id}><strong>{c.name}</strong> <button className="delete" onClick={()=>removeCategory(c.id)}>Elimina</button><ul>{categories.filter(x=>x.language==='it'&&x.parent_id===c.id).map(x=><li key={x.id}>{x.name} <button className="delete" onClick={()=>removeCategory(x.id)}>Elimina</button></li>)}</ul></li>)}</ul></div><div className="card"><h2>Aggiungi un piatto</h2><label>Nome piatto (italiano)</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="Pizza Margherita"/><label>Descrizione (italiano)</label><input value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Pomodoro, mozzarella, basilico"/><div className="inline"><div className="grow"><label>Prezzo (€)</label><input type="number" min="0" step="0.01" value={price} onChange={e=>setPrice(e.target.value)} placeholder="8.00"/></div><div className="grow"><label>Categoria</label><select value={catId} onChange={e=>setCatId(e.target.value)}><option value="">Nessuna</option>{categories.filter(c=>!c.parent_id).map(c=><optgroup key={c.id} label={c.name}><option value={c.id}>{c.name} (principale)</option>{categories.filter(x=>x.parent_id===c.id).map(x=><option key={x.id} value={x.id}>↳ {x.name}</option>)}</optgroup>)}</select></div></div><button className="gold" onClick={editingItemId?saveItemEdit:addItem}>{editingItemId?'SALVA MODIFICHE':'AGGIUNGI PIATTO'}</button>{editingItemId&&<button className="ghost" onClick={()=>{setEditingItemId(null);setName('');setDesc('');setPrice('');setCatId('');}}>ANNULLA</button>}</div></div><div className="card"><h2>Il tuo menu</h2>{items.filter(i=>i.language==='it').length===0?<p className="muted">Non hai ancora inserito piatti.</p>:<div className="menu-by-category">{categories.filter(c=>c.language==='it'&&!c.parent_id).map(c=>{const subcategories=categories.filter(x=>x.language==='it'&&x.parent_id===c.id);const categoryItems=items.filter(i=>i.language==='it'&&i.category_id===c.id);const hasSubItems=subcategories.some(x=>items.some(i=>i.language==='it'&&i.category_id===x.id));if(categoryItems.length===0&&!hasSubItems)return null;return <section className="menu-list-category" key={c.id}><h3>{c.name}</h3>{categoryItems.map(i=><div className="item" key={i.id}><div><strong>{i.name}</strong><p>{i.description}</p><div className="item-photo-tools">{i.image_url&&<img className="manager-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<label className="photo-upload-label">{photoBusyId===i.id?'CARICAMENTO…':i.image_url?'CAMBIA FOTO':'AGGIUNGI FOTO'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusyId===i.id} onChange={e=>{const file=e.target.files?.[0];if(file)uploadItemPhoto(i.id,file);e.currentTarget.value='';}}/></label>{i.image_url&&<button className="delete" disabled={photoBusyId===i.id} onClick={()=>removeItemPhoto(i.id)}>Rimuovi foto</button>}</div></div><b>€ {Number(i.price).toFixed(2)}</b><button className="ghost" onClick={()=>startEditItem(i)}>Modifica</button><button className="delete" onClick={()=>removeItem(i.id)}>Elimina</button></div>)}{subcategories.map(sc=>{const subItems=items.filter(i=>i.language==='it'&&i.category_id===sc.id);if(!subItems.length)return null;return <div className="menu-list-subcategory" key={sc.id}><h4>{sc.name}</h4>{subItems.map(i=><div className="item" key={i.id}><div><strong>{i.name}</strong><p>{i.description}</p><div className="item-photo-tools">{i.image_url&&<img className="manager-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<label className="photo-upload-label">{photoBusyId===i.id?'CARICAMENTO…':i.image_url?'CAMBIA FOTO':'AGGIUNGI FOTO'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusyId===i.id} onChange={e=>{const file=e.target.files?.[0];if(file)uploadItemPhoto(i.id,file);e.currentTarget.value='';}}/></label>{i.image_url&&<button className="delete" disabled={photoBusyId===i.id} onClick={()=>removeItemPhoto(i.id)}>Rimuovi foto</button>}</div></div><b>€ {Number(i.price).toFixed(2)}</b><button className="ghost" onClick={()=>startEditItem(i)}>Modifica</button><button className="delete" onClick={()=>removeItem(i.id)}>Elimina</button></div>)}</div>})}</section>})}{items.filter(i=>i.language==='it'&&(!i.category_id||!categories.some(c=>c.language==='it'&&c.id===i.category_id))).length>0?<section className="menu-list-category"><h3>Altri piatti</h3>{items.filter(i=>i.language==='it'&&(!i.category_id||!categories.some(c=>c.language==='it'&&c.id===i.category_id))).map(i=><div className="item" key={i.id}><div><strong>{i.name}</strong><p>{i.description}</p><div className="item-photo-tools">{i.image_url&&<img className="manager-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<label className="photo-upload-label">{photoBusyId===i.id?'CARICAMENTO…':i.image_url?'CAMBIA FOTO':'AGGIUNGI FOTO'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusyId===i.id} onChange={e=>{const file=e.target.files?.[0];if(file)uploadItemPhoto(i.id,file);e.currentTarget.value='';}}/></label>{i.image_url&&<button className="delete" disabled={photoBusyId===i.id} onClick={()=>removeItemPhoto(i.id)}>Rimuovi foto</button>}</div></div><b>€ {Number(i.price).toFixed(2)}</b><button className="ghost" onClick={()=>startEditItem(i)}>Modifica</button><button className="delete" onClick={()=>removeItem(i.id)}>Elimina</button></div>)}</section>:null}</div>}</div></div>
 <div className="card english-manager"><span className="eyebrow">MENU INGLESE</span><h2>MENU IN INGLESE</h2><p className="muted">Stessa gestione del menu italiano: categorie, sottocategorie e piatti. I contenuti inseriti qui appariranno soltanto nella versione inglese.</p><div className="grid"><div className="card"><h2>Categorie e sottomenu</h2><label>Nome categoria o sottomenu</label><input value={enCat} onChange={e=>setEnCat(e.target.value)} placeholder="Es. Antipasti, Primi, Secondi..."/><label>Inserisci come sottomenu di</label><select value={enParentCat} onChange={e=>setEnParentCat(e.target.value)}><option value="">Categoria principale</option>{categories.filter(c=>c.language==='en'&&!c.parent_id).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="gold" onClick={addEnglishCategory}>AGGIUNGI CATEGORIA</button><ul className="simple">{categories.filter(c=>c.language==='en'&&!c.parent_id).map(c=><li key={c.id}><strong>{c.name}</strong> <button className="delete" onClick={()=>removeCategory(c.id)}>Elimina</button><ul>{categories.filter(x=>x.language==='en'&&x.parent_id===c.id).map(x=><li key={x.id}>{x.name} <button className="delete" onClick={()=>removeCategory(x.id)}>Elimina</button></li>)}</ul></li>)}</ul></div><div className="card"><h2>Aggiungi un piatto</h2><label>Nome piatto</label><input value={enItem} onChange={e=>setEnItem(e.target.value)} placeholder="Pizza Margherita"/><label>Descrizione</label><input value={enDesc} onChange={e=>setEnDesc(e.target.value)} placeholder="Pomodoro, mozzarella, basilico"/><div className="inline"><div className="grow"><label>Prezzo (€)</label><input type="number" min="0" step="0.01" value={enPrice} onChange={e=>setEnPrice(e.target.value)} placeholder="8.00"/></div><div className="grow"><label>Categoria</label><select value={enCatId} onChange={e=>setEnCatId(e.target.value)}><option value="">Nessuna</option>{categories.filter(c=>c.language==='en'&&!c.parent_id).map(c=><optgroup key={c.id} label={c.name}><option value={c.id}>{c.name} (principale)</option>{categories.filter(x=>x.language==='en'&&x.parent_id===c.id).map(x=><option key={x.id} value={x.id}>↳ {x.name}</option>)}</optgroup>)}</select></div></div><button className="gold" onClick={editingEnglishItemId?saveEnglishItemEdit:addEnglishItem}>{editingEnglishItemId?'SALVA MODIFICHE':'AGGIUNGI PIATTO'}</button>{editingEnglishItemId&&<button className="ghost" onClick={()=>{setEditingEnglishItemId(null);setEnItem('');setEnDesc('');setEnPrice('');setEnCatId('');}}>ANNULLA</button>}</div></div><div className="card"><h2>Il tuo menu</h2>{items.filter(i=>i.language==='en').length===0?<p className="muted">Non hai ancora inserito piatti nel menu inglese.</p>:<div className="menu-by-category">{categories.filter(c=>c.language==='en'&&!c.parent_id).map(c=>{const subcategories=categories.filter(x=>x.language==='en'&&x.parent_id===c.id);const categoryItems=items.filter(i=>i.language==='en'&&i.category_id===c.id);const hasSubItems=subcategories.some(x=>items.some(i=>i.language==='en'&&i.category_id===x.id));if(categoryItems.length===0&&!hasSubItems)return null;return <section className="menu-list-category" key={c.id}><h3>{c.name}</h3>{categoryItems.map(i=><div className="item" key={i.id}><div><strong>{i.name}</strong><p>{i.description}</p><div className="item-photo-tools">{i.image_url&&<img className="manager-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<label className="photo-upload-label">{photoBusyId===i.id?'CARICAMENTO…':i.image_url?'CAMBIA FOTO':'AGGIUNGI FOTO'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusyId===i.id} onChange={e=>{const file=e.target.files?.[0];if(file)uploadItemPhoto(i.id,file);e.currentTarget.value='';}}/></label>{i.image_url&&<button className="delete" disabled={photoBusyId===i.id} onClick={()=>removeItemPhoto(i.id)}>Rimuovi foto</button>}</div></div><b>€ {Number(i.price).toFixed(2)}</b><button className="ghost" onClick={()=>startEditEnglishItem(i)}>Modifica</button><button className="delete" onClick={()=>removeItem(i.id)}>Elimina</button></div>)}{subcategories.map(sc=>{const subItems=items.filter(i=>i.language==='en'&&i.category_id===sc.id);if(!subItems.length)return null;return <div className="menu-list-subcategory" key={sc.id}><h4>{sc.name}</h4>{subItems.map(i=><div className="item" key={i.id}><div><strong>{i.name}</strong><p>{i.description}</p><div className="item-photo-tools">{i.image_url&&<img className="manager-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<label className="photo-upload-label">{photoBusyId===i.id?'CARICAMENTO…':i.image_url?'CAMBIA FOTO':'AGGIUNGI FOTO'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusyId===i.id} onChange={e=>{const file=e.target.files?.[0];if(file)uploadItemPhoto(i.id,file);e.currentTarget.value='';}}/></label>{i.image_url&&<button className="delete" disabled={photoBusyId===i.id} onClick={()=>removeItemPhoto(i.id)}>Rimuovi foto</button>}</div></div><b>€ {Number(i.price).toFixed(2)}</b><button className="ghost" onClick={()=>startEditEnglishItem(i)}>Modifica</button><button className="delete" onClick={()=>removeItem(i.id)}>Elimina</button></div>)}</div>})}</section>})}{items.filter(i=>i.language==='en'&&(!i.category_id||!categories.some(c=>c.language==='en'&&c.id===i.category_id))).length>0?<section className="menu-list-category"><h3>Altri piatti</h3>{items.filter(i=>i.language==='en'&&(!i.category_id||!categories.some(c=>c.language==='en'&&c.id===i.category_id))).map(i=><div className="item" key={i.id}><div><strong>{i.name}</strong><p>{i.description}</p><div className="item-photo-tools">{i.image_url&&<img className="manager-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<label className="photo-upload-label">{photoBusyId===i.id?'CARICAMENTO…':i.image_url?'CAMBIA FOTO':'AGGIUNGI FOTO'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusyId===i.id} onChange={e=>{const file=e.target.files?.[0];if(file)uploadItemPhoto(i.id,file);e.currentTarget.value='';}}/></label>{i.image_url&&<button className="delete" disabled={photoBusyId===i.id} onClick={()=>removeItemPhoto(i.id)}>Rimuovi foto</button>}</div></div><b>€ {Number(i.price).toFixed(2)}</b><button className="ghost" onClick={()=>startEditEnglishItem(i)}>Modifica</button><button className="delete" onClick={()=>removeItem(i.id)}>Elimina</button></div>)}</section>:null}</div>}</div></div>
 <div className="card qr" id="qr"><h2>QR code del menu</h2>{qr&&<img src={qr} alt="QR code del menu"/>}<p className="muted">Il QR apre il menu pubblico di questo ristorante. Pubblica il menu e poi prova il collegamento.</p>{qr&&<a className="ghost link" href={qr} download={`qr-${restaurant.slug}.png`}>Scarica QR code</a>}</div></>}{message&&<p className="message">{message}</p>}</div></section>}
 <footer>MENU QR PREMIUM · MANAGER</footer></main>;
}
