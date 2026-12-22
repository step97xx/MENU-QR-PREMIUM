"use client";
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { supabase } from '../lib/supabase';
import PasswordTools from '../components/PasswordTools';
type Restaurant = { id:string; name:string; slug:string; description?:string|null; is_published:boolean; background_url?:string|null; logo_url?:string|null; menu_backgrounds?:Record<string,string>|null; menu_layout?:string|null; brand_text?:string|null; menu_notice_text?:string|null; menu_notice_text_en?:string|null; menu_notice_text_color?:string|null };
type Item = { id:string; name:string; name_en:string|null; description:string|null; description_en:string|null; price:number; price_en?:number|null; category_id:string|null; is_available:boolean; image_url?:string|null; language:'it'|'en' };
type Category = { id:string; name:string; name_en:string|null; parent_id:string|null; language:'it'|'en' };
type Subscription = { status:string; trial_ends_at:string; price_cents:number; currency:string; stripe_customer_id?:string|null };
export default function Home(){
 const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [mode,setMode]=useState<'login'|'signup'>('login');
 const [message,setMessage]=useState(''); const [busy,setBusy]=useState(false); const [user,setUser]=useState('');
 const [restaurant,setRestaurant]=useState<Restaurant|null>(null); const [items,setItems]=useState<Item[]>([]); const [categories,setCategories]=useState<Category[]>([]);
 const [subscription,setSubscription]=useState<Subscription|null>(null); const [checkoutBusy,setCheckoutBusy]=useState(false); const [portalBusy,setPortalBusy]=useState(false); const [deletingAccount,setDeletingAccount]=useState(false); const [backgroundFile,setBackgroundFile]=useState<File|null>(null); const [backgroundBusy,setBackgroundBusy]=useState(false); const [logoFile,setLogoFile]=useState<File|null>(null); const [logoBusy,setLogoBusy]=useState(false); const [coverFile,setCoverFile]=useState<File|null>(null); const [coverBusy,setCoverBusy]=useState(false); const [menuLayout,setMenuLayout]=useState('luxury'); const [layoutBusy,setLayoutBusy]=useState(false); const [photoBusyId,setPhotoBusyId]=useState<string|null>(null);
 const [editingCategoryId,setEditingCategoryId]=useState<string|null>(null); const [editingCategoryLanguage,setEditingCategoryLanguage]=useState<'it'|'en'>('it'); const [draggedCategoryId,setDraggedCategoryId]=useState<string|null>(null); const [categoryEditName,setCategoryEditName]=useState(''); const [editingItemId,setEditingItemId]=useState<string|null>(null); const [editingEnglishItemId,setEditingEnglishItemId]=useState<string|null>(null); const [editingTranslatedItemId,setEditingTranslatedItemId]=useState<string|null>(null); const [showPreview,setShowPreview]=useState(false); const [rName,setRName]=useState(''); const [brandText,setBrandText]=useState(''); const [menuNoticeText,setMenuNoticeText]=useState(''); const [menuNoticeTextColor,setMenuNoticeTextColor]=useState('#d8c49a'); const [rNameEn,setRNameEn]=useState(''); const [rDescriptionEn,setRDescriptionEn]=useState(''); const [newCat,setNewCat]=useState(''); const [newCatEn,setNewCatEn]=useState(''); const [newParentCat,setNewParentCat]=useState(''); const [name,setName]=useState(''); const [nameEn,setNameEn]=useState(''); const [desc,setDesc]=useState(''); const [descEn,setDescEn]=useState(''); const [price,setPrice]=useState(''); const [catId,setCatId]=useState(''); const [qr,setQr]=useState(''); const [enCat,setEnCat]=useState(''); const [enParentCat,setEnParentCat]=useState(''); const [enItem,setEnItem]=useState(''); const [enDesc,setEnDesc]=useState(''); const [enPrice,setEnPrice]=useState(''); const [enCatId,setEnCatId]=useState(''); const [translationBusy,setTranslationBusy]=useState(false); const [resettingMenuLanguage,setResettingMenuLanguage]=useState<'it'|'en'|null>(null);
 async function load(uid?:string){ if(!supabase)return; const {data:u}=await supabase.auth.getUser(); const id=uid||u.user?.id; if(!id)return; setUser(u.user?.email||'');
 const {data:sub}=await supabase.from('subscriptions').select('status,trial_ends_at,price_cents,currency,stripe_customer_id').eq('user_id',id).maybeSingle();
setSubscription(sub as Subscription|null);
  const {data:r,error}=await supabase.from('restaurants').select('*').eq('owner_id',id).maybeSingle(); if(error){setMessage('Errore caricamento ristorante: '+error.message);return;}
  if(!r){setRestaurant(null);return;} setRestaurant(r as Restaurant); setMenuLayout(r.menu_layout==='luxury_custom'?'luxury':(['bar','gallery','mediterraneo','whitegold'].includes(r.menu_layout||'')?'luxury':(r.menu_layout||'luxury'))); setRName(r.name); setBrandText(r.brand_text||''); setMenuNoticeText(r.menu_notice_text||''); setMenuNoticeTextColor(r.menu_notice_text_color||'#d8c49a'); setRNameEn(r.name_en||''); setRDescriptionEn(r.description_en||'');
  const [c,i]=await Promise.all([supabase.from('categories').select('id,name,name_en,parent_id,language').eq('restaurant_id',r.id).order('sort_order'),supabase.from('menu_items').select('id,name,name_en,description,description_en,price,price_en,category_id,is_available,image_url,language').eq('restaurant_id',r.id).order('sort_order')]);
  if(c.error||i.error){setMessage(c.error?.message||i.error?.message||'Errore caricamento menu');return;} setCategories((c.data||[]) as Category[]); setItems((i.data||[]) as Item[]);
  const origin=window.location.origin; setQr(await QRCode.toDataURL(`${origin}/menu/${r.slug}`,{width:240,margin:2}));
 }
 useEffect(()=>{ if(!supabase)return; supabase.auth.getSession().then(({data})=>{if(data.session)load(data.session.user.id)}); },[]);
 async function auth(){if(!supabase){setMessage('Configura prima il file .env.local');return;}setBusy(true);setMessage('');const result=mode==='signup'?await supabase.auth.signUp({email,password}):await supabase.auth.signInWithPassword({email,password});setBusy(false);if(result.error){setMessage(result.error.message);return;}if(mode==='signup'&&!result.data.session){setMessage('Registrazione avviata: controlla la posta e conferma l’indirizzo email. Poi torna qui e accedi.');return;}if(result.data.user){await load(result.data.user.id);setMessage('');}}
 async function createRestaurant(){if(!supabase||!rName.trim())return;setBusy(true);const slug=(rName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'ristorante')+'-'+Math.random().toString(36).slice(2,7);const {data:u}=await supabase.auth.getUser();if(!u.user){setMessage('Sessione scaduta: accedi di nuovo.');setBusy(false);return;}const {data,error}=await supabase.from('restaurants').insert({owner_id:u.user.id,name:rName.trim(),slug,is_published:false}).select().single();setBusy(false);if(error){setMessage('Non riesco a creare il ristorante: '+error.message);return;}await load(u.user.id);}
 async function moveCategoryToPosition(categoryId:string,requestedPosition:number){
  if(!supabase||!restaurant||!Number.isFinite(requestedPosition))return;
  const category=categories.find(c=>c.id===categoryId);if(!category)return;
  const siblings=categories.filter(c=>c.language===category.language&&c.parent_id===category.parent_id);
  const from=siblings.findIndex(c=>c.id===categoryId);if(from<0)return;
  const position=Math.max(1,Math.min(siblings.length,Math.trunc(requestedPosition))),to=position-1;
  if(from===to){await load();return;}
  const reordered=[...siblings],moved=reordered.splice(from,1)[0];reordered.splice(to,0,moved);
  setMessage('Salvataggio nuovo ordine…');
  // Verifica che il database abbia davvero modificato ogni riga: RLS può restituire zero righe senza errore.
  for(let index=0;index<reordered.length;index++){
   const {data,error}=await supabase.from('categories').update({sort_order:-(index+1)}).eq('id',reordered[index].id).eq('restaurant_id',restaurant.id).select('id').maybeSingle();
   if(error||!data){setMessage('Ordine non salvato: il database non ha modificato la categoria "'+reordered[index].name+'". Controllare i permessi UPDATE delle categorie (RLS).');await load();return;}
  }
  for(let index=0;index<reordered.length;index++){
   const {data,error}=await supabase.from('categories').update({sort_order:index+1}).eq('id',reordered[index].id).eq('restaurant_id',restaurant.id).select('id').maybeSingle();
   if(error||!data){setMessage('Ordine non salvato: il database non ha confermato la nuova posizione di "'+reordered[index].name+'". Controllare i permessi UPDATE delle categorie (RLS).');await load();return;}
  }
  const {data:verified,error:verifyError}=await supabase.from('categories').select('id,sort_order').eq('restaurant_id',restaurant.id).in('id',reordered.map(c=>c.id)).order('sort_order');
  if(verifyError||!verified||verified.length!==reordered.length||verified.some((row,index)=>row.id!==reordered[index].id||row.sort_order!==index+1)){
   setMessage('Il database non ha mantenuto il nuovo ordine. Verifica delle posizioni non riuscita.');
   await load();return;
  }
  setMessage('Ordine categorie salvato e verificato.');
  await load();
 }
async function addCategory(){if(!supabase||!restaurant||!newCat.trim())return;const {error}=await supabase.from('categories').insert({restaurant_id:restaurant.id,name:newCat.trim(),name_en:newCatEn.trim()||null,parent_id:newParentCat||null,sort_order:categories.filter(c=>c.language==='it').length,language:'it'});if(error){setMessage(error.message);return;}setNewCat('');setNewCatEn('');setNewParentCat('');await load();}
 async function addItem(){if(!supabase||!restaurant||!name.trim()||price==='')return;const {error}=await supabase.from('menu_items').insert({restaurant_id:restaurant.id,name:name.trim(),name_en:nameEn.trim()||null,description:desc.trim(),description_en:descEn.trim()||null,price:Number(price),category_id:catId||null,is_available:true,sort_order:items.filter(i=>i.language==='it').length,language:'it'});if(error){setMessage(error.message);return;}setName('');setNameEn('');setDesc('');setDescEn('');setPrice('');await load();}
 async function resetMenuLanguage(language:'it'|'en'){
  if(!supabase||!restaurant||resettingMenuLanguage)return;
  const label=language==='it'?'ITALIANO':'INGLESE';
  if(!window.confirm('ATTENZIONE: vuoi davvero ripristinare da zero il menu '+label+'? Prodotti, categorie e foto esclusive del menu scelto verranno eliminati. Questa operazione non si può annullare.'))return;
  if(!window.confirm('ULTIMA CONFERMA: eliminare definitivamente tutti i contenuti del menu '+label+' e le relative foto?'))return;
  setResettingMenuLanguage(language);setMessage('Ripristino menu '+label+' in corso…');
  try{
   const targetItems=items.filter(item=>language==='it'?item.language==='it':item.language==='en');
   const targetCategories=categories.filter(category=>language==='it'?category.language==='it':category.language==='en');
   const targetImageUrls=targetItems.map(item=>item.image_url).filter((url):url is string=>!!url);
   const targetCategoryIds=targetCategories.map(category=>category.id);
   if(language==='it'){
    if(targetCategoryIds.length){
     const {error}=await supabase.from('menu_items').update({category_id:null}).eq('restaurant_id',restaurant.id).eq('language','en').in('category_id',targetCategoryIds);
     if(error)throw error;
    }
    const {error:itemError}=await supabase.from('menu_items').delete().eq('restaurant_id',restaurant.id).eq('language','it');
    if(itemError)throw itemError;
    const childIds=targetCategories.filter(category=>!!category.parent_id).map(category=>category.id);
    const rootIds=targetCategories.filter(category=>!category.parent_id).map(category=>category.id);
    if(childIds.length){const {error}=await supabase.from('categories').delete().eq('restaurant_id',restaurant.id).in('id',childIds);if(error)throw error;}
    if(rootIds.length){const {error}=await supabase.from('categories').delete().eq('restaurant_id',restaurant.id).in('id',rootIds);if(error)throw error;}
   }else{
    const {error:translatedItemsError}=await supabase.from('menu_items').update({name_en:null,description_en:null,price_en:null}).eq('restaurant_id',restaurant.id).eq('language','it');
    if(translatedItemsError)throw translatedItemsError;
    const {error:translatedCategoriesError}=await supabase.from('categories').update({name_en:null}).eq('restaurant_id',restaurant.id).eq('language','it');
    if(translatedCategoriesError)throw translatedCategoriesError;
    const {error:noticeError}=await supabase.from('restaurants').update({menu_notice_text_en:null}).eq('id',restaurant.id);
    if(noticeError)throw noticeError;
    const {error:itemError}=await supabase.from('menu_items').delete().eq('restaurant_id',restaurant.id).eq('language','en');
    if(itemError)throw itemError;
    const childIds=targetCategories.filter(category=>!!category.parent_id).map(category=>category.id);
    const rootIds=targetCategories.filter(category=>!category.parent_id).map(category=>category.id);
    if(childIds.length){const {error}=await supabase.from('categories').delete().eq('restaurant_id',restaurant.id).in('id',childIds);if(error)throw error;}
    if(rootIds.length){const {error}=await supabase.from('categories').delete().eq('restaurant_id',restaurant.id).in('id',rootIds);if(error)throw error;}
   }
   const {data:remaining,error:remainingError}=await supabase.from('menu_items').select('image_url').eq('restaurant_id',restaurant.id);
   if(remainingError)throw remainingError;
   const remainingUrls=new Set((remaining||[]).map((item:any)=>item.image_url).filter(Boolean));
   const paths=[...new Set(targetImageUrls.filter(url=>!remainingUrls.has(url)).map(url=>{
    try{const parsed=new URL(url);const marker='/storage/v1/object/public/menu-backgrounds/';const index=parsed.pathname.indexOf(marker);return index>=0?decodeURIComponent(parsed.pathname.slice(index+marker.length)):null;}catch{return null;}
   }).filter((path):path is string=>!!path&&path.startsWith(restaurant.id+'/')))];
   if(paths.length){const {error:storageError}=await supabase.storage.from('menu-backgrounds').remove(paths);if(storageError)throw storageError;}
   setEditingItemId(null);setEditingEnglishItemId(null);setEditingTranslatedItemId(null);
   await load();
   setMessage('Menu '+label+' ripristinato. Sono stati eliminati i contenuti e le foto non più utilizzate. Impostazioni, account e abbonamento sono rimasti invariati.');
  }catch(error){setMessage('Ripristino non completato: '+(error instanceof Error?error.message:String(error))+'. Controlla il menu prima di riprovare.');await load();}
  finally{setResettingMenuLanguage(null);}
 }
 async function translateMenuToEnglish(){
  if(!supabase||!restaurant||translationBusy)return;
  const italianCategories=categories.filter(c=>c.language==='it');
  const italianItems=items.filter(i=>i.language==='it');
  if(!italianCategories.length&&!italianItems.length){setMessage('Il menu italiano è vuoto.');return;}
  setTranslationBusy(true);setMessage('Preparazione traduzione…');
  try{
   const sessionResult=await supabase.auth.getSession();
   const token=sessionResult.data.session?.access_token;
   if(!token)throw new Error('Sessione scaduta. Accedi di nuovo.');
   const translate=async(text:string)=>{
    if(!text?.trim())return '';
    const translateLine=async(line:string)=>{
     if(!line.trim())return '';
     const words=line.trim().split(/\s+/);const chunks:string[]=[];let chunk='';
     for(const word of words){
      const candidate=chunk?chunk+' '+word:word;
      if(new TextEncoder().encode(candidate).length>450&&chunk){chunks.push(chunk);chunk=word;}
      else chunk=candidate;
     }
     if(chunk)chunks.push(chunk);
     const translated:string[]=[];
     for(const part of chunks){
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),20000);
      try{
       const response=await fetch('/api/translate-menu',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({text:part}),signal:controller.signal});
       const result=await response.json();
       if(!response.ok)throw new Error(result.error||'Servizio di traduzione non disponibile.');
       if(typeof result.translation!=='string')throw new Error('Il servizio non ha restituito una traduzione valida.');
       translated.push(result.translation);
      }catch(error){
       if(error instanceof Error&&error.name==='AbortError')throw new Error('Il servizio di traduzione sta impiegando troppo tempo. Riprova tra qualche minuto.');
       throw error;
      }finally{clearTimeout(timeout);}
     }
     return translated.join(' ');
    };
    return (await Promise.all(text.split(/\r?\n/).map(translateLine))).join('\n');
   };
   const categoryUpdates:{id:string;name_en:string}[]=[];
   const itemUpdates:{id:string;name_en:string;description_en:string|null}[]=[];
   const translatedNotice=restaurant.menu_notice_text?.trim()?await translate(restaurant.menu_notice_text):null;
   let completed=0;const total=italianCategories.length+italianItems.length+(restaurant.menu_notice_text?.trim()?1:0);
   for(const category of italianCategories){
    const translatedName=category.name_en?.trim()||await translate(category.name);
    categoryUpdates.push({id:category.id,name_en:translatedName});
    completed++;setMessage('Traduzione in corso… '+completed+'/'+total);
   }
   for(const item of italianItems){
    const translatedName=item.name_en?.trim()||await translate(item.name);
    const translatedDescription=item.description_en?.trim()||(item.description?.trim()?await translate(item.description):null);
    itemUpdates.push({id:item.id,name_en:translatedName,description_en:translatedDescription});
    completed++;setMessage('Traduzione in corso… '+completed+'/'+total);
   }
   if(translatedNotice){const {error}=await supabase.from('restaurants').update({menu_notice_text_en:translatedNotice}).eq('id',restaurant.id);if(error)throw new Error('Errore salvataggio riquadro informativo inglese: '+error.message);}
   for(const update of categoryUpdates){
    const {error}=await supabase.from('categories').update({name_en:update.name_en}).eq('id',update.id).eq('language','it');
    if(error)throw new Error('Errore salvataggio categoria: '+error.message);
   }
   for(const update of itemUpdates){
    const {error}=await supabase.from('menu_items').update({name_en:update.name_en,description_en:update.description_en}).eq('id',update.id).eq('language','it');
    if(error)throw new Error('Errore salvataggio piatto: '+error.message);
   }
   setMessage('Traduzione completata, incluso il riquadro informativo. Il menu italiano è rimasto invariato.');
   await load();
  }catch(error){setMessage('Traduzione non completata: '+(error instanceof Error?error.message:String(error)));}
  finally{setTranslationBusy(false);}
 }
 async function addEnglishCategory(){if(!supabase||!restaurant||!enCat.trim())return;const {error}=await supabase.from('categories').insert({restaurant_id:restaurant.id,name:enCat.trim(),name_en:enCat.trim(),parent_id:enParentCat||null,sort_order:categories.filter(c=>c.language==='en').length,language:'en'});if(error){setMessage(error.message);return;}setEnCat('');setEnParentCat('');await load();}
 async function addEnglishItem(){if(!supabase||!restaurant||!enItem.trim()||enPrice==='')return;const {error}=await supabase.from('menu_items').insert({restaurant_id:restaurant.id,name:enItem.trim(),name_en:enItem.trim(),description:enDesc.trim()||null,description_en:enDesc.trim()||null,price:Number(enPrice),category_id:enCatId||null,is_available:true,sort_order:items.filter(i=>i.language==='en').length,language:'en'});if(error){setMessage(error.message);return;}setEnItem('');setEnDesc('');setEnPrice('');await load();}
 async function startEditCategory(category:Category,language:'it'|'en'='it'){setEditingCategoryId(category.id);setEditingCategoryLanguage(language);setCategoryEditName(language==='en'&&category.language==='it'?(category.name_en||''):category.name);}
 async function saveCategoryName(category:Category,language:'it'|'en'){if(!supabase||!restaurant||!categoryEditName.trim())return;const value=categoryEditName.trim();const updates=language==='en'?(category.language==='it'?{name_en:value}:{name:value,name_en:value}):{name:value};const {data,error}=await supabase.from('categories').update(updates).eq('id',category.id).eq('restaurant_id',restaurant.id).select('id').maybeSingle();if(error){setMessage('Rinomina non riuscita: '+error.message);return;}if(!data){setMessage('Categoria non aggiornata. Controlla i permessi di modifica.');return;}setEditingCategoryId(null);setCategoryEditName('');setEditingCategoryLanguage('it');setMessage('Nome categoria aggiornato.');await load();}
 async function removeCategory(id:string){if(!supabase||!window.confirm('Vuoi eliminare questa categoria?'))return;const category=categories.find(c=>c.id===id);const hasChildren=categories.some(c=>c.parent_id===id);const hasItems=items.some(i=>i.category_id===id);if(hasChildren||hasItems){setMessage('Per eliminare “'+(category?.name||'questa categoria')+'”, elimina prima i suoi sottomenu e i piatti associati.');return;}setMessage('Eliminazione categoria in corso…');const {data,error}=await supabase.from('categories').delete().eq('id',id).select('id');if(error){setMessage('Eliminazione non riuscita: '+error.message);return;}if(!data||data.length===0){setMessage('Supabase non ha eliminato la categoria. Verifichiamo i permessi DELETE della tabella categories.');return;}setMessage('Categoria eliminata correttamente.');await load();}
 async function startEditItem(i:Item){setEditingItemId(i.id);setName(i.name);setDesc(i.description||'');setPrice(String(i.price));setCatId(i.category_id||'');document.getElementById('menu')?.scrollIntoView({behavior:'smooth'});}
 async function saveItemEdit(){if(!supabase||!editingItemId||!name.trim()||price==='')return;const {error}=await supabase.from('menu_items').update({name:name.trim(),description:desc.trim(),price:Number(price),category_id:catId||null}).eq('id',editingItemId);if(error){setMessage('Errore modifica piatto: '+error.message);return;}setEditingItemId(null);setName('');setDesc('');setPrice('');setCatId('');setMessage('Piatto aggiornato.');await load();}
 async function startEditEnglishItem(i:Item){const translated=i.language==='it';setEditingEnglishItemId(translated?null:i.id);setEditingTranslatedItemId(translated?i.id:null);setEnItem(translated?(i.name_en||''):i.name);setEnDesc(translated?(i.description_en||''):i.description||'');setEnPrice(String(translated?(i.price_en??i.price):i.price));setEnCatId(i.category_id||'');setMessage(translated?'Modifica della versione inglese: le modifiche saranno salvate solo nei campi inglesi.':'Modifica del piatto inglese: cambia i campi nel modulo qui sotto e premi SALVA MODIFICHE.');setTimeout(()=>document.getElementById('english-item-form')?.scrollIntoView({behavior:'smooth',block:'center'}),100);}
 async function saveEnglishItemEdit(){if(!supabase||!editingEnglishItemId||!enItem.trim()||enPrice==='')return;const {error}=await supabase.from('menu_items').update({name:enItem.trim(),name_en:enItem.trim(),description:enDesc.trim(),description_en:enDesc.trim(),price:Number(enPrice),category_id:enCatId||null}).eq('id',editingEnglishItemId);if(error){setMessage('Errore modifica piatto inglese: '+error.message);return;}setEditingEnglishItemId(null);setEditingTranslatedItemId(null);setEnItem('');setEnDesc('');setEnPrice('');setEnCatId('');setMessage('Piatto inglese aggiornato.');await load();}
 async function saveTranslatedItemEdit(){if(!supabase||!editingTranslatedItemId||!enItem.trim()||enPrice==='')return;const {error}=await supabase.from('menu_items').update({name_en:enItem.trim(),description_en:enDesc.trim(),price_en:Number(enPrice)}).eq('id',editingTranslatedItemId).eq('language','it');if(error){setMessage('Errore modifica traduzione: '+error.message);return;}setEditingTranslatedItemId(null);setEnItem('');setEnDesc('');setEnPrice('');setMessage('Nome, descrizione e prezzo inglese aggiornati. Il menu italiano resta invariato.');await load();}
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
 async function saveBrandText(){if(!supabase||!restaurant)return;const value=brandText.trim();const {error}=await supabase.from('restaurants').update({brand_text:value||null}).eq('id',restaurant.id);if(error){setMessage('Testo sotto il logo non salvato: '+error.message);return;}setRestaurant({...restaurant,brand_text:value||null});setMessage('Testo sotto il logo aggiornato.');}
 async function saveMenuNoticeText(){if(!supabase||!restaurant)return;const value=menuNoticeText.trim();const {error}=await supabase.from('restaurants').update({menu_notice_text:value||null,menu_notice_text_color:menuNoticeTextColor}).eq('id',restaurant.id);if(error){setMessage('Riquadro informativo non salvato: '+error.message);return;}setRestaurant({...restaurant,menu_notice_text:value||null,menu_notice_text_color:menuNoticeTextColor});setMessage('Riquadro informativo del menu aggiornato.');}
 async function togglePublish(){if(!supabase||!restaurant)return;const next=!restaurant.is_published;const {error}=await supabase.from('restaurants').update({is_published:next}).eq('id',restaurant.id);if(error){setMessage(error.message);return;}await load();setMessage(next?'Menu pubblicato.':'Menu non pubblicato.');}
 async function startCheckout(){if(!supabase)return;setCheckoutBusy(true);setMessage('');try{const {data,error}=await supabase.auth.getSession();if(error||!data.session){setMessage('Sessione non valida: esci e accedi di nuovo.');return;}const response=await fetch('/api/stripe/checkout',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token}});const result=await response.json();if(!response.ok||!result.url){setMessage(result.error||'Non riesco ad avviare il pagamento.');return;}window.location.href=result.url;}catch{setMessage('Errore di collegamento con il pagamento. Riprova.');}finally{setCheckoutBusy(false);}}
 async function openBillingPortal(){if(!supabase){setMessage('Connessione al servizio non disponibile. Ricarica la pagina.');return;}setPortalBusy(true);setMessage('Collegamento a Stripe in corso…');try{const {data,error}=await supabase.auth.getSession();if(error)throw new Error('Errore sessione: '+error.message);if(!data.session)throw new Error('Sessione non valida: esci e accedi di nuovo.');const response=await fetch('/api/stripe/portal',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token}});const raw=await response.text();let result:any={};try{result=raw?JSON.parse(raw):{};}catch{throw new Error('Il server ha risposto in modo non valido (HTTP '+response.status+').');}if(!response.ok||!result.url)throw new Error(result.error||'Errore server HTTP '+response.status+'.');setMessage('Apertura della pagina Stripe…');window.location.assign(result.url);}catch(err){setMessage(err instanceof Error?err.message:'Errore imprevisto durante il collegamento a Stripe.');}finally{setPortalBusy(false);}}
 async function logout(){await supabase?.auth.signOut();setRestaurant(null);setUser('');setItems([]);setCategories([]);setMessage('Hai effettuato la disconnessione.');}
 async function deleteAccount(){
  if(!supabase||deletingAccount)return;
  if(!window.confirm('Vuoi eliminare definitivamente il tuo account MENU QR PREMIUM? Questa operazione non si può annullare.'))return;
  const confirmation=window.prompt('Per confermare, scrivi ELIMINA in maiuscolo.');
  if(confirmation!=='ELIMINA'){setMessage('Eliminazione annullata.');return;}
  setDeletingAccount(true);setMessage('Eliminazione in corso. Attendi la conferma del server…');
  try{
   const sessionResult=await supabase.auth.getSession();
   if(sessionResult.error||!sessionResult.data.session)throw new Error('Sessione non valida. Accedi di nuovo.');
   const response=await fetch('/api/account/delete',{
    method:'POST',
    headers:{Authorization:'Bearer '+sessionResult.data.session.access_token}
   });
   const raw=await response.text();
   let result:any={};
   try{result=raw?JSON.parse(raw):{};}catch{throw new Error('Il server ha risposto in modo non valido (HTTP '+response.status+').');}
   if(!response.ok)throw new Error(result.error||'Eliminazione non riuscita (HTTP '+response.status+').');
   setRestaurant(null);setItems([]);setCategories([]);setSubscription(null);
   if(result.adminAccessPreserved){
    setMessage('Dati Manager eliminati. Accesso ADMIN mantenuto.');
    window.location.replace('/admin');
    return;
   }
   setMessage('Account eliminato. Disconnessione…');
   await supabase.auth.signOut({scope:'local'});
   setUser('');
   window.location.replace('/');
  }catch(err){
   const detail=err instanceof Error?err.message:'Errore durante l’eliminazione account.';
   setMessage(detail);
   setDeletingAccount(false);
  }
 }
 if(!supabase)return <main className="wrap"><section className="panel"><h1>Configurazione necessaria</h1><p>Controlla il file .env.local e riavvia il server con npm run dev.</p></section></main>;
 return <main className="wrap"><header><div className="mark">MENU <span>QR</span> PREMIUM</div><p>IL TUO MENU DIGITALE, SEMPRE AGGIORNATO</p></header>
 {!user?<section className="panel auth"><h1>Manager</h1><p className="sub">Accedi o crea l’account del tuo ristorante.</p><div className="tabs"><button onClick={()=>setMode('login')} className={mode==='login'?'active':''}>ACCEDI</button><button onClick={()=>setMode('signup')} className={mode==='signup'?'active':''}>REGISTRATI</button></div><label>Email</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="nome@ristorante.it"/><label>Password</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Almeno 8 caratteri"/><button className="gold" disabled={busy} onClick={auth}>{busy?'ATTENDI…':mode==='signup'?'CREA ACCOUNT':'ACCEDI'}</button>{message&&<p className="message">{message}</p>}<PasswordTools initialEmail={email}/></section>:<section className="dash"><nav className="topnav"><div className="topnav-brand">MENU <span>QR</span> PREMIUM</div><div className="topnav-links"><a href="#overview" className="topnav-link selected">Dashboard</a><button type="button" className="topnav-link selected" onClick={()=>restaurant?.slug && window.open(`/menu/${restaurant.slug}?print=1`,'_blank','noopener,noreferrer')}>SCARICA PDF</button><a href="#restaurant" className="topnav-link">Ristorante</a><a href="#menu" className="topnav-link">Gestione menu ITA</a><a href="#menu-inglese" className="topnav-link">Gestione menu inglese</a><a href="#qr" className="topnav-link">QR Code</a></div></nav><div className="dashboard-main"><div className="topline" id="overview"><div><span className="eyebrow">AREA RISERVATA</span><h1>Benvenuto nel Manager</h1><p className="muted">{user}</p></div><div className="topline-actions"><button className="delete" disabled={deletingAccount} onClick={deleteAccount}>{deletingAccount?"ELIMINAZIONE…":"ELIMINA ACCOUNT"}</button><button className="ghost" onClick={logout}>Esci</button></div></div>
<div className="card subscription-card" id="subscription">
  <span className="eyebrow">IL MIO ABBONAMENTO</span>
  <p>Data di scadenza: <strong>{subscription?.trial_ends_at ? new Date(subscription.trial_ends_at).toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' }) : 'Non disponibile'}</strong></p>
  <p>Giorni rimanenti: <strong>{subscription?.trial_ends_at ? Math.max(0, Math.ceil((new Date(subscription.trial_ends_at).getTime() - Date.now()) / 86400000)) : '—'}</strong></p>
</div>
  <PasswordTools authenticated initialEmail={user}/>
  {!restaurant?<div className="card"><h2>Crea il tuo ristorante</h2><p className="muted">Questo sarà lo spazio privato in cui gestirai il menu.</p><label>Nome del ristorante</label><input value={rName} onChange={e=>setRName(e.target.value)} placeholder="Es. Trattoria da Mario"/><button className="gold" disabled={busy||!rName.trim()} onClick={createRestaurant}>CREA RISTORANTE</button></div>:<>
 <div className="card layout-picker"><span className="eyebrow">PERSONALIZZA IL MENU</span><h2>Scegli lo stile del menu</h2><p className="muted">Scegli uno dei dodici layout. La scelta modifica solo la grafica: piatti, prezzi, categorie, lingue, fotografie e QR code restano invariati.</p><div className="layout-options">
{[{id:'luxury',name:'LUXURY DEFAULT',desc:'Nero e oro · originale protetto'},{id:'minimal',name:'MINIMAL',desc:'Bianco e beige, pulito e luminoso'},{id:'trattoria',name:'TRATTORIA',desc:'Rustico, caldo e tradizionale'},{id:'modern',name:'MODERN',desc:'Colorato, contemporaneo e dinamico'},{id:'red',name:'ROYAL RED',desc:'Rosso rubino, avorio e dettagli eleganti'},{id:'grey',name:'URBAN GREY',desc:'Grigio antracite, argento e stile moderno'},{id:'blue',name:'ROYAL BLUE',desc:'Blu notte, avorio e dettagli oro'},{id:'ocean',name:'OCEAN BLUE',desc:'Blu oceano, azzurro e bianco luminoso'},{id:'emerald',name:'EMERALD GREEN',desc:'Verde smeraldo, crema e oro'},{id:'copper',name:'BLACK COPPER',desc:'Nero profondo e dettagli rame'},{id:'purple',name:'ROYAL PURPLE',desc:'Viola regale e argento'},{id:'japan',name:'JAPAN STYLE',desc:'Nero, rosso e beige giapponese'}].map(option=><button type="button" key={option.id} className={'layout-option '+(menuLayout===option.id?'selected':'')+(option.id==='luxury'?' protected':'')} onClick={()=>setMenuLayout(option.id)}><span className={'layout-swatch layout-swatch-'+option.id}><i></i><i></i><i></i></span><strong>{option.name}</strong><small>{option.desc}</small><span className="layout-choice">{menuLayout===option.id?'SELEZIONATO':'SCEGLI QUESTO'}</span></button>)}
</div><div className="menu-actions"><button className="gold action-button" disabled={layoutBusy||!menuLayout} onClick={saveMenuLayout}>{layoutBusy?'SALVATAGGIO…':'APPLICA STILE AL MENU'}</button></div></div>
 <div className="card" id="restaurant"><div className="cardhead"><div><span className="eyebrow">IL TUO RISTORANTE</span><h2>{restaurant.name}</h2></div><span className={restaurant.is_published?'status on':'status'}>{restaurant.is_published?'PUBBLICATO':'BOZZA'}</span></div><label>Nome attività</label><input value={rName} onChange={e=>setRName(e.target.value)}/><button className="ghost" onClick={saveRestaurant}>Salva nome</button><label>Testo sotto il logo (facoltativo)</label><input value={brandText} onChange={e=>setBrandText(e.target.value)} placeholder="Es. Cucina tipica siciliana · Dal 1985"/><button className="ghost" onClick={saveBrandText}>Salva testo</button><p className="muted">Questo testo apparirà sotto il logo, senza sostituire il nome del ristorante in copertina.</p><label>Riquadro informativo del menu (facoltativo)</label><textarea rows={3} value={menuNoticeText} onChange={e=>setMenuNoticeText(e.target.value)} placeholder="Es. Coperto € 2,00 a persona · Supplementi disponibili su richiesta"/><div className="inline" style={{alignItems:'center',gap:12,marginTop:12}}><div><label>Colore del testo nel riquadro</label><input type="color" value={menuNoticeTextColor} onChange={e=>setMenuNoticeTextColor(e.target.value)} style={{width:64,height:42,padding:3,cursor:'pointer'}}/></div><span className="muted">Scegli il colore che preferisci.</span></div><button className="ghost" onClick={saveMenuNoticeText}>Salva riquadro informativo</button><p className="muted">Il colore scelto verrà applicato solo al testo del riquadro informativo.</p><label>Logo del ristorante</label>{restaurant.logo_url&&<div className="restaurant-logo-preview"><img src={restaurant.logo_url} alt="Logo attuale" style={{maxWidth:140,maxHeight:100,objectFit:'contain',display:'block',marginBottom:10}}/></div>}<div className="logo-upload-box"><label className="photo-upload-label logo-select-label"> {logoFile?logoFile.name:'SELEZIONA LOGO'} <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setLogoFile(e.target.files?.[0]||null)}/></label><p className="muted">Scegli un’immagine dal computer (JPG, PNG o WEBP, massimo 3 MB).</p></div><div className="menu-actions">{logoFile&&<button className="gold action-button" disabled={logoBusy} onClick={()=>uploadRestaurantLogo(logoFile)}>{logoBusy?'CARICAMENTO…':'CARICA LOGO'}</button>}{restaurant.logo_url&&<button className="ghost action-button" disabled={logoBusy} onClick={removeRestaurantLogo}>RIMUOVI LOGO</button>}</div><p className="muted">JPG, PNG o WEBP · massimo 3 MB. Il logo comparirà nell’intestazione del menu pubblico.</p><div className="restaurant-cover-tools"><label>Copertina del menu</label>{restaurant.background_url&&<img className="restaurant-cover-preview" src={restaurant.background_url} alt="Copertina attuale"/>}<label className="photo-upload-label logo-select-label">{coverFile?coverFile.name:'SELEZIONA COPERTINA'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setCoverFile(e.target.files?.[0]||null)}/></label><p className="muted">Scegli una foto larga per la parte alta del menu (JPG, PNG o WEBP, massimo 5 MB).</p><div className="menu-actions">{coverFile&&<button className="gold action-button" disabled={coverBusy} onClick={()=>uploadRestaurantCover(coverFile)}>{coverBusy?'CARICAMENTO…':'CARICA COPERTINA'}</button>}{restaurant.background_url&&<button className="ghost action-button" disabled={coverBusy} onClick={removeRestaurantCover}>RIMUOVI COPERTINA</button>}</div></div><p className="muted">Indirizzo menu: {typeof window!=='undefined'?window.location.origin:''}/menu/{restaurant.slug}</p><div className="menu-actions"><button className="gold action-button" onClick={togglePublish}>{restaurant.is_published?'NASCONDI MENU':'PUBBLICA MENU'}</button><button className="ghost action-button preview-button" onClick={()=>setShowPreview(v=>!v)}>{showPreview?'CHIUDI ANTEPRIMA':'ANTEPRIMA MENU'}</button></div></div>
{showPreview&&<div className="card preview-card"><div className="preview-top"><span className="eyebrow">ANTEPRIMA CLIENTE</span><span className="preview-tag">MENU DIGITALE</span></div><div className="preview-heading"><h2>{restaurant.name}</h2><p>Benvenuti · Il nostro menu</p></div>{categories.filter(c=>!c.parent_id).map(c=><section className="preview-category" key={c.id}><h3>{c.name}</h3>{categories.filter(x=>x.parent_id===c.id).map(x=><div key={x.id}><h4 className="preview-subcategory">{x.name}</h4>{items.filter(i=>i.category_id===x.id).map(i=><div className="preview-item" key={i.id}><div className="preview-item-copy">{i.image_url&&<img className="preview-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<strong>{i.name}</strong>{i.description&&<p>{i.description}</p>}</div><b>€ {Number(i.price).toFixed(2)}</b></div>)}</div>)}{items.filter(i=>i.category_id===c.id).map(i=><div className="preview-item" key={i.id}><div className="preview-item-copy"><strong>{i.name}</strong>{i.description&&<p>{i.description}</p>}</div><b>€ {Number(i.price).toFixed(2)}</b></div>)}</section>)}{items.filter(i=>!i.category_id||!categories.some(c=>c.id===i.category_id)).length>0&&<section className="preview-category"><h3>Altri piatti</h3>{items.filter(i=>!i.category_id||!categories.some(c=>c.id===i.category_id)).map(i=><div className="preview-item" key={i.id}><div className="preview-item-copy"><strong>{i.name}</strong>{i.description&&<p>{i.description}</p>}</div><b>€ {Number(i.price).toFixed(2)}</b></div>)}</section>}{items.length===0&&<p className="muted">Il menu non contiene ancora piatti.</p>}</div>}
 <div className="card italian-manager" id="menu"><span className="eyebrow">MENU ITALIANO</span><h2>MENU IN ITALIANO</h2><div className="grid" id="menu-forms"><div className="card"><h2>Categorie e sottomenu</h2><button className="delete" disabled={!!resettingMenuLanguage} onClick={()=>resetMenuLanguage("it")}>{resettingMenuLanguage==="it"?"RIPRISTINO IN CORSO…":"RIPRISTINA MENU ITALIANO DA ZERO"}</button><label>Nome categoria o sottomenu (italiano)</label><input value={newCat} onChange={e=>setNewCat(e.target.value)} placeholder="Es. Pizze, Classiche..."/><label>Inserisci come sottomenu di</label><select value={newParentCat} onChange={e=>setNewParentCat(e.target.value)}><option value="">Categoria principale</option>{categories.filter(c=>c.language==='it'&&!c.parent_id).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="gold" onClick={addCategory}>AGGIUNGI CATEGORIA</button><ul className="simple">{categories.filter(c=>c.language==='it'&&!c.parent_id).map(c=><li key={c.id}> <input key={c.id+":"+categories.filter(item=>item.language===c.language&&item.parent_id===c.parent_id).findIndex(item=>item.id===c.id)} aria-label="Posizione categoria" title="Modifica il numero e premi Invio" type="number" min="1" max={categories.filter(item=>item.language===c.language&&item.parent_id===c.parent_id).length} defaultValue={categories.filter(item=>item.language===c.language&&item.parent_id===c.parent_id).findIndex(item=>item.id===c.id)+1} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}} onBlur={e=>{const v=Number(e.currentTarget.value),max=categories.filter(item=>item.language===c.language&&item.parent_id===c.parent_id).length;if(v>=1&&v<=max)void moveCategoryToPosition(c.id,v);}} style={{width:58,marginRight:10,padding:'7px 5px',border:'1px solid #b89550',borderRadius:6,background:'#ffffff',color:'#24231e',fontWeight:700,textAlign:'center'}}/>{editingCategoryId===c.id&&editingCategoryLanguage==='it'?<><input className="category-rename-input" aria-label="Nuovo nome categoria" value={categoryEditName} onChange={e=>setCategoryEditName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')saveCategoryName(c,'it');if(e.key==='Escape'){setEditingCategoryId(null);setCategoryEditName('');}}}/><button className="gold category-rename-button" onClick={()=>saveCategoryName(c,'it')}>Salva</button><button className="ghost category-rename-button" onClick={()=>{setEditingCategoryId(null);setCategoryEditName('');}}>Annulla</button></>:<><strong>{c.name}</strong> <button className="ghost category-rename-button" onClick={()=>startEditCategory(c,'it')}>Rinomina</button></>}  <button className="delete" onClick={()=>removeCategory(c.id)}>Elimina</button><ul>{categories.filter(x=>x.language==='it'&&x.parent_id===c.id).map(x=><li key={x.id}> <input aria-label="Posizione categoria" title="Modifica il numero e premi Invio" type="number" min="1" max={categories.filter(item=>item.language===c.language&&item.parent_id===c.parent_id).length} defaultValue={categories.filter(item=>item.language===c.language&&item.parent_id===c.parent_id).findIndex(item=>item.id===c.id)+1} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}} onBlur={e=>{const v=Number(e.currentTarget.value),max=categories.filter(item=>item.language===c.language&&item.parent_id===c.parent_id).length;if(v>=1&&v<=max)void moveCategoryToPosition(c.id,v);}} style={{width:58,marginRight:10,padding:'7px 5px',border:'1px solid #b89550',borderRadius:6,background:'#ffffff',color:'#24231e',fontWeight:700,textAlign:'center'}}/>{editingCategoryId===x.id&&editingCategoryLanguage==='it'?<><input className="category-rename-input" aria-label="Nuovo nome sottocategoria" value={categoryEditName} onChange={e=>setCategoryEditName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')saveCategoryName(x,'it');if(e.key==='Escape'){setEditingCategoryId(null);setCategoryEditName('');}}}/><button className="gold category-rename-button" onClick={()=>saveCategoryName(x,'it')}>Salva</button><button className="ghost category-rename-button" onClick={()=>{setEditingCategoryId(null);setCategoryEditName('');}}>Annulla</button></>:<>{x.name} <button className="ghost category-rename-button" onClick={()=>startEditCategory(x,'it')}>Rinomina</button></>}  <button className="delete" onClick={()=>removeCategory(x.id)}>Elimina</button></li>)}</ul></li>)}</ul></div><div className="card"><h2>Aggiungi un piatto</h2><label>Nome piatto (italiano)</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="Pizza Margherita"/><label>Descrizione (italiano)</label><input value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Pomodoro, mozzarella, basilico"/><div className="inline"><div className="grow"><label>Prezzo (€)</label><input type="number" min="0" step="0.01" value={price} onChange={e=>setPrice(e.target.value)} placeholder="8.00"/></div><div className="grow"><label>Categoria</label><select value={catId} onChange={e=>setCatId(e.target.value)}><option value="">Nessuna</option>{categories.filter(c=>c.language==='it'&&!c.parent_id).map(c=><optgroup key={c.id} label={c.name}><option value={c.id}>{c.name} (principale)</option>{categories.filter(x=>x.language==='it'&&x.parent_id===c.id).map(x=><option key={x.id} value={x.id}>↳ {x.name}</option>)}</optgroup>)}</select></div></div><button className="gold" onClick={editingItemId?saveItemEdit:addItem}>{editingItemId?'SALVA MODIFICHE':'AGGIUNGI PIATTO'}</button>{editingItemId&&<button className="ghost" onClick={()=>{setEditingItemId(null);setName('');setDesc('');setPrice('');setCatId('');}}>ANNULLA</button>}</div></div><div className="card"><h2>Il tuo menu</h2>{items.filter(i=>i.language==='it').length===0?<p className="muted">Non hai ancora inserito piatti.</p>:<div className="menu-by-category">{categories.filter(c=>c.language==='it'&&!c.parent_id).map(c=>{const subcategories=categories.filter(x=>x.language==='it'&&x.parent_id===c.id);const categoryItems=items.filter(i=>i.language==='it'&&i.category_id===c.id);const hasSubItems=subcategories.some(x=>items.some(i=>i.language==='it'&&i.category_id===x.id));if(categoryItems.length===0&&!hasSubItems)return null;return <section className="menu-list-category" key={c.id}><h3>{c.name}</h3>{categoryItems.map(i=><div className="item" key={i.id}><div><strong>{i.name}</strong><p>{i.description}</p><div className="item-photo-tools">{i.image_url&&<img className="manager-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<label className="photo-upload-label">{photoBusyId===i.id?'CARICAMENTO…':i.image_url?'CAMBIA FOTO':'AGGIUNGI FOTO'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusyId===i.id} onChange={e=>{const file=e.target.files?.[0];if(file)uploadItemPhoto(i.id,file);e.currentTarget.value='';}}/></label>{i.image_url&&<button className="delete" disabled={photoBusyId===i.id} onClick={()=>removeItemPhoto(i.id)}>Rimuovi foto</button>}</div></div><b>€ {Number(i.price).toFixed(2)}</b><button className="ghost" onClick={()=>startEditItem(i)}>Modifica</button><button className="delete" onClick={()=>removeItem(i.id)}>Elimina</button></div>)}{subcategories.map(sc=>{const subItems=items.filter(i=>i.language==='it'&&i.category_id===sc.id);if(!subItems.length)return null;return <div className="menu-list-subcategory" key={sc.id}><h4>{sc.name}</h4>{subItems.map(i=><div className="item" key={i.id}><div><strong>{i.name}</strong><p>{i.description}</p><div className="item-photo-tools">{i.image_url&&<img className="manager-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<label className="photo-upload-label">{photoBusyId===i.id?'CARICAMENTO…':i.image_url?'CAMBIA FOTO':'AGGIUNGI FOTO'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusyId===i.id} onChange={e=>{const file=e.target.files?.[0];if(file)uploadItemPhoto(i.id,file);e.currentTarget.value='';}}/></label>{i.image_url&&<button className="delete" disabled={photoBusyId===i.id} onClick={()=>removeItemPhoto(i.id)}>Rimuovi foto</button>}</div></div><b>€ {Number(i.price).toFixed(2)}</b><button className="ghost" onClick={()=>startEditItem(i)}>Modifica</button><button className="delete" onClick={()=>removeItem(i.id)}>Elimina</button></div>)}</div>})}</section>})}{items.filter(i=>i.language==='it'&&(!i.category_id||!categories.some(c=>c.language==='it'&&c.id===i.category_id))).length>0?<section className="menu-list-category"><h3>Altri piatti</h3>{items.filter(i=>i.language==='it'&&(!i.category_id||!categories.some(c=>c.language==='it'&&c.id===i.category_id))).map(i=><div className="item" key={i.id}><div><strong>{i.name}</strong><p>{i.description}</p><div className="item-photo-tools">{i.image_url&&<img className="manager-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<label className="photo-upload-label">{photoBusyId===i.id?'CARICAMENTO…':i.image_url?'CAMBIA FOTO':'AGGIUNGI FOTO'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusyId===i.id} onChange={e=>{const file=e.target.files?.[0];if(file)uploadItemPhoto(i.id,file);e.currentTarget.value='';}}/></label>{i.image_url&&<button className="delete" disabled={photoBusyId===i.id} onClick={()=>removeItemPhoto(i.id)}>Rimuovi foto</button>}</div></div><b>€ {Number(i.price).toFixed(2)}</b><button className="ghost" onClick={()=>startEditItem(i)}>Modifica</button><button className="delete" onClick={()=>removeItem(i.id)}>Elimina</button></div>)}</section>:null}</div>}</div></div>
 <div className="card english-manager" id="menu-inglese"><span className="eyebrow">MENU INGLESE</span><h2>MENU IN INGLESE</h2><p className="muted">Puoi creare la versione inglese automaticamente partendo dal menu italiano. Le traduzioni già presenti non vengono sovrascritte.</p><button className="gold" onClick={translateMenuToEnglish} disabled={translationBusy}>{translationBusy?"TRADUZIONE IN CORSO…":"TRADUCI MENU ITALIANO IN INGLESE"}</button><p className="muted">Qui trovi categorie, sottocategorie e piatti tradotti dal menu italiano. Puoi continuare a gestire separatamente anche contenuti inglesi creati manualmente.</p><div className="grid"><div className="card"><h2>Categorie e sottomenu</h2><button className="delete" disabled={!!resettingMenuLanguage} onClick={()=>resetMenuLanguage("en")}>{resettingMenuLanguage==="en"?"RIPRISTINO IN CORSO…":"RIPRISTINA MENU INGLESE DA ZERO"}</button><label>Nome categoria o sottomenu</label><input value={enCat} onChange={e=>setEnCat(e.target.value)} placeholder="Es. Antipasti, Primi, Secondi..."/><label>Inserisci come sottomenu di</label><select value={enParentCat} onChange={e=>setEnParentCat(e.target.value)}><option value="">Categoria principale</option>{categories.filter(c=>(c.language==='en'||(c.language==='it'&&!!c.name_en?.trim()))&&!c.parent_id).map(c=><option key={c.id} value={c.id}>{c.language==='it'?c.name_en:c.name}</option>)}</select><button className="gold" onClick={addEnglishCategory}>AGGIUNGI CATEGORIA</button><ul className="simple">{categories.filter(c=>(c.language==='en'||(c.language==='it'&&!!c.name_en?.trim()))&&!c.parent_id).map(c=><li key={c.id}> <input aria-label="Posizione categoria" title="Modifica il numero e premi Invio" type="number" min="1" max={categories.filter(item=>item.language===c.language&&item.parent_id===c.parent_id).length} defaultValue={categories.filter(item=>item.language===c.language&&item.parent_id===c.parent_id).findIndex(item=>item.id===c.id)+1} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}} onBlur={e=>{const v=Number(e.currentTarget.value),max=categories.filter(item=>item.language===c.language&&item.parent_id===c.parent_id).length;if(v>=1&&v<=max)void moveCategoryToPosition(c.id,v);}} style={{width:58,marginRight:10,padding:'7px 5px',border:'1px solid #b89550',borderRadius:6,background:'#ffffff',color:'#24231e',fontWeight:700,textAlign:'center'}}/>{editingCategoryId===c.id&&editingCategoryLanguage==='en'?<><input className="category-rename-input" aria-label="Nuovo nome categoria" value={categoryEditName} onChange={e=>setCategoryEditName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')saveCategoryName(c,'en');if(e.key==='Escape'){setEditingCategoryId(null);setCategoryEditName('');}}}/><button className="gold category-rename-button" onClick={()=>saveCategoryName(c,'en')}>Salva</button><button className="ghost category-rename-button" onClick={()=>{setEditingCategoryId(null);setCategoryEditName('');}}>Annulla</button></>:<><strong>{c.language==='it'?c.name_en:c.name}</strong> <button className="ghost category-rename-button" onClick={()=>startEditCategory(c,'en')}>Rinomina</button></>}  <button className="delete" onClick={()=>removeCategory(c.id)}>Elimina</button><ul>{categories.filter(x=>(x.language==='en'||(x.language==='it'&&!!x.name_en?.trim()))&&x.parent_id===c.id).map(x=><li key={x.id}> <input aria-label="Posizione categoria" title="Modifica il numero e premi Invio" type="number" min="1" max={categories.filter(item=>item.language===c.language&&item.parent_id===c.parent_id).length} defaultValue={categories.filter(item=>item.language===c.language&&item.parent_id===c.parent_id).findIndex(item=>item.id===c.id)+1} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}} onBlur={e=>{const v=Number(e.currentTarget.value),max=categories.filter(item=>item.language===c.language&&item.parent_id===c.parent_id).length;if(v>=1&&v<=max)void moveCategoryToPosition(c.id,v);}} style={{width:58,marginRight:10,padding:'7px 5px',border:'1px solid #b89550',borderRadius:6,background:'#ffffff',color:'#24231e',fontWeight:700,textAlign:'center'}}/>{editingCategoryId===x.id&&editingCategoryLanguage==='en'?<><input className="category-rename-input" aria-label="Nuovo nome sottocategoria" value={categoryEditName} onChange={e=>setCategoryEditName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')saveCategoryName(x,'en');if(e.key==='Escape'){setEditingCategoryId(null);setCategoryEditName('');}}}/><button className="gold category-rename-button" onClick={()=>saveCategoryName(x,'en')}>Salva</button><button className="ghost category-rename-button" onClick={()=>{setEditingCategoryId(null);setCategoryEditName('');}}>Annulla</button></>:<>{x.language==='it'?x.name_en:x.name} <button className="ghost category-rename-button" onClick={()=>startEditCategory(x,'en')}>Rinomina</button></>}  <button className="delete" onClick={()=>removeCategory(x.id)}>Elimina</button></li>)}</ul></li>)}</ul></div><div className="card" id="english-item-form"><h2>{editingTranslatedItemId||editingEnglishItemId?"Modifica piatto inglese":"Aggiungi un piatto"}</h2>{editingTranslatedItemId&&<p className="muted">Stai modificando solo la versione inglese. Il menu italiano non verrà modificato.</p>}<label>Nome piatto</label><input value={enItem} onChange={e=>setEnItem(e.target.value)} placeholder="Pizza Margherita"/><label>Descrizione</label><input value={enDesc} onChange={e=>setEnDesc(e.target.value)} placeholder="Pomodoro, mozzarella, basilico"/><div className="inline"><div className="grow"><label>Prezzo (€)</label><input type="number" min="0" step="0.01" value={enPrice} onChange={e=>setEnPrice(e.target.value)} placeholder="8.00"/></div><div className="grow"><label>Categoria</label><select value={enCatId} onChange={e=>setEnCatId(e.target.value)}><option value="">Nessuna</option>{categories.filter(c=>(c.language==='en'||(c.language==='it'&&!!c.name_en?.trim()))&&!c.parent_id).map(c=><optgroup key={c.id} label={String(c.language==='it'?(c.name_en??c.name):c.name)}><option value={c.id}>{c.language==='it'?c.name_en:c.name} (principale)</option>{categories.filter(x=>(x.language==='en'||(x.language==='it'&&!!x.name_en?.trim()))&&x.parent_id===c.id).map(x=><option key={x.id} value={x.id}>↳ {x.language==='it'?x.name_en:x.name}</option>)}</optgroup>)}</select></div></div><button className="gold" onClick={editingTranslatedItemId?saveTranslatedItemEdit:editingEnglishItemId?saveEnglishItemEdit:addEnglishItem}>{editingTranslatedItemId||editingEnglishItemId?'SALVA MODIFICHE':'AGGIUNGI PIATTO'}</button>{(editingEnglishItemId||editingTranslatedItemId)&&<button className="ghost" onClick={()=>{setEditingEnglishItemId(null);setEditingTranslatedItemId(null);setEnItem('');setEnDesc('');setEnPrice('');setEnCatId('');setMessage('Modifica annullata.');}}>ANNULLA</button>}</div></div><div className="card"><h2>Il tuo menu</h2>{items.filter(i=>(i.language==='en'||(i.language==='it'&&!!i.name_en?.trim()))).length===0?<p className="muted">Non hai ancora inserito piatti nel menu inglese.</p>:<div className="menu-by-category">{categories.filter(c=>(c.language==='en'||(c.language==='it'&&!!c.name_en?.trim()))&&!c.parent_id).map(c=>{const subcategories=categories.filter(x=>(x.language==='en'||(x.language==='it'&&!!x.name_en?.trim()))&&x.parent_id===c.id);const categoryItems=items.filter(i=>(i.language==='en'||(i.language==='it'&&!!i.name_en?.trim()))&&i.category_id===c.id);const hasSubItems=subcategories.some(x=>items.some(i=>i.language==='en'&&i.category_id===x.id));if(categoryItems.length===0&&!hasSubItems)return null;return <section className="menu-list-category" key={c.id}><h3>{c.language==='it'?c.name_en:c.name}</h3>{categoryItems.map(i=><div className="item" key={i.id}><div><strong>{i.language==='it'?i.name_en:i.name}</strong><p>{i.language==='it'?i.description_en:i.description}</p><div className="item-photo-tools">{i.image_url&&<img className="manager-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<label className="photo-upload-label">{photoBusyId===i.id?'CARICAMENTO…':i.image_url?'CAMBIA FOTO':'AGGIUNGI FOTO'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusyId===i.id} onChange={e=>{const file=e.target.files?.[0];if(file)uploadItemPhoto(i.id,file);e.currentTarget.value='';}}/></label>{i.image_url&&<button className="delete" disabled={photoBusyId===i.id} onClick={()=>removeItemPhoto(i.id)}>Rimuovi foto</button>}</div></div><b>€ {Number(i.language==='it'?(i.price_en??i.price):i.price).toFixed(2)}</b><button className="ghost" onClick={()=>startEditEnglishItem(i)}>Modifica</button><button className="delete" onClick={()=>removeItem(i.id)}>Elimina</button></div>)}{subcategories.map(sc=>{const subItems=items.filter(i=>(i.language==='en'||(i.language==='it'&&!!i.name_en?.trim()))&&i.category_id===sc.id);if(!subItems.length)return null;return <div className="menu-list-subcategory" key={sc.id}><h4>{sc.language==='it'?sc.name_en:sc.name}</h4>{subItems.map(i=><div className="item" key={i.id}><div><strong>{i.language==='it'?i.name_en:i.name}</strong><p>{i.language==='it'?i.description_en:i.description}</p><div className="item-photo-tools">{i.image_url&&<img className="manager-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<label className="photo-upload-label">{photoBusyId===i.id?'CARICAMENTO…':i.image_url?'CAMBIA FOTO':'AGGIUNGI FOTO'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusyId===i.id} onChange={e=>{const file=e.target.files?.[0];if(file)uploadItemPhoto(i.id,file);e.currentTarget.value='';}}/></label>{i.image_url&&<button className="delete" disabled={photoBusyId===i.id} onClick={()=>removeItemPhoto(i.id)}>Rimuovi foto</button>}</div></div><b>€ {Number(i.language==='it'?(i.price_en??i.price):i.price).toFixed(2)}</b><button className="ghost" onClick={()=>startEditEnglishItem(i)}>Modifica</button><button className="delete" onClick={()=>removeItem(i.id)}>Elimina</button></div>)}</div>})}</section>})}{items.filter(i=>(i.language==='en'||(i.language==='it'&&!!i.name_en?.trim()))&&(!i.category_id||!categories.some(c=>c.language==='en'&&c.id===i.category_id))).length>0?<section className="menu-list-category"><h3>Altri piatti</h3>{items.filter(i=>(i.language==='en'||(i.language==='it'&&!!i.name_en?.trim()))&&(!i.category_id||!categories.some(c=>c.language==='en'&&c.id===i.category_id))).map(i=><div className="item" key={i.id}><div><strong>{i.language==='it'?i.name_en:i.name}</strong><p>{i.language==='it'?i.description_en:i.description}</p><div className="item-photo-tools">{i.image_url&&<img className="manager-item-photo" src={i.image_url} alt={'Foto '+i.name}/>}<label className="photo-upload-label">{photoBusyId===i.id?'CARICAMENTO…':i.image_url?'CAMBIA FOTO':'AGGIUNGI FOTO'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusyId===i.id} onChange={e=>{const file=e.target.files?.[0];if(file)uploadItemPhoto(i.id,file);e.currentTarget.value='';}}/></label>{i.image_url&&<button className="delete" disabled={photoBusyId===i.id} onClick={()=>removeItemPhoto(i.id)}>Rimuovi foto</button>}</div></div><b>€ {Number(i.language==='it'?(i.price_en??i.price):i.price).toFixed(2)}</b><button className="ghost" onClick={()=>startEditEnglishItem(i)}>Modifica</button><button className="delete" onClick={()=>removeItem(i.id)}>Elimina</button></div>)}</section>:null}</div>}</div></div>
 <div className="card qr" id="qr"><h2>QR code del menu</h2>{qr&&<img src={qr} alt="QR code del menu"/>}<p className="muted">Il QR apre il menu pubblico di questo ristorante. Pubblica il menu e poi prova il collegamento.</p>{qr&&<a className="ghost link" href={qr} download={`qr-${restaurant.slug}.png`}>Scarica QR code</a>}</div></>}{message&&<p className="message">{message}</p>}</div></section>}
 <footer>MENU QR PREMIUM · MANAGER</footer></main>;
}