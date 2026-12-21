import React,{useEffect,useMemo,useState} from 'react';
import {Home,Compass,MessageCircle, Trophy,Store,UserRound,Settings,Sun,Moon,Search,Heart,Star,MapPin,Clock,Plus,ChevronRight,Utensils,ShieldCheck,Package,Users,Flag,BarChart3,LogOut,Menu,X,Send,Camera,CheckCircle2,Filter, Bell,MoreHorizontal,LogIn} from 'lucide-react';
import { useAuth } from './contexts/AuthContext.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import EstablishmentForm from './components/EstablishmentForm.jsx';
import { listApprovedEstablishments, listProductsByEstablishment, listMyOwnedEstablishments, deleteProduct, listReviewsByEstablishment, deleteReview, listCommentsByReview, createComment, deleteComment, listFeedPosts, deletePost } from './lib/data.js'
import ProductForm from './components/ProductForm.jsx';
import ReviewForm from './components/ReviewForm.jsx';
import PostForm from './components/PostForm.jsx';
import MessagesPage from './components/MessagesPage.jsx';
import ModerationQueue from './components/ModerationQueue.jsx';

// Mapeia o valor do banco ('customer' | 'owner' | 'admin') para o rotulo em portugues
const roleLabels = { customer: 'Cliente', owner: 'Proprietario', admin: 'Administrador' };
function displayRole(profile, fallback){
  if(profile && profile.role) return roleLabels[profile.role] || 'Cliente';
  return fallback || 'Cliente';
}
function displayName(profile, fallback){
  return (profile && profile.full_name) ? profile.full_name : (fallback || 'Marina Silva');
}
function displayHandle(profile, fallback){
  if(profile && profile.username) return '@' + profile.username;
  return fallback || '@marina.silva';
}
function displayInitial(profile, fallback){
  const source = (profile && (profile.full_name || profile.username)) || '';
  const letters = source.split(/\s+/).filter(Boolean).map(s => s[0]).join('').toUpperCase().slice(0,2);
  return letters || (fallback || 'MS');
}

const initialPlaces=[
{id:1,name:'Brasa & Pão',category:'Hamburgueria',city:'Belo Horizonte',rating:4.8,reviews:128,price:'R$ 25–45',distance:'1,2 km',image:'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=900',desc:'Hambúrguer artesanal na brasa, ingredientes frescos e muito sabor.',verified:true},
{id:2,name:'Cantina da Praça',category:'Lanches',city:'Belo Horizonte',rating:4.6,reviews:94,price:'R$ 15–30',distance:'2,4 km',image:'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=900',desc:'Receitas afetivas, porções generosas e aquele clima de bairro.',verified:true},
{id:3,name:'Doce Encontro',category:'Cafeteria',city:'Belo Horizonte',rating:4.9,reviews:76,price:'R$ 12–28',distance:'3,1 km',image:'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=900',desc:'Cafés especiais, bolos artesanais e pausas deliciosas.',verified:false}
];
const products=[
{id:1,place:1,name:'Smash da Casa',price:32.9,category:'Hambúrguer',image:'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=700',desc:'Dois discos smash, queijo cheddar, cebola caramelizada e molho da casa.',available:true},
{id:2,place:1,name:'Batata Brasa',price:18,category:'Acompanhamento',image:'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=700',desc:'Batatas crocantes com páprica e maionese artesanal.',available:true},
{id:3,place:2,name:'Misto da Praça',price:19.5,category:'Sanduíche',image:'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=700',desc:'Pão na chapa, queijo derretido e presunto selecionado.',available:true},
{id:4,place:3,name:'Cappuccino Cremoso',price:14,category:'Café',image:'https://images.unsplash.com/photo-1570968915860-54d5c301fa9f?w=700',desc:'Café espresso, leite vaporizado e toque de cacau.',available:true}
];
const feed=[
{user:'@marina.s',place:'Brasa & Pão',time:'há 18 min',text:'O Smash da Casa é daqueles que dão vontade de voltar! Ponto da carne perfeito e molho incrível. 🍔',image:'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1000',likes:24,stars:5},
{user:'@gui.explora',place:'Cantina da Praça',time:'há 2 h',text:'Almoço honesto, atendimento super simpático e preço justo. Ótima descoberta no bairro!',image:'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1000',likes:18,stars:4},
{user:'@bia.cafeina',place:'Doce Encontro',time:'ontem',text:'Meu novo cantinho favorito para trabalhar e tomar um cappuccino. ☕',image:'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=1000',likes:31,stars:5}
];
const money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export default function App(){
 const [page,setPage]=useState('Início'),[dark,setDark]=useState(false),[query,setQuery]=useState(''),[category,setCategory]=useState('Todas'),[liked,setLiked]=useState([]),[places,setPlaces]=useState(initialPlaces),[items,setItems]=useState(products),[reviews,setReviews]=useState(10),[notice,setNotice]=useState(''),[mobile,setMobile]=useState(false),[modal,setModal]=useState(null),[selected,setSelected]=useState(null),[role,setRole]=useState('Cliente'),[rating,setRating]=useState([5,5,5,5,5,5]),[reviewText,setReviewText]=useState(''),[newProduct,setNewProduct]=useState({name:'',price:'',place:'1',desc:''}),[authModal,setAuthModal]=useState(false),[realPlaces,setRealPlaces]=useState([]),[estSource,setEstSource]=useState('demo'),[placesError,setPlacesError]=useState(null),[establishmentForm,setEstablishmentForm]=useState(false),[productsByEstablishment,setProductsByEstablishment]=useState({}),[myEstablishments,setMyEstablishments]=useState([]),[productForm,setProductForm]=useState({ open:false, initial:null, establishmentId:null }),[reviewsByEstablishment,setReviewsByEstablishment]=useState({}),[commentsByReview,setCommentsByReview]=useState({}),[reviewForm,setReviewForm]=useState({ open:false, target:null, initial:null }),[commentDrafts,setCommentDrafts]=useState({}),[feedPosts,setFeedPosts]=useState([]),[postForm,setPostForm]=useState(false),[unreadMsgs,setUnreadMsgs]=useState(0),[myEstLoaded,setMyEstLoaded]=useState(false);
 const { user, profile, signOut, isSupabaseConfigured } = useAuth();
 const currentRole = displayRole(profile, role);
 const currentName = displayName(profile);
 const currentHandle = displayHandle(profile);
 const currentInitial = displayInitial(profile);
 // Quando o Supabase estiver configurado e trouxer dados, eles sobrescrevem o demo
 const visiblePlaces = realPlaces.length ? realPlaces : places;
 const nav=[['Início',Home],['Explorar',Compass],['Mensagens',MessageCircle],['Rankings',Trophy]];
 const filtered=useMemo(()=>visiblePlaces.filter(p=>(p.name.toLowerCase().includes(query.toLowerCase())||p.category.toLowerCase().includes(query.toLowerCase()))&&(category==='Todas'||p.category===category)),[visiblePlaces,query,category]);
 const toast=t=>{setNotice(t);setTimeout(()=>setNotice(''),2600)};
 const go=p=>{setPage(p);setMobile(false);setSelected(null)};
 const toggleLike=i=>setLiked(a=>a.includes(i)?a.filter(x=>x!==i):[...a,i]);
 const openPlace=p=>{setSelected(p);setPage('Detalhes')};

 // Carrega estabelecimentos reais quando Supabase esta configurado.
 // Distingue explicitamente: carregando / dados reais / vazio legítimo / erro.
 useEffect(()=>{
   if(!isSupabaseConfigured){
     setEstSource('demo');
     setPlacesError(null);
     setRealPlaces([]);
     return;
   }
   setPlacesError(null);
   (async()=>{
     const { source, data, error } = await listApprovedEstablishments();
     if(error){
       console.error('[Pap&ando] Falha ao buscar estabelecimentos:', error);
       setPlacesError(error.message || 'Falha ao conectar ao Supabase.');
       setEstSource('supabase');
       return;
     }
     setEstSource(source);
     if(data && data.length){
       setRealPlaces(data.map(row=>({
         id: row.id,
         name: row.name,
         category: row.category,
         city: row.city + (row.state?', '+row.state:''),
         rating: 0,
         reviews: 0,
         price: 'R$ —',
         distance: '—',
         image: row.cover_url || '',
         desc: row.description || 'Sem descricao cadastrada.',
         verified: row.status === 'approved',
         address: row.address,
         phone: row.phone,
         opening_hours: row.opening_hours || {},
         status: row.status,
         cover_url: row.cover_url,
         logo_url: row.logo_url,
         cnpj: row.cnpj,
         legal_name: row.legal_name,
         raw: row,
       })));
     } else {
       // Consulta bem-sucedida, mas sem estabelecimentos aprovados: vazio legítimo.
       setRealPlaces([]);
     }
   })();
 },[isSupabaseConfigured]);

 // Carrega produtos do estabelecimento selecionado quando ele e real (UUID)
 useEffect(()=>{
   if(!selected || !isSupabaseConfigured) return;
   // IDs do demo sao numericos (1, 2, 3). Pula esses.
   if(typeof selected.id === 'number') return;
   if(productsByEstablishment[selected.id]) return;
   (async()=>{
     const { data, error } = await listProductsByEstablishment(selected.id);
     if(error){ console.error('[Pap&ando] Falha ao buscar produtos:', error); setProductsByEstablishment(prev => ({ ...prev, [selected.id]: [] })); return; }
     setProductsByEstablishment(prev => ({ ...prev, [selected.id]: data || [] }));
   })();
 },[selected, isSupabaseConfigured, productsByEstablishment]);

 // Carrega os estabelecimentos onde o usuario autenticado e dono
 useEffect(()=>{
   if(!isSupabaseConfigured || !user){ setMyEstablishments([]); setMyEstLoaded(true); return; }
   setMyEstLoaded(false);
   (async()=>{
     const { data, error } = await listMyOwnedEstablishments();
     if(error){ console.error('[Pap&ando] Falha ao buscar meus estabelecimentos:', error); setMyEstLoaded(true); return; }
     setMyEstablishments(data || []);
     setMyEstLoaded(true);
   })();
 },[isSupabaseConfigured, user]);

 // Carrega produtos de cada estabelecimento onde o usuario e dono
 useEffect(()=>{
   if(!isSupabaseConfigured || !myEstablishments.length) return;
   myEstablishments.forEach(est => {
     if(productsByEstablishment[est.id]) return;
     (async()=>{
       const { data, error } = await listProductsByEstablishment(est.id);
       if(error){ console.error('[Pap&ando] Falha ao buscar produtos:', error); return; }
       setProductsByEstablishment(prev => ({ ...prev, [est.id]: data || [] }));
     })();
   });
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[myEstablishments, isSupabaseConfigured]);

 // Helper: lista de produtos do estabelecimento selecionado (real ou demo)
 function productsForSelected(){
   if(!selected) return [];
   if(typeof selected.id !== 'number' && productsByEstablishment[selected.id] !== undefined){
     return (productsByEstablishment[selected.id] || []).map(p=>({
       id: p.id,
       name: p.name,
       desc: p.description || '',
       price: Number(p.price),
       category: p.category || '',
       available: p.available,
       promotional_price: p.promotional_price !== null ? Number(p.promotional_price) : null,
       stock: p.stock,
       isReal: true,
       raw: p,
     }));
   }
   return items.filter(x => x.place === selected.id);
 }

 // Helper: refresh dos produtos de um estabelecimento no map (chamado apos CRUD)
 function refreshProducts(establishmentId){
   if(!establishmentId || typeof establishmentId === 'number') return;
   setProductsByEstablishment(prev => { const next = { ...prev }; delete next[establishmentId]; return next; });
 }

 // Carrega as publicacoes reais do feed (visiveis publicas)
 useEffect(()=>{
   if(!isSupabaseConfigured){ setFeedPosts([]); return; }
   (async()=>{
     const { data, error } = await listFeedPosts({ limit: 30 });
     if(error){ console.error('[Pap&ando] Falha ao buscar o feed:', error); setFeedPosts([]); return; }
     setFeedPosts(Array.isArray(data) ? data : []);
   })();
 },[isSupabaseConfigured]);

 // Recarrega o feed depois de criar/excluir uma publicacao
 function refreshFeed(){
   if(!isSupabaseConfigured) return;
   (async()=>{
     const { data, error } = await listFeedPosts({ limit: 30 });
     if(error){ console.error('[Pap&ando] Falha ao recarregar o feed:', error); return; }
     setFeedPosts(Array.isArray(data) ? data : []);
   })();
 }

 // Carrega avaliacoes reais do estabelecimento selecionado (UUID)
 useEffect(()=>{
   if(!selected || !isSupabaseConfigured) return;
   if(typeof selected.id === 'number') return;
   if(reviewsByEstablishment[selected.id]) return;
   (async()=>{
     const { data, error } = await listReviewsByEstablishment(selected.id);
     if(error){ console.error('[Pap&ando] Falha ao buscar avaliacoes:', error); setReviewsByEstablishment(prev => ({ ...prev, [selected.id]: [] })); return; }
     setReviewsByEstablishment(prev => ({ ...prev, [selected.id]: data || [] }));
   })();
 },[selected, isSupabaseConfigured, reviewsByEstablishment]);

 function refreshReviews(establishmentId){
   if(!establishmentId || typeof establishmentId === 'number') return;
   setReviewsByEstablishment(prev => { const next = { ...prev }; delete next[establishmentId]; return next; });
 }

 // Media global de uma avaliacao (media aritmetica simples dos criterios)
 function reviewAverage(rev){
   const cs = rev && rev.review_criteria;
   if(!cs || !cs.length) return 0;
   const sum = cs.reduce((a, c) => a + Number(c.score || 0), 0);
   return sum / cs.length;
 }
 const addReview=()=>{setReviews(reviews+1);setModal(null);setReviewText('');toast('Avaliação registrada nesta demonstração!')};
 const addProduct=()=>{if(!newProduct.name||!newProduct.price){toast('Preencha nome e preço.');return}setItems([...items,{id:Date.now(),place:Number(newProduct.place),name:newProduct.name,price:Number(newProduct.price),category:'Novo produto',image:'https://images.unsplash.com/photo-1550547660-d9450f859349?w=700',desc:newProduct.desc,available:true}]);setNewProduct({name:'',price:'',place:'1',desc:''});setModal(null);toast('Produto adicionado à demonstração.')};
 const sideLinks=[...nav,['Meu perfil',UserRound],['Painel do proprietário',Store],['Administração',ShieldCheck],['Configurações',Settings]];
 return <div className={dark?'app dark':'app'}>
 <aside className={'sidebar '+(mobile?'show':'')}><div className="brand" onClick={()=>go('Início')}><div className="brandmark">P<span>&</span></div><div><b>Pap&ando</b><small>sabores que conectam</small></div><button className="mobile-close" onClick={()=>setMobile(false)}><X/></button></div>
 <div className="side-label">MENU PRINCIPAL</div>{sideLinks.map(([n,I])=><button key={n} className={'nav-item '+(page===n?'active':'')} onClick={()=>go(n)}><I size={18}/><span>{n}</span>{n==='Mensagens'&&unreadMsgs>0&&<em>{unreadMsgs>9?'9+':unreadMsgs}</em>}</button>)}
 <div className="side-bottom"><div className="demo-pill"><span className="pulse"></span> {profile ? 'Conta conectada' : 'Modo demonstração'}</div><div className="mini-user"><div className="avatar">{currentInitial}</div><div><b>{currentName}</b><small>{profile ? currentHandle : 'Conta demonstrativa'}</small></div>{user ? <button className="icon-btn" title="Sair" onClick={async()=>{try{await signOut();toast('Voce saiu da conta.')}catch(e){toast('Nao foi possivel sair agora.')}}}><LogOut size={16}/></button> : <MoreHorizontal size={18}/>}</div></div></aside>
 <main className="main"><header className="topbar"><button className="icon-btn mobile-menu" onClick={()=>setMobile(true)}><Menu/></button><div className="breadcrumb">Pap&ando <ChevronRight size={14}/><b>{page}</b></div><div className="top-actions"><div className="role-switch"><span>Visualizar como</span><select value={currentRole} onChange={e=>setRole(e.target.value)} disabled={!!profile} title={profile ? 'Seu papel real vem do banco: ' + currentRole : 'Selecao apenas visual para o modo demonstracao'}><option>Cliente</option><option>Proprietário</option><option>Administrador</option></select></div><button className="icon-btn" onClick={()=>setDark(!dark)} title="Alternar tema">{dark?<Sun size={19}/>:<Moon size={19}/>}</button><button className="icon-btn notification" onClick={()=>toast(profile?'Voce esta em dia!':'Voce esta em dia.')}>{profile && <span className="dot"></span>}<Bell size={19}/><i/></button>{user ? <button className="icon-btn" title={'Sair ('+currentName+')'} onClick={async()=>{try{await signOut();toast('Voce saiu da conta.')}catch(e){toast('Nao foi possivel sair agora.')}}}><LogOut size={17}/></button> : <button className="icon-btn" title="Entrar ou cadastrar" onClick={()=>setAuthModal(true)}><LogIn size={17}/></button>}<div className="avatar">{currentInitial}</div></div></header>
 <div className="content">
 {placesError && isSupabaseConfigured && (
   <div className="alert error" role="alert">
     <b>Falha ao conectar ao Supabase.</b> Os dados mostrados são de demonstração.
   </div>
 )}
 {page==='Início'&&<><section className="welcome"><div><div className="eyebrow">SEGUNDA-FEIRA, 23 DE NOVEMBRO</div><h1>Bom apetite, {(currentName.split(' ')[0]) || 'visitante'}! <span>✦</span></h1><p>{profile?'Voce esta conectado como '+currentHandle+' ('+currentRole+').':'Descubra sabores incriveis perto de voce.'}</p></div>{user ? <button className="primary" onClick={()=>go('Explorar')}><Compass size={17}/> Explorar lugares</button> : <button className="primary" onClick={()=>setAuthModal(true)}><LogIn size={17}/> Entrar ou cadastrar</button>}</section>
 <section className="hero"><div className="hero-copy"><span className="hero-tag">COMUNIDADE GASTRONÔMICA</span><h2>Tem sabor novo<br/>na sua cidade.</h2><p>Encontre lugares especiais, veja o que a comunidade está falando e compartilhe suas descobertas.</p><button className="hero-btn" onClick={()=>go('Explorar')}>Descobrir agora <ChevronRight size={17}/></button></div><div className="hero-art"><img src="https://images.unsplash.com/photo-1550547660-d9450f859349?w=900" /></div><div className="hero-stamp">BOM<br/>DEMAIS!<span>✦</span></div></section>
 <section className="section-head"><div><div className="eyebrow">SELEÇÃO DA COMUNIDADE</div><h2>Lugares que valem a visita</h2></div><button className="text-link" onClick={()=>go('Explorar')}>Ver todos <ChevronRight size={16}/></button></section>
 <div className="place-grid">{visiblePlaces.map(p=><PlaceCard key={p.id} p={p} onClick={()=>openPlace(p)}/>)}</div>
 <section className="section-head feed-head"><div><div className="eyebrow">ACONTECE NO PAP&ANDO</div><h2>Da comunidade</h2></div><button className="outline" onClick={()=>{ if(isSupabaseConfigured){ setPostForm(true); } else { setModal('post'); } }}><Plus size={16}/> Nova publicação</button></section>
 <div className="feed-grid">{feedPosts.length ? feedPosts.slice(0,6).map(p=><PostCard key={p.id} post={p} isMine={!!(user && p.author_id===user.id)} onOpenPlace={est=>{const found=visiblePlaces.find(x=>x.id===est.id); if(found) openPlace(found); else toast('Estabelecimento indisponível no momento.');}} onDelete={async()=>{ if(!window.confirm('Excluir esta publicação?')) return; const { error } = await deletePost(p.id); if(error){ toast('Não foi possível excluir: '+(error.message||'')); return; } toast('Publicação excluída.'); refreshFeed(); }}/>) : feed.slice(0,2).map((f,i)=><FeedCard key={i} f={f} liked={liked.includes(i)} onLike={()=>toggleLike(i)} onReview={()=>setModal('review')}/>)}</div></>}
 {page==='Explorar'&&<><PageTitle eyebrow="DESCUBRA SUA PRÓXIMA EXPERIÊNCIA" title="Explore sabores" desc="Encontre lanchonetes, cafeterias e novas experiências na sua região."/><div className="searchbar"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por lugar ou categoria..."/><button><Filter size={17}/> Filtros</button></div><div className="chips">{['Todas','Hamburgueria','Lanches','Cafeteria'].map(c=><button className={category===c?'chip selected':'chip'} onClick={()=>setCategory(c)}>{c}</button>)}</div><div className="results-line">{filtered.length} lugares encontrados <span>Ordenar: <b>Mais relevantes⌄</b></span></div><div className="place-grid">{filtered.map(p=><PlaceCard key={p.id} p={p} onClick={()=>openPlace(p)}/>)}</div></>}
 {page==='Detalhes'&&selected&&<><button className="back-link" onClick={()=>go('Explorar')}>← Voltar para explorar</button><div className="detail-hero"><img src={selected.image}/><div className="detail-overlay"><span className="hero-tag">{selected.category}</span><h1>{selected.name}</h1><p><MapPin size={15}/> {selected.city} · {selected.distance}</p></div></div><div className="detail-cols"><div><div className="rating-big"><Star fill="currentColor"/><b>{selected.rating}</b><span>({selected.reviews} avaliações)</span>{selected.verified&&<span className="verified"><ShieldCheck size={14}/> Verificado</span>}</div><h2>Sobre o lugar</h2><p className="muted">{selected.desc}</p><div className="section-head compact"><h2>Cardápio em destaque</h2><span className="muted">Preços ilustrativos</span></div><div className="product-list">{productsForSelected().map(x=><div className="product-row"><img src={x.image||''} alt=""/><div><b>{x.name}</b><p>{x.desc}</p><strong>{money(x.price)}</strong></div><span className="available">{x.available===false?'Indisponível':'Disponível'}</span></div>)}</div><div className="section-head compact"><h2>O que dizem por aí</h2><button className="text-link" onClick={()=>setReviewForm({ open:true, target:selected, initial:null })}>Avaliar lugar <Plus size={15}/></button></div>{(()=>{const realReviews = (typeof selected.id !== 'number') ? (reviewsByEstablishment[selected.id] || null) : null;if(realReviews === null){return <ReviewSample/>;}if(realReviews.length === 0){return <p className="muted">Nenhuma avaliação ainda. Que tal ser o primeiro a avaliar?</p>;}return <>{realReviews.map(r =>{const avg = reviewAverage(r);const author = (r.profiles && r.profiles.full_name) ? r.profiles.full_name : ((r.profiles && r.profiles.username) ? r.profiles.username : 'Usuário');const handle = (r.profiles && r.profiles.username) ? '@'+r.profiles.username : '';const initials = (author.split(/\s+/).filter(Boolean).map(s=>s[0]).join('').toUpperCase().slice(0,2)) || 'PA';const isMine = user && r.author_id === user.id;return <article className="review-card" key={r.id}><div className="review-head"><div className="avatar">{r.anonymous?'AN':initials}</div><div><b>{r.anonymous?'Anônimo':author} <small>· {handle}</small></b><div className="stars">{[1,2,3,4,5].map(i=><Star key={i} size={13} fill={i<=Math.round(avg)?'currentColor':'none'}/>)} <span style={{marginLeft:6,fontWeight:600}}>{avg.toFixed(1)}</span></div></div>{isMine && <div style={{display:'flex',gap:6}}><button className="icon-btn" title="Editar" onClick={()=>setReviewForm({ open:true, target:selected, initial:{ id:r.id, body:r.body||'', anonymous:r.anonymous, criteria:r.review_criteria||[] } })}><MoreHorizontal size={16}/></button><button className="icon-btn" title="Excluir" onClick={async()=>{ if(window.confirm('Excluir sua avaliação?')){ const { error } = await deleteReview(r.id); if(error){ toast('Não foi possível excluir: '+(error.message||'')); } else { toast('Avaliação excluída.'); refreshReviews(selected.id); } } }}>✕</button></div>}</div>{r.body && <p>{r.body}</p>}<ReviewComments review={r}/></article>;})}</>;})()}</div><aside className="info-card"><h3>Informações</h3><p><MapPin/> {selected.city}</p><p><Clock/> Hoje · 18h às 23h</p><p><Utensils/> {selected.category}</p><p><span className="price-dot">$</span> {selected.price}</p>{(()=>{const realReviews = (typeof selected.id !== 'number') ? (reviewsByEstablishment[selected.id] || null) : null;const list = realReviews || [];const avg = list.length ? (list.reduce((s,r)=>s+reviewAverage(r),0)/list.length).toFixed(1) : '—';return <p className="muted"><b>{avg}</b> · {list.length} avaliações</p>;})()}<button className="primary full" onClick={()=>setReviewForm({ open:true, target:selected, initial:null })}>Escrever avaliação</button></aside></div></>}
 {page==='Rankings'&&<><PageTitle eyebrow="QUEM FAZ BONITO NA CIDADE" title="Rankings da comunidade" desc="Reconhecimento para quem entrega sabor e compartilha boas descobertas."/><div className="tabs"><button className="tab active">Lanchonetes</button><button className="tab" onClick={()=>toast('Ranking de consumidores: dados demonstrativos.')}>Consumidores</button></div><div className="ranking-list">{[...visiblePlaces].sort((a,b)=>b.rating-a.rating).map((p,i)=><div className="rank-row" onClick={()=>openPlace(p)}><div className="rank-number">{String(i+1).padStart(2,'0')}</div><img src={p.image}/><div className="rank-info"><b>{p.name}</b><small>{p.category} · {p.city}</small></div><div className="rank-score"><Star fill="currentColor"/><b>{p.rating.toFixed(1)}</b><small>{p.reviews} avaliações</small></div><ChevronRight/></div>)}</div><div className="note">As classificações são demonstrativas e usam dados fictícios. O ranking real deverá considerar volume e qualidade das avaliações.</div></>}
 {page==='Mensagens'&&<><PageTitle eyebrow="CONVERSE COM A COMUNIDADE" title="Mensagens" desc="Troque dicas e descubra novos lugares com outros consumidores."/><MessagesPage user={user} profile={profile} isSupabaseConfigured={isSupabaseConfigured} toast={toast} onLogin={()=>setAuthModal(true)} onUnreadChange={setUnreadMsgs}/></>}
 {page==='Painel do proprietário'&&<><PageTitle eyebrow="ÁREA COMERCIAL" title="Painel do proprietário" desc="Acompanhe sua presença no Pap&ando e mantenha seu cardápio atualizado."/>{isSupabaseConfigured && user && myEstLoaded && myEstablishments.length === 0 && (<div className="owner-cta empty-state"><div><b>{profile && profile.role === 'admin' ? 'Você está conectado como administrador' : 'Você ainda não tem um estabelecimento cadastrado'}</b><p className="muted">{profile && profile.role === 'admin' ? 'A conta de administrador não é dona de nenhum negócio. Para gerenciar um cardápio, entre com a conta do proprietário.' : 'Envie os dados do seu negócio. Depois da aprovação de um administrador, você poderá cadastrar produtos e acompanhar avaliações por aqui.'}</p></div>{!(profile && profile.role === 'admin') && <button className="primary" onClick={()=>setEstablishmentForm(true)}><Plus size={16}/> Cadastrar estabelecimento</button>}</div>)}{isSupabaseConfigured && user && myEstablishments.length > 0 && (<>{myEstablishments.map(est=>{const prods = productsByEstablishment[est.id] || []; return <div className="owner-block" key={est.id}><div className="section-head"><div><div className="eyebrow">{est.status === 'approved' ? 'APROVADO' : est.status === 'pending' ? 'AGUARDANDO APROVACAO' : (est.status || '').toUpperCase()}</div><h2>{est.name}</h2><small className="muted">{est.category} · {est.city}{est.state?', '+est.state:''}</small></div><button className="primary" onClick={()=>setProductForm({ open:true, initial:null, establishmentId:est.id })}><Plus size={16}/> Adicionar produto</button></div><div className="admin-table"><div className="table-head"><span>PRODUTO</span><span>PREÇO</span><span>STATUS</span><span>AÇÕES</span></div>{prods.length === 0 ? <div className="table-row"><div className="muted" style={{gridColumn:'1 / -1'}}>Nenhum produto cadastrado ainda.</div></div> : prods.map(p=><div className="table-row" key={p.id}><div className="table-product"><img src="" alt=""/><b>{p.name}</b><small className="muted">{p.category || ''}</small></div><div><b>{money(Number(p.price))}</b>{p.promotional_price !== null && p.promotional_price !== undefined && <small className="muted" style={{display:'block'}}>promo: {money(Number(p.promotional_price))}</small>}</div><span className={'status '+(p.available?'ok':'pending')}>{p.available?'Disponível':'Indisponível'}</span><div style={{display:'flex',gap:4}}><button className="icon-btn" title="Editar" onClick={()=>setProductForm({ open:true, initial:{ id:p.id, name:p.name, description:p.description, category:p.category, price:p.price, promotional_price:p.promotional_price, stock:p.stock, available:p.available }, establishmentId:est.id })}><MoreHorizontal size={16}/></button><button className="icon-btn" title="Excluir" onClick={async()=>{ if(window.confirm('Excluir '+p.name+'?')){ const { error } = await deleteProduct(p.id); if(error){ toast('Erro ao excluir: '+(error.message||'')); } else { toast('Produto excluido.'); refreshProducts(est.id); } } }}>✕</button></div></div>)}</div></div>;})}</>)}{!isSupabaseConfigured && <><div className="stats-grid"><Stat icon={Star} label="Nota média" value="4,8" sub="Com base em 128 avaliações"/><Stat icon={EyeIcon} label="Visualizações" value="2.4k" sub="+12% neste mês"/><Stat icon={MessageCircle} label="Avaliações" value="128" sub="8 novas nesta semana"/><Stat icon={Package} label="Produtos ativos" value={items.length} sub="Cardápio demonstrativo"/></div><div className="section-head"><h2>Meus produtos</h2><button className="primary" onClick={()=>setModal('product')}><Plus size={16}/> Adicionar produto</button></div><div className="admin-table"><div className="table-head"><span>PRODUTO</span><span>PREÇO</span><span>STATUS</span><span>AÇÕES</span></div>{items.filter(x=>x.place===1).map(x=><div className="table-row" key={x.id}><div className="table-product"><img src={x.image}/><b>{x.name}</b></div><b>{money(x.price)}</b><span className="status ok">Disponível</span><button className="icon-btn" onClick={()=>toast('Edição de produto demonstrativa.')}><MoreHorizontal/></button></div>)}</div><div className="note">Você está visualizando dados fictícios. Para gerenciar um estabelecimento real, configure o Supabase e as permissões de proprietário.</div></>}</>}
 {page==='Administração'&&<><PageTitle eyebrow="CENTRAL DE CONTROLE" title="Visão geral" desc="Aprove estabelecimentos, acompanhe a fila de moderação e mantenha a plataforma em ordem."/><ModerationQueue isAdmin={!!profile && profile.role==='admin'} isSupabaseConfigured={isSupabaseConfigured} toast={toast} onChanged={(status)=>{refreshFeed();setRealPlaces([]);
   (async()=>{ const { data } = await listApprovedEstablishments(); if(data) setRealPlaces(data.map(row=>({ id: row.id, name: row.name, category: row.category, city: row.city + (row.state?', '+row.state:''), rating: 0, reviews: 0, price: 'R$ —', distance: '—', image: row.cover_url || '', desc: row.description || 'Sem descricao cadastrada.', verified: row.status === 'approved', address: row.address, phone: row.phone, opening_hours: row.opening_hours || {}, status: row.status, cover_url: row.cover_url, logo_url: row.logo_url, cnpj: row.cnpj, legal_name: row.legal_name, raw: row }))); })(); }}/><div className="stats-grid"><Stat icon={Users} label="Usuários" value="1.284" sub="Dados de demonstração (Fase 7.3)"/><Stat icon={Store} label="Estabelecimentos" value={String(realPlaces.length)} sub={isSupabaseConfigured ? 'Aprovados no banco' : 'Dados de demonstração'}/><Stat icon={Star} label="Avaliações" value={reviews} sub="Registros de exemplo"/><Stat icon={Flag} label="Denúncias abertas" value="3" sub="Módulo da Fase 7.2"/></div><div className="panel"><h2>Atalhos administrativos</h2>{[['Usuários',Users],['Documentos',ShieldCheck],['Denúncias',Flag],['Auditoria',BarChart3]].map(([n,I])=><button className="shortcut" key={n} onClick={()=>toast(n+': módulo das próximas sub-fases.')}><I/>{n}<ChevronRight/></button>)}</div><div className="note">Ações administrativas são validadas no backend (RPC + RLS) e cada mudança de status é registrada em audit_logs.</div></>}
 {page==='Meu perfil'&&<><PageTitle eyebrow="SUA IDENTIDADE NA COMUNIDADE" title="Meu perfil" desc="Gerencie como você aparece para outros papadores."/><div className="profile-card"><div className="profile-avatar">MS</div><h2>Marina Silva</h2><p>@marina.silva · Belo Horizonte, MG</p><span className="status ok">Perfil demonstrativo</span><div className="profile-stats"><div><b>12</b><small>Avaliações</small></div><div><b>28</b><small>Fotos</small></div><div><b>340</b><small>Contribuições</small></div></div><button className="outline" onClick={()=>toast('Edição de perfil disponível após configurar autenticação.')}>Editar perfil</button></div></>}
 {page==='Configurações'&&<><PageTitle eyebrow="PREFERÊNCIAS" title="Configurações" desc="Personalize sua experiência no Pap&ando."/><div className="settings-card"><div><b>Aparência</b><p>Escolha o tema ideal para você.</p></div><button className="outline" onClick={()=>setDark(!dark)}>{dark?<Sun/>:<Moon/>} {dark?'Ativar tema claro':'Ativar tema escuro'}</button></div><div className="settings-card"><div><b>Privacidade do ranking</b><p>Controle sua participação no ranking público.</p></div><label className="switch"><input type="checkbox" defaultChecked/><span/></label></div><div className="settings-card"><div><b>Notificações</b><p>Receba novidades e interações da comunidade.</p></div><label className="switch"><input type="checkbox" defaultChecked/><span/></label></div></>}
 </div></main>
 {mobile&&<div className="scrim" onClick={()=>setMobile(false)}/>}
 {notice&&<div className="toast"><CheckCircle2 size={18}/>{notice}</div>}
 {modal&&<div className="modal-backdrop" onClick={()=>setModal(null)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setModal(null)}><X/></button>
 {modal==='review'?<><div className="eyebrow">COMPARTILHE SUA EXPERIÊNCIA</div><h2>Avaliar estabelecimento</h2><p className="muted">Sua opinião ajuda a comunidade a escolher melhor.</p>{['Valor e custo-benefício','Sabor','Tempero','Atendimento','Apresentação dos produtos','Qualidade geral'].map((c,i)=><div className="rating-line" key={c}><span>{c}</span><div>{[1,2,3,4,5].map(v=><button key={v} className={rating[i]>=v?'star active':'star'} onClick={()=>setRating(a=>a.map((x,j)=>j===i?v:x))}><Star fill="currentColor"/></button>)}</div></div>)}<textarea value={reviewText} onChange={e=>setReviewText(e.target.value)} placeholder="Conte um pouco sobre sua experiência..."/><label className="check-label"><input type="checkbox"/> Publicar avaliação anonimamente</label><button className="primary full" onClick={addReview}>Publicar avaliação</button><small className="muted">Registro local de demonstração. A autoria permanece associada internamente em uma implementação real.</small></>
 :modal==='product'?<><div className="eyebrow">CARDÁPIO</div><h2>Novo produto</h2><label>Nome do produto<input value={newProduct.name} onChange={e=>setNewProduct({...newProduct,name:e.target.value})} placeholder="Ex.: Burger especial"/></label><label>Preço (R$)<input type="number" min="0" step=".01" value={newProduct.price} onChange={e=>setNewProduct({...newProduct,price:e.target.value})} placeholder="29.90"/></label><label>Estabelecimento<select value={newProduct.place} onChange={e=>setNewProduct({...newProduct,place:e.target.value})}>{places.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Descrição<textarea value={newProduct.desc} onChange={e=>setNewProduct({...newProduct,desc:e.target.value})} placeholder="Descreva o produto..."/></label><button className="primary full" onClick={addProduct}>Adicionar produto</button></>
 :<><div className="eyebrow">COMUNIDADE</div><h2>Nova publicação</h2><textarea placeholder="O que você experimentou hoje?"/><button className="outline full" onClick={()=>toast('Upload de fotos requer Storage configurado.')}><Camera/> Adicionar fotografia</button><button className="primary full" onClick={()=>{setModal(null);toast('Publicação de demonstração criada.')}}>Publicar</button></>}
 </div></div>}
 <AuthScreen open={!!authModal} onClose={()=>setAuthModal(false)} />
 <EstablishmentForm open={!!establishmentForm} onClose={()=>setEstablishmentForm(false)} onCreated={()=>toast('Cadastro enviado para analise. Aguarde aprovacao do admin.')} />
 <ProductForm open={productForm.open} onClose={()=>setProductForm({ open:false, initial:null, establishmentId:null })} onSaved={()=>{ if(productForm.establishmentId) refreshProducts(productForm.establishmentId); toast('Produto salvo.'); }} initial={productForm.initial} establishmentId={productForm.establishmentId} />
 <ReviewForm open={reviewForm.open} onClose={()=>setReviewForm({ open:false, target:null, initial:null })} onSaved={()=>{ if(reviewForm.target) refreshReviews(reviewForm.target.id); toast('Avaliação salva.'); }} establishmentId={reviewForm.target ? reviewForm.target.id : null} initial={reviewForm.initial} />
 <PostForm open={postForm} onClose={()=>setPostForm(false)} onCreated={()=>{ refreshFeed(); toast('Publicação criada.'); }} establishments={visiblePlaces} />
 </div>
}
function EyeIcon(p){return <BarChart3 {...p}/>}
function PageTitle({eyebrow,title,desc}){return <div className="page-title"><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></div>}
function PlaceCard({p,onClick}){return <article className="place-card" onClick={onClick}><div className="place-photo"><img src={p.image}/>{p.verified&&<span className="verified-badge"><ShieldCheck size={13}/> Verificado</span>}<button className="heart-btn" onClick={e=>{e.stopPropagation();}}> <Heart size={17}/></button></div><div className="place-body"><div className="place-meta">{p.category}<span>·</span>{p.distance}</div><h3>{p.name}</h3><p>{p.desc}</p><div className="place-footer"><div className="stars"><Star size={15} fill="currentColor"/><b>{p.rating}</b><small>({p.reviews})</small></div><span>{p.price}</span></div></div></article>}
function PostCard({ post, isMine, onOpenPlace, onDelete }){
  const prof = post.profiles || {};
  const author = prof.full_name || prof.username || 'Usuário';
  const handle = prof.username ? '@'+prof.username : '';
  const initials = (author.split(/\s+/).filter(Boolean).map(s=>s[0]).join('').toUpperCase().slice(0,2)) || 'PA';
  const place = post.establishments || null;
  return <article className="feed-card">
  <div className="feed-user"><div className="avatar">{initials}</div><div><b>{author} {handle && <small>· {handle}</small>}</b><small>{place ? place.name : 'Publicação da comunidade'} · {formatRelative(post.created_at)}</small></div>{isMine ? <button className="icon-btn" title="Excluir publicação" onClick={onDelete}><X size={16}/></button> : <MoreHorizontal/>}</div>
  {place && <button className="feed-place" onClick={()=>onOpenPlace(place)}><MapPin size={13}/> {place.name} · {place.city}{place.state?', '+place.state:''}</button>}
  <p>{post.body}</p>
  {place && place.cover_url && <img className="feed-image" src={place.cover_url} alt=""/>}
  </article>
}
function formatRelative(iso){
  if(!iso) return 'agora';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff/60000);
  if(min < 1) return 'agora';
  if(min < 60) return 'há '+min+' min';
  const h = Math.floor(min/60);
  if(h < 24) return 'há '+h+' h';
  const d = Math.floor(h/24);
  if(d === 1) return 'ontem';
  if(d < 30) return 'há '+d+' dias';
  const m = Math.floor(d/30);
  if(m < 12) return 'há '+m+' meses';
  return 'há '+Math.floor(m/12)+' anos';
}
function FeedCard({f,liked,onLike,onReview}){return <article className="feed-card"><div className="feed-user"><div className="avatar">{f.user.slice(1,3).toUpperCase()}</div><div><b>{f.user}</b><small>{f.place} · {f.time}</small></div><MoreHorizontal/></div><p>{f.text}</p><img className="feed-image" src={f.image}/><div className="feed-actions"><button onClick={onLike} className={liked?'liked':''}><Heart size={18} fill={liked?'currentColor':'none'}/> {f.likes+(liked?1:0)}</button><button onClick={onReview}><MessageCircle size={18}/> Comentar</button><button><Send size={17}/> Compartilhar</button></div><div className="feed-rating">{[1,2,3,4,5].map(i=><Star key={i} size={13} fill={i<=f.stars?'currentColor':'none'}/>)}</div></article>}
function ReviewSample(){return <div className="review-sample"><div className="avatar">MA</div><div><b>@marina.avalia <span>· há 2 dias</span></b><div className="stars">{[1,2,3,4,5].map(i=><Star key={i} size={12} fill="currentColor"/>)}</div><p>Experiência excelente! Ingredientes frescos e atendimento atencioso.</p></div></div>}
function ReviewComments({ review }) {
  const { user } = useAuthSafe();
  const list = commentsByReview[review.id] || null;
  const draft = commentDrafts[review.id] || '';
  const initial = (review.profiles && (review.profiles.full_name || review.profiles.username)) || 'Usuário';
  const initials = (initial.split(/\s+/).filter(Boolean).map(s=>s[0]).join('').toUpperCase().slice(0,2)) || 'PA';
  async function load(){
    const { data, error } = await listCommentsByReview(review.id);
    if(error){ console.error('Falha ao buscar comentários:', error); setCommentsByReview(prev => ({ ...prev, [review.id]: [] })); return; }
    setCommentsByReview(prev => ({ ...prev, [review.id]: data || [] }));
  }
  // Carrega uma vez por review
  React.useEffect(()=>{ if(isSupabaseConfigured && list === null) load(); /* eslint-disable-next-line */ }, [review.id]);
  if(!isSupabaseConfigured) return null;
  async function submit(){
    const text = (draft||'').trim();
    if(!text) return;
    if(!user){ toast('Faça login para comentar.'); return; }
    const { error } = await createComment({ reviewId: review.id, body: text });
    if(error){ toast('Não foi possível comentar: '+(error.message||'')); return; }
    setCommentDrafts(prev => ({ ...prev, [review.id]: '' }));
    load();
  }
  async function remove(id, authorId){
    if(!user){ toast('Faça login para excluir.'); return; }
    if(user.id !== authorId){ toast('Você só pode excluir seus próprios comentários.'); return; }
    if(!window.confirm('Excluir comentário?')) return;
    const { error } = await deleteComment(id);
    if(error){ toast('Não foi possível excluir: '+(error.message||'')); return; }
    load();
  }
  return (
    <div className="review-comments">
      {(list || []).map(c => {
        const an = c.profiles && c.profiles.full_name ? c.profiles.full_name : (c.profiles && c.profiles.username ? c.profiles.username : 'Usuário');
        const ini = (an.split(/\s+/).filter(Boolean).map(s=>s[0]).join('').toUpperCase().slice(0,2)) || 'PA';
        const isMine = user && c.author_id === user.id;
        return <div className="comment-row" key={c.id}>
          <div className="avatar small">{ini}</div>
          <div className="comment-body">
            <b>{an} <small>· @{c.profiles && c.profiles.username ? c.profiles.username : 'usuario'}</small></b>
            <p>{c.body}</p>
          </div>
          {isMine && <button className="icon-btn" title="Excluir" onClick={()=>remove(c.id, c.author_id)}>✕</button>}
        </div>;
      })}
      {user && (
        <div className="comment-compose">
          <div className="avatar small">{initials}</div>
          <input
            value={draft}
            onChange={e=>setCommentDrafts(prev => ({ ...prev, [review.id]: e.target.value }))}
            placeholder="Adicione um comentário..."
          />
          <button className="primary" onClick={submit}>Comentar</button>
        </div>
      )}
    </div>
  );
}

// Hook que nao da erro se nao estiver dentro do provider (usado em <ReviewComments/>)
function useAuthSafe(){
  try { return useAuth(); } catch { return { user: null, profile: null }; }
}
function Stat({icon:I,label,value,sub}){return <div className="stat-card"><div className="stat-icon"><I size={19}/></div><span>{label}</span><b>{value}</b><small>{sub}</small></div>}
