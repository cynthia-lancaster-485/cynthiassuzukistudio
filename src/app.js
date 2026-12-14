import { getSupabase, hasConfig } from './supabase.js';
import { loadStudio, persistStudio, sendInvite, removeFamily, studioBusy, blankState } from './db.js';
import { backupPayload, RECORDING_MAX, ATTACHMENT_MAX } from './snapshot.js';

/* ============ helpers ============ */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2,'0');
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y,m,d] = k.split('-').map(Number); return new Date(y, m-1, d, 12); };
const NOW = new Date(); const TODAY_D = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate(), 12);
const TODAY = dkey(TODAY_D);
const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const rel = n => dkey(addDays(TODAY_D,n));
const DOW = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const fmtDate = k => parseKey(k).toLocaleDateString(undefined,{month:'short',day:'numeric'});
const relDay = k => { const diff = Math.round((TODAY_D - parseKey(k))/864e5);
  if (diff===0) return 'Today'; if (diff===1) return 'Yesterday'; if (diff===-1) return 'Tomorrow'; if (diff>1 && diff<7) return DOW[parseKey(k).getDay()]; return fmtDate(k); };
const relTime = iso => { const d = new Date(iso); return relDay(dkey(d)) + ', ' + d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}); };
const uid = () => Math.random().toString(36).slice(2,9);
const initials = n => n.split(' ').map(w=>w[0]).slice(0,2).join('');
const first = n => n.split(' ')[0];
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

const P = (d,extra='') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const ICON = {
  grid:P('<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>'),
  students:P('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.5c2.6.2 4.4 2 5 5"/>'),
  groups:P('<circle cx="12" cy="7" r="3"/><circle cx="5" cy="10" r="2.3"/><circle cx="19" cy="10" r="2.3"/><path d="M7 20c.6-3.4 2.6-5 5-5s4.4 1.6 5 5M1.5 18c.4-2 1.6-3.2 3.3-3.4M22.5 18c-.4-2-1.6-3.2-3.3-3.4"/>'),
  feed:P('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/>'),
  messages:P('<path d="M4 5h16v11H9l-5 4z"/>'),
  library:P('<path d="M4 4h4v16H4zM10 4h4v16h-4z"/><path d="M16 5l3.8-1 2.2 15.5-3.8 1z"/>'),
  trophy:P('<path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 6H4.5a3 3 0 003.5 4M16 6h3.5a3 3 0 01-3.5 4M12 13v4M8 20h8M9.5 17h5"/>'),
  podium:P('<path d="M9 9h6v12H9zM3 14h6v7H3zM15 12h6v9h-6z"/><path d="M12 3l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z"/>'),
  gift:P('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8c-1.5-3.5-6-4-6-1.5S9.5 8 12 8zM12 8c1.5-3.5 6-4 6-1.5S14.5 8 12 8z"/>'),
  megaphone:P('<path d="M3 10v4h4l7 4V6L7 10z"/><path d="M17.5 9a4 4 0 010 6"/>'),
  key:P('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l2 2"/>'),
  receipt:P('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>'),
  gear:P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>'),
  timer:P('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>'),
  notes:P('<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7M9 7h4"/>'),
  menu:P('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  check:P('<path d="M5 12.5l4.5 4.5L19 7"/>','stroke-width="3"'),
  back:P('<path d="M15 18l-6-6 6-6"/>','width="18" height="18"'),
  flame:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 3.5 5 5.5 5 11a5 5 0 01-10 0c0-2.4 1.2-3.9 2.3-5 .2 1.6.9 2.6 2 3-.6-3.3.2-6.4.7-9z"/></svg>',
  gem:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 3h10l4 6-9 12L3 9z"/><path d="M3 9h18M12 21L8.5 9 12 3l3.5 6z" fill="none" stroke="var(--surface)" stroke-width="1.2" opacity=".6"/></svg>',
  check:P('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.5 12.5l3 3 6-6.5"/>'),
  calendar:P('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  video:P('<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>'),
};
const brandMark = '<svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#FFFFFF"/><path d="M14 30c-3-1-4-4-2.6-6.6 1-1.8.2-3.3-.6-4.5-1.6-2.6.4-6 3.8-6.5 2-.3 3 .7 5.4.7s3.4-1 5.4-.7c3.4.5 5.4 3.9 3.8 6.5-.8 1.2-1.6 2.7-.6 4.5C30 26 29 29 26 30c-2.2.7-3.7-.4-6-.4s-3.8 1.1-6 .4z" fill="#2E4FD0"/><path d="M17.5 21.5c.8 1 .8 2 0 3M22.5 21.5c-.8 1-.8 2 0 3" stroke="#FFFFFF" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M20 4v13" stroke="#1A2A6C" stroke-width="1.6" stroke-linecap="round"/></svg>';

/* ============ demo data ============ */
const CATS = ['Tonalization','Review','Working pieces','Scales & etudes','Listening & reading'];
const RINGS = { ultramarine:{name:'Ultramarine',color:'#2E4FD0',cost:0}, varnish:{name:'Varnish',color:'#B5651D',cost:15}, spruce:{name:'Spruce',color:'#2F7D5B',cost:15}, rosin:{name:'Rosin Gold',color:'#C9971C',cost:25}, plum:{name:'Plum',color:'#7A3E9D',cost:25} };
const BOOKS = ['Pre-Twinkle','Book 1','Book 2','Book 3','Book 4','Book 5','Book 6','Book 7','Book 8'];
const PIECES = {
  'Book 1':['Twinkle Variations','Lightly Row','Song of the Wind','Go Tell Aunt Rhody','O Come, Little Children','May Song','Long, Long Ago','Allegro','Perpetual Motion','Allegretto','Andantino','Etude','Minuet 1','Minuet 2','Minuet 3','The Happy Farmer','Gavotte (Gossec)'],
  'Book 2':['Chorus from Judas Maccabaeus','Musette','Hunters\' Chorus','Long, Long Ago (variation)','Waltz','Bourrée (Handel)','The Two Grenadiers','Theme from Witches\' Dance','Gavotte from Mignon','Gavotte (Lully)','Minuet in G (Beethoven)','Minuet (Boccherini)'],
  'Book 3':['Gavotte (Martini)','Minuet (Bach)','Gavotte in G minor (Bach)','Humoresque (Dvořák)','Gavotte (Becker)','Gavotte in D (Bach)','Bourrée (Bach)'],
  'Book 4':['Seitz Concerto No. 2, 3rd mvt','Seitz Concerto No. 5, 1st mvt','Seitz Concerto No. 5, 3rd mvt','Vivaldi A minor, 1st mvt','Vivaldi A minor, 3rd mvt','Bach Double, 1st mvt'],
  'Book 5':['Gavotte (Bach)','Vivaldi G minor, 1st mvt','Country Dance (Weber)','German Dance (Dittersdorf)','Vivaldi G minor, 2nd mvt','Bach Double, 2nd mvt'],
  'Book 6':['La Folia (Corelli)','Sonata No. 3 in F (Handel)','Allegro (Fiocco)','Gavotte (Rameau)','Sonata No. 4 in D (Handel)'],
};
const CHAL_TYPES = {days:'practice days',minutes:'minutes',recordings:'recordings',streak:'day streak'};

/* ---- skills chart templates (Pre-Twinkle, 1A, 1B from Cynthia's sheet) ---- */
const CHART_SRC = [
 {id:'pre', name:'Pre-Twinkle', book:'Pre-Twinkle', src:'Your chart', sections:[
  ['Skills',['Take a bow','Rest position / playing position feet','Violin hand, bow hand','Parts of the violin and bow','String names','ID strings visually','ID strings aurally','Sing/clap all rhythms','ID all rhythms aurally','Arm scrub all rhythms','ID finger numbers','Pick up beans / perfect circles','Complete Groups 1–3 bow hold','Complete bow hold chart','School Bus Song','Up Like a Rocket','Steps to playing position','Balance object on violin','Set up bow hold and violin together','Bow landings on E string','Play all Twinkle rhythms on E string','Open string songs (pages 1–9)','Twinkle rhythms on E and A','Left hand shape','Fingers in table tops on string','Learning to read music (pages 12–17)','Basic music reading – Winning Rhythms','Twinkle – Tika Tika Stop Stop','Twinkle – Popcorn Pop','Twinkle – Down Berry Up Berry','Twinkle – Pineapple Pineapple','Twinkle – Teeny Tiny Baby Brother','Twinkle – Theme','Complete Twinkle chart']],
  ['Group 1 bow exercises',['Magic Circle – bow hand – how strong?','Magic Circle – gripping the pencil','Magic Circle – gripping the bow','Thumb wiggles','Bow grip exercise','Clothespin exercise','Pencil and rubber band exercise']],
  ['Group 2 bow exercises',['Vertical','Horizontal','Circles','Windshield wipers','Shoulder bowing (V for victory, U for you lose)']],
  ['Group 3 bow exercises',['Panda','String levels','String crossings','String guessing (level of bow)','Spider walk','Finger flexing – the pivoting bow grip']]]},
 {id:'1a', name:'Book 1 · Step by Step 1A', book:'Book 1', src:'Your chart', sections:[
  ['Lightly Row → Allegro',['Lightly Row Cuckoos','Lightly Row','A major scale','Lightning strokes (1 & 2)','Circle bows','Grasshopper','Song of the Wind','Finger Bird & Carpenter','Bow scheme (Ta Ti)','Finger preparation','ID finger numbers','Go Tell Aunt Rhody','Bow scheme on E string','Bow scheme + string crossing','O Come, Little Children','First Finger Dance','1st & 2nd bow scheme (fast short Ta Ta)','A major arpeggio','May Song','D major scale','1st & 2nd phrases','Middle section string crossings','Long, Long Ago (Second Finger Dance)','Thunderstorm (Second Finger Dance)','Raining & short lightning strokes','Two rapid passages','Allegro']]]},
 {id:'1b', name:'Book 1 · Step by Step 1B', book:'Book 1', src:'Your chart', sections:[
  ['Perpetual Motion → Gavotte',['Kitty and Mickey (Third Finger Dance)','Sections 1, 2 and 3','Perpetual Motion','The Bear Family','Low G major scale','High G major scale','Open D bow scheme','Middle section string crossings','Allegretto','Butterfly','The Old Fat Horse','The Beautiful White Horse','The Little Colt','First line bow scheme','Third line bow scheme','Andantino',"Come, Let's Take a Trip",'First & second section','Two string-crossing passages','Two waterfalls with ascents','Preparation for variation','Etude','G major scale with Minuet strokes','A major scale with Minuet strokes','B major scale with Minuet strokes','Prep. for measures 5/6 and 13/14','Bow distribution on 5/6 and 13/14','Final note with circle, and Grasshopper','High and low second finger','Minuet 1','First two measures of Minuet','Rapid passage','Prep. for measure 5/16','Prep. for measure 23/24','Minuet 2','Fourth Finger Dance','Hopping third finger','Little Bird','First and second section transition','Minuet 3','Fifth Finger Dance','G major scale with Farmer stroke','First section bow scheme','Happy Farmer','Three Hello exercises','High third finger on G string','Rapid passage','Gavotte']]]},
 {id:'2a', name:'Book 2 · Step by Step 2A', book:'Book 2', src:'Starter: check against your 2A book', sections:[
  ['Tonalization & scales',['Bell Song tonalization in G major','Bell Song tonalization in G minor','G major scale, two octaves','D major scale','A major scale']],
  ['Pieces',['Chorus from Judas Maccabaeus','Musette','Hunters\' Chorus','Long, Long Ago (variation)','Waltz','The Happy Squirrel','Bourrée (Handel)']]]},
 {id:'2b', name:'Book 2 · Step by Step 2B', book:'Book 2', src:'Starter: check against your 2B book', sections:[
  ['Preparation',['Violin Gymnastics','Fourth finger extension','Witches\' Dance: stop after each triplet group (last 4 measures)','Lully Gavotte preparatory exercises']],
  ['Pieces',['The Two Grenadiers','Theme from Witches\' Dance','Gavotte from Mignon','Gavotte (Lully)','Minuet in G (Beethoven)','Minuet (Boccherini)']]]},
 {id:'3a', name:'Book 3 · Step by Step 3A', book:'Book 3', src:'Starter: check against your 3A book', sections:[
  ['Shifting & scales',['Marionette Dance in third position (shifting prep)','Marionette Dance shifting exercise','G major scale, two octaves','D major scale, two octaves']],
  ['Pieces',['Gavotte (Martini)','Minuet (Bach)','Gavotte in G minor (Bach)','Humoresque (Dvořák)']]]},
 {id:'3b', name:'Book 3 · Step by Step 3B', book:'Book 3', src:'Starter: check against your 3B book', sections:[
  ['Preparation',['English Canon','Paganini Motion','Bach Bourrée preparatory exercises']],
  ['Pieces',['Gavotte (Becker)','Gavotte in D (Bach)','Bourrée (Bach)']]]},
 {id:'4', name:'Book 4', book:'Book 4', src:'Suggested: Step by Step ends at 3B', sections:[
  ['Technique',['Third position on all strings','Shifting 1st ↔ 3rd position','Martelé stroke','Spiccato preparation','Scales in 3rd position (two octaves)','Vibrato motion']],
  ['Pieces',['Seitz Concerto No. 2, 3rd mvt','Seitz Concerto No. 5, 1st mvt','Seitz Concerto No. 5, 3rd mvt','Vivaldi A minor, 1st mvt','Vivaldi A minor, 3rd mvt','Bach Double, 1st mvt (2nd violin)']]]},
];
function buildCharts(){ return CHART_SRC.map(c=>({id:c.id,name:c.name,book:c.book,src:c.src,sections:c.sections.map(([t,items],si)=>({id:c.id+'-s'+si,title:t,items:items.map((x,i)=>({id:`${c.id}-${si}-${i}`,title:x}))}))})); }
const STAT = ['','Taught','Developing','Completed'];
const chartById = id => S.charts.find(c=>c.id===id);
const chartItems = c => c ? c.sections.flatMap(s=>s.items) : [];
const defaultChart = book => ({'Pre-Twinkle':'pre','Book 1':'1a','Book 2':'2a','Book 3':'3a','Book 4':'4'})[book] || null;
const curChart = st => chartById(st.chart) || chartById(defaultChart(st.book)) || S.charts[0];
const prog = (sid,iid) => ((S.progress[sid]||{})[iid]) || null;
function chartCount(st, c){ const it = chartItems(c); return {done:it.filter(i=>(prog(st.id,i.id)||{}).s===3).length, dev:it.filter(i=>[1,2].includes((prog(st.id,i.id)||{}).s)).length, total:it.length}; }

function seedEvents(){
  const sat = n => { let d = new Date(TODAY_D.getFullYear(), TODAY_D.getMonth()+n, 1, 12); let c = 0; while(true){ if(d.getDay()===6 && ++c===3) return dkey(d); d = addDays(d,1); } };
  return [
    {id:'ev1',date:sat(0),time:'10:00',title:'Monthly group lesson',type:'group',audience:'all',fee:25,note:'Bring your review pieces.',applied:false},
    {id:'ev2',date:sat(1),time:'10:00',title:'Monthly group lesson',type:'group',audience:'all',fee:25,note:'',applied:false},
    {id:'ev3',date:dkey(new Date(TODAY_D.getFullYear(), 11, 12, 12)),time:'14:00',title:'Winter recital',type:'recital',audience:'g4',fee:0,note:'Dress rehearsal the Thursday before.',applied:false},
    {id:'ev4',date:(()=>{ let d = new Date(TODAY_D.getFullYear(),10,1,12), c=0; while(true){ if(d.getDay()===4 && ++c===4) return dkey(d); d = addDays(d,1);} })(),time:'',title:'Thanksgiving: no lessons',type:'closed',audience:'all',fee:0,note:'',applied:false},
  ];
}
function seedProgress(r){
  const pr = {}, set = (sid,cid,n) => { const c = CHART_SRC.find(x=>x.id===cid); let k=0; pr[sid] ||= {};
    c.sections.forEach((sec,si)=>sec[1].forEach((_,i)=>{ const id = `${cid}-${si}-${i}`; if(k<n) pr[sid][id] = {s:3,d:rel(-60+k)}; else if(k<n+2) pr[sid][id] = {s:2,d:rel(-6)}; else if(k===n+2) pr[sid][id] = {s:1,d:rel(-6)}; k++; })); };
  set('s4','pre',14); set('s2','pre',51); set('s2','1a',9); set('s1','pre',51); set('s1','1a',27); set('s1','1b',48); set('s1','2a',7);
  set('s5','2a',12); set('s5','2b',10); set('s5','3a',4); set('s3','3a',8); set('s3','3b',6); set('s3','4',5); set('s6','4',12);
  return pr;
}
function seed(){
  const r = mulberry32(7);
  const users = [
    {id:'t1',role:'teacher',name:'Cynthia Lancaster',email:'teacher@example.com'},
    {id:'p1',role:'parent',name:'Hannah Nguyen',kids:['s1','s2'],email:'hannah@example.com',status:'Active'},
    {id:'p2',role:'parent',name:'Marco Romero',kids:['s3'],email:'marco@example.com',status:'Active'},
    {id:'p3',role:'parent',name:'Jess Thompson',kids:['s4'],email:'jess@example.com',status:'Active'},
    {id:'p4',role:'parent',name:'Priya Patel',kids:['s5'],email:'priya@example.com',status:'Invite sent'},
    {id:'p5',role:'parent',name:'Carmen Ortiz',kids:['s6'],email:'carmen@example.com',status:'Active'},
    {id:'s1',role:'student',name:'Lily Nguyen',parent:'p1',book:'Book 2',lessonDay:2,goal:150,gems:42,dil:.85,pin:'4817',rate:120},
    {id:'s2',role:'student',name:'Owen Nguyen',parent:'p1',book:'Book 1',lessonDay:2,goal:70,gems:18,dil:.55,pin:'2290',rate:100},
    {id:'s3',role:'student',name:'Ava Romero',parent:'p2',book:'Book 4',lessonDay:4,goal:240,gems:96,dil:.95,pin:'7731',rate:140},
    {id:'s4',role:'student',name:'Eli Thompson',parent:'p3',book:'Book 1',lessonDay:3,goal:60,gems:7,dil:.4,pin:'1564',rate:100},
    {id:'s5',role:'student',name:'Maya Patel',parent:'p4',book:'Book 3',lessonDay:6,goal:180,gems:55,dil:.75,pin:'9042',rate:120},
    {id:'s6',role:'student',name:'Sam Ortiz',parent:'p5',book:'Book 6',lessonDay:4,goal:300,gems:130,dil:.9,pin:'3318',rate:160},
  ];
  users.forEach(u=>{ if(u.role==='student'){ u.ring='ultramarine'; u.owned=['ultramarine']; u.freezes=0; u.archived=false; }});
  const chartOf = {s1:'2a',s2:'1a',s3:'4',s4:'pre',s5:'3a',s6:'4'}; users.forEach(u=>{ if(chartOf[u.id]) u.chart = chartOf[u.id]; });
  const A = (sid,cat,title,goal,notes) => ({id:uid(),sid,cat,title,goal,notes,done:[]});
  const assignments = [
    A('s1','Tonalization','Open-string tonalization','3 minutes, slow full bows','Listen for a ringing tone at the balance point.'),
    A('s1','Working pieces',"Hunters' Chorus",'4 perfect repetitions','Keep the bow on the string through the crossings in line 2.'),
    A('s1','Working pieces','The Two Grenadiers','First 8 measures, slowly','Count the dotted rhythms out loud before you play.'),
    A('s1','Review','Chorus from Judas Maccabaeus + Musette','Play each once',''),
    A('s1','Scales & etudes','D major, two octaves','Metronome at 60',''),
    A('s1','Listening & reading','Book 2 recording','Once a day',''),
    A('s2','Tonalization','Bow hold check','10 "bunny" bow holds','Thumb bent, pinky on top.'),
    A('s2','Working pieces','Lightly Row','3 times, focus on the E string','Stop the bow before each new note.'),
    A('s2','Review','Twinkle Variations A–D','Play each once',''),
    A('s2','Listening & reading','Book 1 recording','Once a day',''),
    A('s3','Tonalization','Kreutzer No. 2 opening, détaché','5 minutes','Even bow speed from frog to tip.'),
    A('s3','Working pieces','Vivaldi A minor, 1st mvt','Measures 1–24 at quarter = 88','Recital piece. Lift the bow before the sixteenths in m. 9.'),
    A('s3','Review','Seitz Concerto No. 2, 3rd mvt','Play through once',''),
    A('s3','Scales & etudes','Shifting, 1st to 3rd position','2 minutes on each string','Slide on the old finger, quietly.'),
    A('s3','Listening & reading','Sight-read one Wohlfahrt line','One line a day',''),
    A('s4','Tonalization','Foot chart and rest position','5 times','Violin goes up on "ready, set, play".'),
    A('s4','Working pieces','Twinkle rhythm A on the E string','5 good repetitions','"Mississippi Hot Dog" with short bows in the middle.'),
    A('s4','Listening & reading','Book 1 recording','Once a day',''),
    A('s5','Tonalization','Long tones in 3rd position','3 minutes',''),
    A('s5','Working pieces','Gavotte in G minor (Bach)','B section, 3 times','Mark the shift in m. 14 in pencil.'),
    A('s5','Working pieces','Humoresque (Dvořák)','Middle section shifts','Slow and in tune before you add speed.'),
    A('s5','Review','Minuet (Bach)','Play through once',''),
    A('s5','Scales & etudes','G major, three octaves','Metronome at 66',''),
    A('s6','Working pieces','La Folia (Corelli)','Variations 4–6','Bring out the bass line on the chords.'),
    A('s6','Working pieces','Sonata No. 3 in F (Handel), 1st mvt','Whole movement with recording',''),
    A('s6','Review','Bach Double, 1st violin','Play through once',''),
    A('s6','Scales & etudes','Ševčík Op. 8 shifting','No. 3 and 4',''),
    A('s6','Scales & etudes','A major, three octaves with arpeggios','Metronome at 72',''),
  ];
  const sessions = [];
  users.filter(u=>u.role==='student').forEach(s=>{
    for(let i=34;i>=0;i--){
      const day = rel(-i);
      const p = i===0 ? (s.dil>.8 ? .9 : .2) : s.dil;
      if (r() < p){
        const min = Math.max(5, Math.round((s.goal/6)*(.6+r()*.8)/5)*5);
        const sa = assignments.filter(a=>a.sid===s.id);
        const it = sa[Math.floor(r()*sa.length)];
        sessions.push({id:uid(),sid:s.id,date:day,min,item:it?it.id:null});
        sa.forEach(a=>{ if(r()<.75 && !a.done.includes(day)) a.done.push(day); });
      }
    }
  });
  const latestNotes = {
    s1:"Great progress on Hunters' Chorus. Keep the bow on the string through the crossings. New this week: The Two Grenadiers, first 8 measures.",
    s2:'Owen is ready for Lightly Row! Work on stopping the bow before each new note.',
    s3:'Recital piece is set: Vivaldi A minor, 1st mvt. Focus on the opening 24 measures at 88.',
    s4:'Eli has a lovely bow hold now. Five good Twinkle A repetitions a day, short and happy.',
    s5:'The G minor Gavotte is coming along. Slow the B section down and mark the shift in m. 14.',
    s6:'Strong La Folia lesson. Bring out the bass line in variations 4–6.' };
  const olderNotes = ['Good week of practice. We reviewed tone and posture, then polished the working piece.','Focused on intonation in the working piece. Slow practice with a drone at home, please.','Lovely review pieces today. Keep listening to the recording every day.','We worked on bow distribution and a relaxed bow arm. Practice in small sections.'];
  const lessons = [];
  users.filter(u=>u.role==='student').forEach((st,si)=>{
    let d = new Date(TODAY_D); if(d.getDay()===st.lessonDay) d = addDays(d,-7); while(d.getDay()!==st.lessonDay) d = addDays(d,-1);
    const cur = assignments.filter(a=>a.sid===st.id);
    for(let w=4; w>=0; w--){
      const date = dkey(addDays(d,-7*w)), id = uid();
      const items = w===0 ? cur.map(a=>({cat:a.cat,title:a.title,goal:a.goal})) : cur.filter((_,i)=>(i+w)%3!==0).map(a=>({cat:a.cat,title:a.title,goal:a.goal}));
      lessons.push({id,sid:st.id,date,notes:w===0?latestNotes[st.id]:olderNotes[(si+w)%olderNotes.length],items});
      if(w===0) cur.forEach(a=>a.lessonId=id);
    }
  });
  const posts = [
    {id:uid(),sid:'s1',date:rel(-1),title:"Hunters' Chorus, full piece",dur:'1:12',likes:['p1'],comments:[{by:'p1',text:'She practiced this one all weekend!'}]},
    {id:uid(),sid:'s3',date:rel(-2),title:'Vivaldi A minor, opening',dur:'1:42',likes:['t1','p2','s6'],comments:[{by:'t1',text:'Beautiful clear tone in the opening. Next: keep the bow speed even in m. 9.'}]},
    {id:uid(),sid:'s4',date:rel(-4),title:'Twinkle A on the E string',dur:'0:38',likes:['t1','p3'],comments:[{by:'t1',text:'Such a nice bow hold, Eli! Keep those bows short and in the middle.'}]},
    {id:uid(),sid:'s6',date:rel(-3),title:'La Folia, variation 5',dur:'2:05',likes:['p5'],comments:[]},
  ];
  const ts = (daysAgo,h,m) => { const d = addDays(TODAY_D,-daysAgo); d.setHours(h,m); return d.toISOString(); };
  const threads = {
    p1:[{by:'p1',text:'Owen has a cold, so we may miss Tuesday. Could he do a makeup lesson?',at:ts(3,19,12)},{by:'t1',text:'Of course! Thursday at 4:30 works if that suits you.',at:ts(3,20,2)},{by:'p1',text:'Perfect, thank you.',at:ts(3,20,10)}],
    p2:[{by:'t1',text:'Ava’s recital piece is the Vivaldi A minor, 1st movement. She’s ready!',at:ts(4,17,40)}],
    p3:[], p4:[], p5:[],
  };
  const groups = [
    {id:'g1',name:'Book 1 group class',members:['s2','s4']},
    {id:'g2',name:'Book 2–3 group class',members:['s1','s5']},
    {id:'g3',name:'Advanced ensemble',members:['s3','s6']},
    {id:'g4',name:'Winter recital',members:['s1','s3','s5','s6']},
  ];
  const announcements = [
    {id:uid(),title:'Group class this Saturday',text:'Group class is Saturday at 10:00 at the church hall. Bring your review pieces!',audience:'all',pinned:true,at:ts(2,9,0),reads:['p1','s1','s3','p2','s6']},
    {id:uid(),title:'Winter recital',text:'Our winter recital is Saturday, December 12 at 2:00. Dress rehearsal is the Thursday before.',audience:'g4',pinned:false,at:ts(5,18,30),reads:['s3','p2']},
  ];
  const lib = [];
  const L = (book,cat,title,goal,notes,video) => lib.push({id:uid(),book,cat,title,goal,notes:notes||'',video:!!video});
  Object.entries(PIECES).forEach(([b,ps])=>ps.forEach((p,i)=>L(b,'Working pieces',p,'3 good repetitions','',i%3===0)));
  L('All books','Tonalization','Open-string tonalization','3 minutes, slow full bows','Ringing tone at the balance point.',true);
  L('All books','Tonalization','Bow hold check','10 "bunny" bow holds','Thumb bent, pinky on top.',true);
  L('Pre-Twinkle','Tonalization','Foot chart and rest position','5 times','',true);
  L('Pre-Twinkle','Working pieces','Twinkle rhythm A on the E string','5 good repetitions','Short bows in the middle.',true);
  L('Book 2','Scales & etudes','D major, two octaves','Metronome at 60','');
  L('Book 3','Scales & etudes','G major, three octaves','Metronome at 66','');
  L('Book 4','Scales & etudes','Shifting, 1st to 3rd position','2 minutes on each string','Slide on the old finger, quietly.',true);
  L('Book 6','Scales & etudes','Ševčík Op. 8 shifting','No. 3 and 4','');
  L('All books','Listening & reading','Listen to your book recording','Once a day','');
  L('Book 4','Listening & reading','Sight-read one Wohlfahrt line','One line a day','');
  const challenges = [
    {id:uid(),title:'Fall practice streak',desc:'Practice on 20 different days before the deadline.',type:'days',target:20,gems:50,start:rel(-14),end:rel(13),audience:'all',claimed:[]},
    {id:uid(),title:'300 Minute Club',desc:'Log 300 minutes of practice.',type:'minutes',target:300,gems:40,start:rel(-12),end:rel(18),audience:'all',claimed:[]},
    {id:uid(),title:'Share a review piece',desc:'Post one recording of a review piece this week.',type:'recordings',target:1,gems:15,start:rel(-5),end:rel(6),audience:'all',claimed:[]},
    {id:uid(),title:'Twinkle every day',desc:'Book 1 friends: practice 5 days in a row.',type:'streak',target:5,gems:20,start:rel(-7),end:rel(7),audience:'g1',claimed:[]},
  ];
  const rewards = [
    {id:uid(),name:'Sticker of your choice',cost:10,desc:'Pick from the sticker box at your lesson.'},
    {id:uid(),name:'Pencil or eraser',cost:15,desc:'Music-themed pencils and erasers.'},
    {id:uid(),name:'Pick the group-class game',cost:25,desc:'You choose the game at the next group class.'},
    {id:uid(),name:'Choose a fun piece to learn',cost:60,desc:'Any song you like, arranged for your level.'},
  ];
  const redemptions = [{id:uid(),sid:'s3',reward:rewards[2].id,date:rel(-1),status:'pending'}];
  users.forEach(u=>delete u.dil);
  // lesson schedule
  const slots = []; const sl = (day,start,len,sid) => slots.push({id:uid(),day,start,len,sid:sid||null});
  sl(2,'15:30',30); sl(2,'16:00',30,'s1'); sl(2,'16:30',30,'s2'); sl(2,'17:00',30); sl(2,'17:30',30);
  sl(3,'16:00',30,'s4'); sl(3,'16:30',30); sl(3,'17:00',45);
  sl(4,'15:30',30); sl(4,'16:00',45,'s3'); sl(4,'16:45',60,'s6'); sl(4,'17:45',30);
  sl(6,'09:00',30,'s5'); sl(6,'09:30',30); sl(6,'10:00',30);
  // billing: three months of invoices
  const inv = [], pays = [];
  const famRates = {p1:['s1','s2'],p2:['s3'],p3:['s4'],p4:['s5'],p5:['s6']};
  [-2,-1,0].forEach(off=>{ const d = new Date(TODAY_D.getFullYear(), TODAY_D.getMonth()+off, 1, 12); const m = dkey(d).slice(0,7);
    Object.entries(famRates).forEach(([pid,kids])=>inv.push({id:uid(),pid,month:m,lines:kids.map(k=>{const st=users.find(u=>u.id===k);return {id:uid(),sid:k,label:`${st.name.split(' ')[0]} · monthly tuition`,amount:st.rate,kind:'tuition'};})})); });
  const mStart = off => dkey(new Date(TODAY_D.getFullYear(), TODAY_D.getMonth()+off, 3, 12));
  pays.push({id:uid(),pid:'p1',date:mStart(-2),amount:220,method:'Cash',note:''},{id:uid(),pid:'p1',date:mStart(-1),amount:220,method:'Cash',note:''});
  pays.push({id:uid(),pid:'p2',date:mStart(-2),amount:140,method:'Check',note:'Check #1042'},{id:uid(),pid:'p2',date:mStart(-1),amount:140,method:'Cash',note:''},{id:uid(),pid:'p2',date:TODAY,amount:140,method:'Cash',note:''});
  pays.push({id:uid(),pid:'p3',date:mStart(-2),amount:100,method:'Cash',note:''});
  pays.push({id:uid(),pid:'p4',date:mStart(-2),amount:120,method:'Cash',note:''},{id:uid(),pid:'p4',date:mStart(-1),amount:60,method:'Cash',note:'Will bring the rest next week'});
  pays.push({id:uid(),pid:'p5',date:mStart(-2),amount:160,method:'Venmo',note:''},{id:uid(),pid:'p5',date:mStart(-1),amount:160,method:'Cash',note:''});
  inv.find(i=>i.pid==='p5'&&i.month===dkey(TODAY_D).slice(0,7)).lines.push({id:uid(),label:'Winter recital fee',amount:15,kind:'extra'});
  const gemLog = [
    {id:uid(),sid:'s3',amount:10,reason:'Great recital run-through',date:rel(-4),by:'t1'},
    {id:uid(),sid:'s4',amount:-3,reason:'Forgot violin at lesson',date:rel(-5),by:'t1'},
    {id:uid(),sid:'s1',amount:5,reason:'Helped a Book 1 friend in group class',date:rel(-2),by:'t1'},
  ];
  return {users,assignments,sessions,lessons,posts,threads,groups,announcements,library:lib,challenges,rewards,redemptions,signoffs:{},
    events:seedEvents(), schedule:{open:false,term:'Fall 2026',slots}, invoices:inv, payments:pays, gemLog, charts:buildCharts(), progress:seedProgress(r),
    settings:{studio:'Cynthia’s Suzuki Studio',joinCode:'LANC-4821',ppm:10,minPerGem:5,defaultGoal:120,defaultRate:120,leaderboard:true,signoff:true,recordings:true}};
}

let S = blankState();
function save(){
  return persistStudio(S).catch(err => { console.error(err); toast(err.message || 'Couldn’t save that. Check your connection and try again.'); });
}
let UI = { user:null, account:null, authRole:null, booting:true, needsConsent:false, configError:false, authError:'', authMode:'password', tab:'dashboard', child:null, view:null, thread:null, menu:false, libBook:'All', libCat:'All', libQ:'', assign:null, lbRange:7, billMonth:null, billFam:null, stTab:'lessons', draft:null, chartView:null, editChart:'pre' };
let TIMER = { running:false, start:0, acc:0, item:'' };
let enteredFor = null;

/* ============ derived ============ */
const user = id => S.users.find(u=>u.id===id);
const me = () => user(UI.user);
const students = () => S.users.filter(u=>u.role==='student' && !u.archived);
const teacher = () => S.users.find(u=>u.role==='teacher');
const assignFor = sid => S.assignments.filter(a=>a.sid===sid);
const sessFor = sid => S.sessions.filter(s=>s.sid===sid);
const groupsOf = sid => S.groups.filter(g=>g.members.includes(sid));
function weekStart(st){ let d = new Date(TODAY_D); while(d.getDay()!==st.lessonDay) d = addDays(d,-1); return d; }
function weekDays(st){ const s = weekStart(st); return Array.from({length:7},(_,i)=>dkey(addDays(s,i))); }
function minsOn(sid,k){ return sessFor(sid).filter(s=>s.date===k).reduce((a,s)=>a+s.min,0); }
function minsBetween(sid,a,b){ return sessFor(sid).filter(s=>s.date>=a && s.date<=b).reduce((x,s)=>x+s.min,0); }
function weekMin(st){ return weekDays(st).filter(k=>k<=TODAY).reduce((a,k)=>a+minsOn(st.id,k),0); }
function daysInto(st){ return Math.round((TODAY_D - weekStart(st))/864e5)+1; }
function streak(st){
  const days = new Set(sessFor(st.id).map(s=>s.date)); let n=0, freezes=st.freezes||0;
  let d = new Date(TODAY_D); if(!days.has(TODAY)) d = addDays(d,-1);
  for(let i=0;i<400;i++){ const k = dkey(d); if(days.has(k)) n++; else if(freezes>0){ freezes--; } else break; d = addDays(d,-1); }
  return n;
}
function lastPracticed(st){ const ds = sessFor(st.id).map(s=>s.date).sort(); return ds.length ? ds[ds.length-1] : null; }
function status(st){
  const w = weekMin(st), expected = st.goal*daysInto(st)/7;
  if (w===0) return ['Not started','bad'];
  const r = w/expected;
  if (r>=.9) return ['On track','good'];
  if (r>=.5) return ['A bit behind','warn'];
  return ['Needs a nudge','bad'];
}
const totalMin = st => sessFor(st.id).reduce((a,s)=>a+s.min,0);
const points = st => totalMin(st)*S.settings.ppm;
const MEDAL_COLORS = {gold:['Gold','#7D5A08','#FBF1D9'], silver:['Silver','#4F5B70','#EEF1F6'], bronze:['Bronze','#86461A','#F7E6D8'], blue:['Blue','#2E4FD0','#E5EAFB'], green:['Green','#1A6E49','#E1F3EA'], purple:['Purple','#6B3591','#F1E7F8']};
const MEDAL_RULES = {manual:'I award it by hand', first:'Logs their first practice', streak:'Practices days in a row', minutes:'Reaches total practice minutes', goal:'Reaches their weekly goal', recordings:'Shares recordings', chart:'Completes a whole skills chart'};
const DEFAULT_MEDALS = () => [
  {id:'m1',name:'First Note',desc:'Logged your first practice',ch:'1',color:'bronze',rule:'first',n:1},
  {id:'m2',name:'Seven Straight',desc:'Practiced 7 days in a row',ch:'7',color:'silver',rule:'streak',n:7},
  {id:'m3',name:'Goal Getter',desc:'Reached your weekly goal',ch:'G',color:'green',rule:'goal',n:1},
  {id:'m4',name:'On Stage',desc:'Shared a recording',ch:'R',color:'blue',rule:'recordings',n:1},
  {id:'m5',name:'500 Club',desc:'Practiced 500 minutes in all',ch:'500',color:'gold',rule:'minutes',n:500},
  {id:'m6',name:'Book Finisher',desc:'Completed a whole skills chart',ch:'★',color:'purple',rule:'chart',n:1},
];
function medalRuleText(m){ const n = Number(m.n)||1;
  return {manual:'Awarded by you', first:'First practice logged', streak:`${n}-day practice streak`, minutes:`${n.toLocaleString()} total minutes`, goal:'Weekly goal reached', recordings:`${n} recording${n===1?'':'s'} shared`, chart:'A skills chart completed'}[m.rule]||''; }
function medalAuto(m, st){ const n = Number(m.n)||1;
  switch(m.rule){ case 'first': return sessFor(st.id).length>0; case 'streak': return streak(st)>=n; case 'minutes': return totalMin(st)>=n; case 'goal': return weekMin(st)>=st.goal;
    case 'recordings': return S.posts.filter(p=>p.sid===st.id).length>=n; case 'chart': return S.charts.some(c=>{ const k = chartCount(st,c); return k.total && k.done===k.total; }); default: return false; } }
const medalGiven = (m, st) => ((S.medalAwards||{})[st.id]||[]).some(x=>x.mid===m.id);
const medalEarned = (m, st) => medalGiven(m,st) || medalAuto(m,st);
function medalSVG(m, got, size=64){ const [,fg,bg] = MEDAL_COLORS[m.color]||MEDAL_COLORS.gold, ch = String(m.ch||'★');
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" style="${got?'':'opacity:.45'}"><circle cx="32" cy="32" r="29" fill="${got?bg:'var(--surface-2)'}" stroke="${got?fg:'var(--ctl)'}" stroke-width="3"/><circle cx="32" cy="32" r="21" fill="none" stroke="${got?fg:'var(--ctl)'}" stroke-width="1.5" stroke-dasharray="2 3"/><text x="32" y="38.5" text-anchor="middle" font-family="Nunito, system-ui" font-weight="900" font-size="${ch.length>2?14:18}" fill="${got?fg:'var(--muted)'}">${esc(ch)}</text></svg>`; }
function badges(st){ return (S.medals||[]).map(m=>({...m, got:medalEarned(m,st)})); }
function tMedals(){
  const sts = students();
  const cards = (S.medals||[]).map(m=>{ const n = sts.filter(st=>medalEarned(m,st)).length;
    return `<section class="card medalcard">${medalSVG(m,true,72)}<div class="stack" style="gap:2px;align-items:center"><h3>${esc(m.name)}</h3><div class="small muted">${esc(m.desc||'')}</div></div>
      <span class="pill ${m.rule==='manual'?'accent':'neutral'}">${esc(medalRuleText(m))}</span>
      <div class="small"><strong class="num">${n}</strong> <span class="muted">of ${sts.length} students have it</span></div>
      <div class="row" style="gap:6px;justify-content:center"><button class="btn sm primary" data-act="modal" data-id="awardMedal" data-ref="${m.id}">Award</button><button class="btn sm" data-act="modal" data-id="medal" data-ref="${m.id}">Edit</button><button class="btn sm ghost" data-act="rmMedal" data-id="${m.id}" style="color:var(--bad)">Delete</button></div></section>`; }).join('');
  return `${pageHead('Medals','Students earn these on their own or from you. They show on each student’s Rewards page.','<button class="btn dark" data-act="modal" data-id="medal">+ New medal</button>')}
    <div class="medalgrid">${cards||'<p class="empty">No medals yet. Make your first one.</p>'}</div>`;
}
function medalModal(m){
  const e = m || {name:'',desc:'',ch:'',color:'gold',rule:'manual',n:1};
  return modal(m?'Edit medal':'New medal', `<form class="formgrid" data-form="saveMedal"><input type="hidden" name="id" value="${m?m.id:''}">
    <div class="full row" style="gap:16px;align-items:center"><div id="medalPrev">${medalSVG(e,true,72)}</div><div class="small muted" style="flex:1;min-width:160px">This is how it looks once a student earns it. Until then it shows greyed out.</div></div>
    <label class="field full" for="mdName">Medal name<input type="text" id="mdName" name="name" value="${esc(e.name)}" required placeholder="e.g. Book 1 Graduate"></label>
    <label class="field" for="mdCh">Text on the medal<input type="text" id="mdCh" name="ch" value="${esc(e.ch)}" maxlength="3" placeholder="1–3 characters, e.g. B1" data-input="medalPrev"></label>
    <label class="field" for="mdColor">Color<select id="mdColor" name="color" data-change="medalPrev">${Object.entries(MEDAL_COLORS).map(([k,v])=>`<option value="${k}" ${k===e.color?'selected':''}>${v[0]}</option>`).join('')}</select></label>
    <label class="field full" for="mdDesc">What it’s for (students see this)<input type="text" id="mdDesc" name="desc" value="${esc(e.desc)}" placeholder="e.g. Graduated from Book 1"></label>
    <label class="field" for="mdRule">How it’s earned<select id="mdRule" name="rule">${Object.entries(MEDAL_RULES).map(([k,v])=>`<option value="${k}" ${k===e.rule?'selected':''}>${v}</option>`).join('')}</select></label>
    <label class="field" for="mdN">Number needed<input type="number" id="mdN" name="n" min="1" value="${Number(e.n)||1}"></label>
    <p class="full small muted">The number counts days for a streak, minutes for practice time, or recordings shared. You can award any medal by hand too.</p>${mfoot(m?'Save medal':'Create medal')}</form>`);
}
function awardModal(m){
  if(!m) return '';
  const sts = students().slice().sort((a,b)=>a.name.localeCompare(b.name));
  return modal(`Award “${m.name}”`, `<form class="stack" data-form="awardMedal" data-id="${m.id}"><p class="small muted">Check the students who should have this medal. Uncheck to take back one you gave.</p>
    <div class="grid2" style="gap:8px">${sts.map(st=>{ const auto = medalAuto(m,st), given = medalGiven(m,st);
      return `<label class="chk"><input type="checkbox" name="sid" value="${st.id}" ${given||auto?'checked':''} ${auto&&!given?'disabled':''}>${esc(st.name)}${auto?' <span class="small muted">(earned)</span>':''}</label>`; }).join('')}</div>${mfoot('Save')}</form>`);
}
function chalFor(st){ return S.challenges.filter(c=>c.audience==='all' || (S.groups.find(g=>g.id===c.audience)||{members:[]}).members.includes(st.id)); }
function chalAudience(c){ return c.audience==='all' ? students() : students().filter(s=>(S.groups.find(g=>g.id===c.audience)||{members:[]}).members.includes(s.id)); }
function chalProgress(c, st){
  const end = c.end < TODAY ? c.end : TODAY;
  if(c.type==='minutes') return minsBetween(st.id,c.start,end);
  if(c.type==='days') return new Set(sessFor(st.id).filter(s=>s.date>=c.start && s.date<=end).map(s=>s.date)).size;
  if(c.type==='recordings') return S.posts.filter(p=>p.sid===st.id && p.date>=c.start && p.date<=end).length;
  if(c.type==='streak') return streak(st);
  return 0;
}
const chalActive = c => c.end >= TODAY && c.start <= TODAY;
const ringColor = st => (RINGS[st.ring]||RINGS.ultramarine).color;
function avatar(u,cls=''){
  const ring = u.role==='student' ? ringColor(u) : (u.role==='teacher' ? 'var(--gold)' : 'var(--line)');
  return `<span class="av ${cls}" style="--ring:${ring}" aria-hidden="true">${esc(initials(u.name))}</span>`;
}
const signKey = st => st.id+'@'+dkey(weekStart(st));
const pendingRedemptions = () => S.redemptions.filter(r=>r.status==='pending');
const needFeedback = () => S.posts.filter(p=>!p.comments.some(c=>(user(c.by)||{}).role==='teacher'));
function annFor(u){
  const kids = u.role==='parent' ? u.kids : u.role==='student' ? [u.id] : null;
  return S.announcements.filter(a=>a.audience==='all' || !kids || kids.some(k=>(S.groups.find(g=>g.id===a.audience)||{members:[]}).members.includes(k)))
    .sort((a,b)=>(b.pinned-a.pinned) || b.at.localeCompare(a.at));
}

/* schedule + billing helpers */
const toMin = t => { const [h,m] = t.split(':').map(Number); return h*60+m; };
const fmtTime = mins => { const h = Math.floor(mins/60), m = mins%60; return `${((h+11)%12)+1}:${pad(m)} ${h<12?'AM':'PM'}`; };
const slotFor = sid => S.schedule.slots.find(s=>s.sid===sid);
const lessonLabel = st => { const sl = slotFor(st.id); return sl ? `${DOW[sl.day]}s at ${fmtTime(toMin(sl.start))}` : `${DOW[st.lessonDay]}s · no time set`; };
const MONTH = TODAY.slice(0,7);
const monthName = m => { const [y,mm] = m.split('-').map(Number); return new Date(y,mm-1,1).toLocaleDateString(undefined,{month:'long',year:'numeric'}); };
const money = n => (n<0?'−':'') + '$' + Math.abs(n).toLocaleString(undefined,{minimumFractionDigits:Math.abs(n)%1?2:0,maximumFractionDigits:2});
const famKids = pid => (user(pid).kids||[]).map(user).filter(k=>k && !k.archived);
const families = () => S.users.filter(u=>u.role==='parent' && famKids(u.id).length);
const invFor = (pid,m) => S.invoices.find(i=>i.pid===pid && i.month===m);
const invTotal = inv => inv ? inv.lines.reduce((a,l)=>a+Number(l.amount),0) : 0;
const tuitionLines = pid => famKids(pid).map(k=>({id:uid(),sid:k.id,label:`${first(k.name)} · monthly tuition`,amount:Number(k.rate)||0,kind:'tuition'}));
function ensureInvoices(){ families().forEach(p=>{ if(!invFor(p.id,MONTH)) S.invoices.push({id:uid(),pid:p.id,month:MONTH,lines:tuitionLines(p.id)}); }); }
const paidTotal = pid => S.payments.filter(x=>x.pid===pid).reduce((a,x)=>a+Number(x.amount),0);
const billedTotal = pid => S.invoices.filter(i=>i.pid===pid && i.month<=MONTH).reduce((a,i)=>a+invTotal(i),0);
const balance = pid => Math.round((billedTotal(pid)-paidTotal(pid))*100)/100;
function famStatus(pid){
  const bal = balance(pid), cur = invTotal(invFor(pid,MONTH));
  if (bal<=0.004) return ['Paid up','good'];
  if (bal>cur+0.004) return ['Past due','bad'];
  if (S.payments.some(x=>x.pid===pid && x.date.startsWith(MONTH))) return ['Partly paid','warn'];
  return ['Due','warn'];
}
function cleanHTML(h){
  const t = document.createElement('template'); t.innerHTML = String(h||'');
  const ok = new Set(['B','STRONG','I','EM','U','S','STRIKE','DEL','H1','H2','H3','P','DIV','BR','UL','OL','LI','A','FONT','SPAN','BLOCKQUOTE']);
  const walk = node => { [...node.childNodes].forEach(n=>{ if(n.nodeType===1){
      if(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','TEMPLATE'].includes(n.tagName)){ n.remove(); return; }
      walk(n);
      if(!ok.has(n.tagName)){ n.replaceWith(...n.childNodes); return; }
      const keep = {};
      if(n.tagName==='A'){ const h = n.getAttribute('href')||''; if(/^https?:\/\//i.test(h)) keep.href = h; }
      if(n.tagName==='FONT'){ const c = n.getAttribute('color')||''; if(/^(#[0-9a-f]{3,8}|[a-z]+)$/i.test(c)) keep.color = c; }
      if(n.tagName==='SPAN'){ const m = (n.getAttribute('style')||'').match(/color:\s*(#[0-9a-f]{3,8}|rgb\([\d,\s]+\)|[a-z]+)/i); if(m) keep.style = 'color:'+m[1]; }
      [...n.attributes].forEach(a=>n.removeAttribute(a.name)); Object.entries(keep).forEach(([k,v])=>n.setAttribute(k,v));
      if(n.tagName==='A'){ n.setAttribute('target','_blank'); n.setAttribute('rel','noopener'); }
    } else if(n.nodeType!==3) n.remove(); }); };
  walk(t.content); return t.innerHTML;
}
const plainText = h => { const t = document.createElement('template'); t.innerHTML = String(h||'').replace(/<(br|\/p|\/div|\/li|\/h[1-3])>/gi,' $&'); return t.content.textContent.replace(/\s+/g,' ').trim(); };
const itemHTML = it => it.html ? cleanHTML(it.html) : esc(it.goal||'');
const EV_TYPES = {group:'Group lesson',recital:'Recital',closed:'Studio closed',other:'Other'};
const evStudents = ev => ev.audience==='all' ? students() : students().filter(s=>(S.groups.find(g=>g.id===ev.audience)||{members:[]}).members.includes(s.id));
function applyEventCharge(ev){
  if(ev.applied || !(Number(ev.fee)>0)) { ev.applied = true; return; }
  const m = ev.date.slice(0,7);
  evStudents(ev).forEach(st=>{ const pid = st.parent; let iv = invFor(pid,m); if(!iv){ iv = {id:uid(),pid,month:m,lines:tuitionLines(pid)}; S.invoices.push(iv); }
    iv.lines.push({id:uid(),label:`${first(st.name)} · ${ev.title}`,amount:Number(ev.fee),kind:'extra',ev:ev.id}); });
  ev.applied = true;
}
function removeEventCharge(id){ S.invoices.forEach(iv=>iv.lines = iv.lines.filter(l=>l.ev!==id)); }
const eventsOn = k => (S.events||[]).filter(e=>e.date===k).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
function visibleEvent(ev, u){ if(u.role==='teacher' || ev.audience==='all') return true; const kids = u.role==='parent'?u.kids:[u.id]; return kids.some(k=>(S.groups.find(g=>g.id===ev.audience)||{members:[]}).members.includes(k)); }
function logGems(sid, amount, reason, by){ (S.gemLog ||= []).push({id:uid(),sid,amount,reason,date:TODAY,by}); }
const audName = a => a==='all' ? 'Everyone' : ((S.groups.find(g=>g.id===a)||{name:'A group'}).name);

/* ============ components ============ */
function goalRing(st){
  const w = weekMin(st), pct = Math.min(w/st.goal,1), r=56, c=2*Math.PI*r;
  return `<div class="ring-wrap"><svg viewBox="0 0 132 132" width="132" height="132" role="img" aria-label="${w} of ${st.goal} minutes this week">
    <circle cx="66" cy="66" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="13"/>
    <circle cx="66" cy="66" r="${r}" fill="none" stroke="var(--accent)" stroke-width="13" stroke-linecap="round" stroke-dasharray="${(c*pct).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 66 66)"/>
  </svg><div class="ring-label"><span class="big num">${w}</span><span class="small muted">of ${st.goal} min</span></div></div>`;
}
function weekChart(st){
  const days = weekDays(st), vals = days.map(k=>k<=TODAY?minsOn(st.id,k):0), target = Math.round(st.goal/7);
  const W=336,H=150,top=18,bot=24,left=6,right=6, max = Math.max(...vals, target*1.4, 10);
  const bw = (W-left-right)/7, y = v => top + (H-top-bot)*(1-v/max);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Minutes practiced each day this week">`;
  days.forEach((k,i)=>{
    const v = vals[i], x = left + i*bw + bw*.18, w = bw*.64, future = k>TODAY;
    if (v>0) s += `<rect x="${x.toFixed(1)}" y="${y(v).toFixed(1)}" width="${w.toFixed(1)}" height="${(H-bot-y(v)).toFixed(1)}" rx="6" fill="var(--accent)" opacity="${v>=target?1:.5}"/><text x="${(x+w/2).toFixed(1)}" y="${(y(v)-4).toFixed(1)}" text-anchor="middle">${v}</text>`;
    else s += `<rect x="${x.toFixed(1)}" y="${H-bot-3}" width="${w.toFixed(1)}" height="3" rx="1.5" fill="var(--line)" opacity="${future?.5:1}"/>`;
    s += `<text x="${(x+w/2).toFixed(1)}" y="${H-7}" text-anchor="middle" style="${k===TODAY?'fill:var(--ink);font-weight:900':''}">${DOW[parseKey(k).getDay()].slice(0,3)}</text>`;
  });
  s += `<line x1="${left}" x2="${W-right}" y1="${y(target).toFixed(1)}" y2="${y(target).toFixed(1)}" stroke="var(--gold)" stroke-dasharray="4 4" stroke-width="1.5"/><text x="${W-right}" y="${(y(target)-5).toFixed(1)}" text-anchor="end" style="fill:var(--gold)">daily target ${target} min</text></svg>`;
  return `<div class="chart">${s}</div>`;
}
function itemRow(a, st, mode){
  const done = a.done.includes(TODAY), days = weekDays(st);
  if(mode==='timer'){ const att = (a.files||[]).length + (a.video?1:0);
    return `<div class="item ${done?'done':''} rchk"><button class="pmain" data-act="pItem" data-id="${a.id}"><div class="t">${esc(a.title)}</div><div class="g"><span>${esc(a.cat)}</span>${att?`<span>·</span>${CLIP}<span>${att} attachment${att>1?'s':''}</span>`:''}<span>· Tap for details</span></div></button><button class="check" data-act="toggle" data-id="${a.id}" aria-pressed="${done}" aria-label="Check off ${esc(a.title)}">${ICON.check}</button></div>`; }
  const dots = days.map(k=>`<i class="${a.done.includes(k)?'on':''}" title="${DOW[parseKey(k).getDay()]}"></i>`).join('');
  const left = (mode==='student'||mode==='timer')
    ? `<button class="check" data-act="toggle" data-id="${a.id}" aria-pressed="${done}" aria-label="Mark ${esc(a.title)} done today">${ICON.check}</button>`
    : `<span class="check" aria-hidden="true">${ICON.check}</span>`;
  const right = mode==='student' ? `<button class="btn sm" data-act="practice" data-id="${a.id}">Practice</button>`
              : mode==='teacher' ? `<button class="btn sm ghost" data-act="rmAssign" data-id="${a.id}" aria-label="Remove ${esc(a.title)}">Remove</button>` : '';
  return `<div class="item ${done?'done':''} ${mode==='timer'?'rchk':''}">${left}<div style="min-width:0"><div class="t">${esc(a.title)}</div>${a.html?`<div class="g rich">${cleanHTML(a.html)}</div>`:`<div class="g">${esc(a.goal)}</div>`}${a.notes?`<div class="n">${esc(a.notes)}</div>`:''}${(a.files||[]).length?`<div class="small" style="margin-top:4px;color:var(--muted)">${(a.files||[]).map(f=>f.url?`<a href="${f.url}" target="_blank" rel="noopener" style="color:var(--accent);margin-right:8px">${esc(f.name)}</a>`:esc(f.name)).join(' ')}</div>`:''}<div class="dots" aria-label="Days done this week">${dots}</div></div>${right}</div>`;
}
function assignList(st, mode){
  const list = assignFor(st.id);
  if(!list.length) return `<p class="empty">No assignments yet.</p>`;
  return CATS.filter(c=>list.some(a=>a.cat===c)).map(c=>`<div class="cat"><div class="eyebrow">${c}</div>${list.filter(a=>a.cat===c).map(a=>itemRow(a,st,mode)).join('')}</div>`).join('');
}
const lessonsOf = sid => S.lessons.filter(l=>l.sid===sid).sort((a,b)=>b.date.localeCompare(a.date));
const itemTitle = s => s.itemTitle || (S.assignments.find(a=>a.id===s.item)||{}).title || 'General practice';
function latestNote(st){
  const l = lessonsOf(st.id)[0]; const n = l && l.notes ? {date:l.date,text:l.notes} : null;
  return n ? `<div class="stack"><div class="eyebrow">Lesson notes · ${fmtDate(n.date)}</div><div class="note">${esc(n.text)}</div></div>` : '<p class="empty">No lesson notes yet.</p>';
}
function annBanners(u, max=3){
  const list = annFor(u).slice(0,max); if(!list.length) return '';
  return `<section class="card anncard"><div class="card-h"><h2 class="row" style="gap:8px">${ICON.megaphone.replace('<svg','<svg width="20" height="20" style="color:var(--accent)"')}Announcements</h2></div>
    <div class="annlist">${list.map(a=>`<div class="annitem"><div class="row" style="justify-content:space-between;gap:8px"><div class="row" style="gap:8px"><strong>${esc(a.title)}</strong>${a.pinned?'<span class="pill accent">Pinned</span>':''}</div><span class="small muted">${relDay(a.at.slice(0,10))}</span></div><div>${esc(a.text)}</div></div>`).join('')}</div></section>`;
}
function postCard(p){
  const st = user(p.sid), u = me(), liked = p.likes.includes(u.id);
  const media = p.blob ? (p.kind==='audio' ? `<audio controls src="${p.blob}"></audio>` : `<video controls playsinline src="${p.blob}"></video>`) : `<div class="ph">${ICON.feed}<span>Recording · ${esc(p.dur)}</span></div>`;
  const comments = p.comments.map(c=>{ const cu=user(c.by); if(!cu) return ''; return `<div class="comment">${avatar(cu,'sm')}<div class="b"><strong>${esc(first(cu.name))}${cu.role==='teacher'?' (teacher)':''}</strong> ${esc(c.text)}</div></div>`; }).join('');
  const needsFb = !p.comments.some(c=>(user(c.by)||{}).role==='teacher');
  return `<article class="card stack"><div class="row" style="justify-content:space-between"><div class="who">${avatar(st)}<div style="min-width:0"><div style="font-weight:800">${esc(st.name)}</div><div class="small muted">${esc(st.book)} · ${relDay(p.date)}</div></div></div>${needsFb && u.role==='teacher'?'<span class="pill warn">Needs feedback</span>':''}</div>
    <h3>${esc(p.title)}</h3><div class="media">${media}</div>
    <div class="row"><button class="btn sm" data-act="like" data-id="${p.id}" aria-pressed="${liked}">${liked?'Liked':'Like'} · ${p.likes.length}</button></div>
    ${comments?`<div class="stack" style="gap:8px">${comments}</div>`:''}
    <form class="row" data-form="comment" data-id="${p.id}" style="flex-wrap:nowrap"><input type="text" id="c-${p.id}" name="text" placeholder="${u.role==='teacher'?'Leave feedback…':'Add a comment…'}" aria-label="Comment" required><button class="btn sm primary">Post</button></form></article>`;
}
const MINOR = new Set(['a','an','and','as','at','but','by','for','in','of','on','or','the','to','vs','with']);
function titleCase(t){ return String(t).split(' ').map((w,i)=>{ if(!w || /^[&<]/.test(w)) return w; const lw = w.toLowerCase(); if(i>0 && MINOR.has(lw)) return lw; return w.charAt(0).toUpperCase()+w.slice(1); }).join(' '); }
function pageHead(title, sub, right=''){
  title = titleCase(title);
  return `<div class="pagehead"><div class="stack" style="gap:2px;min-width:0">${sub?`<div class="eyebrow">${sub}</div>`:''}<h1>${title}</h1></div>${right?`<div class="row">${right}</div>`:''}</div>`;
}
const gemsTag = st => `<span class="gem num">${ICON.gem}${st.gems}</span>`;

/* ============ modals ============ */
function ensureRates(){
  if(!S.settings.rates){ S.settings.rates = {30:100,45:140,60:160};
    S.users.filter(u=>u.role==='student').forEach(st=>{ const sl = S.schedule.slots.find(x=>x.sid===st.id); if(!st.len) st.len = sl && [30,45,60].includes(sl.len) ? sl.len : 30; st.rate = S.settings.rates[st.len]; });
    S.invoices.filter(i=>i.month===TODAY.slice(0,7)).forEach(iv=>iv.lines.forEach(l=>{ if(l.kind==='tuition' && l.sid){ const k = S.users.find(u=>u.id===l.sid); if(k) l.amount = k.rate; } })); }
  S.users.forEach(u=>{ if(u.role==='student'){ if(!u.len) u.len = 30; u.rate = Number(S.settings.rates[u.len])||0; } });
}
const lenLabel = n => n===60 ? '1 hour' : `${n} minutes`;
function lenOpts(sel){ return [30,45,60].map(n=>`<option value="${n}" ${n===sel?'selected':''}>${lenLabel(n)} · ${money(Number((S.settings.rates||{})[n])||0)}/month</option>`).join(''); }
const LIBBOOKS = ['All books','Pre-Twinkle',...Object.keys(PIECES)];
function imgToData(file, cb){ const url = URL.createObjectURL(file), im = new Image();
  im.onload = ()=>{ const s = Math.min(1, 600/Math.max(im.width,im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width*s); c.height = Math.round(im.height*s); c.getContext('2d').drawImage(im,0,0,c.width,c.height); try{ cb(c.toDataURL('image/jpeg',.82)); }catch(err){ cb(url); } };
  im.onerror = ()=>toast('That picture couldn’t be read'); im.src = url; }
function prodCard(r, st){
  const img = `<div class="pimg">${r.img?`<img src="${r.img}" alt="${esc(r.name)}">`:ICON.gift}</div>`;
  const buy = st ? (st.gems>=r.cost?`<button class="btn sm primary" data-act="redeem" data-id="${r.id}">Buy</button>`:`<span class="small muted">${r.cost-st.gems} more gems</span>`) : '';
  const tools = st ? '' : `<div class="row" style="gap:4px;margin-top:4px"><label class="btn sm" style="cursor:pointer">${r.img?'Change picture':'Add picture'}<input type="file" accept="image/*" data-rewardimg="${r.id}" hidden></label><button class="btn sm ghost" data-act="rmReward" data-id="${r.id}">Remove</button></div>`;
  return `<div class="prod">${img}<div class="pb"><div class="pn">${esc(r.name)}</div><div class="pd">${esc(r.desc)}</div><div class="pp"><span class="gem price">${ICON.gem}${r.cost}</span>${buy}</div>${tools}</div></div>`;
}
const EXP_CATS = ['Sheet music & books','Supplies & accessories','Instrument & repairs','Rent or studio space','Software & subscriptions','Advertising','Car & mileage','Professional development','Recital & event costs','Phone & internet','Other'];
function ensureTax(){ if(S.expenses) return; const y = TODAY.slice(0,4);
  S.expenses = [{id:uid(),date:rel(-20),desc:'Suzuki Book 2 sheet music',cat:'Sheet music & books',amount:14.95},{id:uid(),date:rel(-45),desc:'Rosin and spare E strings',cat:'Supplies & accessories',amount:32.5}];
  S.recurring = [{id:uid(),desc:'Practice Space subscription',cat:'Software & subscriptions',amount:23,freq:'monthly',start:`${y}-01-05`,end:null}]; }
function billTabs(){ const t = UI.billTab||'tuition'; return `<div class="tabbar" role="tablist">${[['tuition','Tuition'],['taxes','Income & expenses']].map(([k,l])=>`<button role="tab" data-act="billTab" data-id="${k}" aria-selected="${t===k}">${l}</button>`).join('')}</div>`; }
function nextOcc(d, r){ if(r.freq==='yearly') return new Date(d.getFullYear()+1, d.getMonth(), d.getDate(), 12);
  const sd = parseKey(r.start).getDate(), m = new Date(d.getFullYear(), d.getMonth()+1, 1, 12), dim = new Date(m.getFullYear(), m.getMonth()+1, 0).getDate();
  return new Date(m.getFullYear(), m.getMonth(), Math.min(sd,dim), 12); }
function expensesFor(y){
  const upto = TODAY < `${y}-12-31` ? TODAY : `${y}-12-31`;
  const list = (S.expenses||[]).filter(e=>e.date.startsWith(y)).map(e=>({...e}));
  (S.recurring||[]).forEach(r=>{ const end = r.end && r.end<upto ? r.end : upto; let d = parseKey(r.start), n = 0;
    while(dkey(d)<=end && n<600){ const k = dkey(d); if(k.startsWith(y)) list.push({id:r.id+'@'+k,date:k,desc:r.desc,cat:r.cat,amount:r.amount,rec:r.id}); d = nextOcc(d,r); n++; } });
  return list.sort((a,b)=>b.date.localeCompare(a.date));
}
function taxView(){
  const yNow = TODAY.slice(0,4);
  const years = [...new Set([yNow, ...S.payments.map(p=>p.date.slice(0,4)), ...(S.expenses||[]).map(e=>e.date.slice(0,4)), ...(S.recurring||[]).map(r=>r.start.slice(0,4))])].sort().reverse();
  const y = UI.taxYear && years.includes(UI.taxYear) ? UI.taxYear : yNow;
  const pays = S.payments.filter(p=>p.date.startsWith(y)), exps = expensesFor(y);
  const inc = pays.reduce((a,p)=>a+Number(p.amount),0), exp = exps.reduce((a,e)=>a+Number(e.amount),0);
  const type = UI.taxType||'all', mo = UI.taxMonth||'all', cat = UI.taxCat||'all', q = (UI.taxQ||'').toLowerCase();
  const lastM = y===yNow ? Number(TODAY.slice(5,7)) : 12;
  const months = Array.from({length:lastM},(_,i)=>`${y}-${pad(i+1)}`).reverse();
  let rows = [];
  if(type==='recurring'){
    rows = (S.recurring||[]).filter(r=>(cat==='all'||r.cat===cat) && (!q||r.desc.toLowerCase().includes(q))).map(r=>({rec:r}));
  } else {
    if(type!=='expense' && cat==='all') pays.forEach(p=>{ const fam = user(p.pid); rows.push({kind:'in', date:p.date, title:fam?fam.name:'Payment', meta:[p.method, p.note].filter(Boolean).join(' · '), amount:Number(p.amount), id:p.id}); });
    if(type!=='income') exps.forEach(e=>{ if(cat==='all'||e.cat===cat) rows.push({kind:'out', date:e.date, title:e.desc, meta:[e.cat, e.rec?'recurring':''].filter(Boolean).join(' · '), amount:Number(e.amount), id:e.id, rec:e.rec}); });
    rows = rows.filter(r=>(mo==='all'||r.date.startsWith(mo)) && (!q || r.title.toLowerCase().includes(q) || r.meta.toLowerCase().includes(q))).sort((a,b)=>b.date.localeCompare(a.date));
  }
  const fin = rows.filter(r=>r.kind==='in').reduce((a,r)=>a+r.amount,0), fout = rows.filter(r=>r.kind==='out').reduce((a,r)=>a+r.amount,0);
  const r2 = n => Math.round(n*100)/100;
  const filtersOn = type!=='all' || mo!=='all' || cat!=='all' || q;
  const list = type==='recurring'
    ? (rows.length?rows.map(({rec:r})=>`<div class="txrow"><span class="txdate">${r.freq==='yearly'?'Yearly':'Monthly'}</span><div style="min-width:0"><div class="txt">${esc(r.desc)}</div><div class="txm">${esc(r.cat)} · since ${fmtDate(r.start)}${r.end?` · ended ${fmtDate(r.end)}`:''}</div></div><span class="money minus">−${money(Number(r.amount))}</span>${r.end?'<span></span>':`<button class="btn sm ghost" data-act="stopRec" data-id="${r.id}">Stop</button>`}</div>`).join(''):'<p class="empty" style="padding:14px">Nothing recurring yet. Add things like subscriptions or studio rent.</p>')
    : (rows.length?rows.map(r=>`<div class="txrow"><span class="txdate">${fmtDate(r.date)}</span><div style="min-width:0"><div class="txt">${esc(r.title)}</div><div class="txm"><span class="pill ${r.kind==='in'?'good':'neutral'}" style="font-size:.68rem">${r.kind==='in'?'Income':'Expense'}</span>${r.meta?` ${esc(r.meta)}`:''}</div></div><span class="money ${r.kind==='in'?'plus':'minus'}">${r.kind==='in'?'+':'−'}${money(r.amount)}</span>${r.kind==='in'?`<button class="btn sm ghost" data-act="rmPay" data-id="${r.id}">Undo</button>`:r.rec?'<span></span>':`<button class="btn sm ghost" data-act="rmExp" data-id="${r.id}">Delete</button>`}</div>`).join(''):'<p class="empty" style="padding:14px">Nothing matches these filters.</p>');
  return `${pageHead('Billing','',`<button class="btn" data-act="taxCsv" data-id="${y}">Download ${y} (CSV)</button><button class="btn primary" data-act="modal" data-id="expense">+ Add expense</button>`)}${billTabs()}
    <div class="tiles">
      <div class="card tile"><div class="k">Lesson income ${y}</div><div class="v money" style="color:var(--good)">${money(r2(inc))}</div></div>
      <div class="card tile"><div class="k">Expenses ${y}</div><div class="v money">${money(r2(exp))}</div></div>
      <div class="card tile"><div class="k">Net ${y}</div><div class="v money">${money(r2(inc-exp))}</div></div>
      <div class="card tile"><div class="k">Payments recorded</div><div class="v num">${pays.length}</div></div></div>
    <section class="card txcard">
      <div class="txtools">
        <label class="sbox">${SEARCH_I}<input type="text" id="taxQ" data-input="taxQ" value="${esc(UI.taxQ||'')}" placeholder="Search payments and expenses" aria-label="Search payments and expenses"></label>
        <div class="txfilters">
          <div class="segtabs" role="group" aria-label="Show">${[['all','All'],['income','Income'],['expense','Expenses'],['recurring','Recurring']].map(([k,l])=>`<button data-act="taxType" data-id="${k}" aria-pressed="${type===k}">${l}</button>`).join('')}</div>
          <select data-change="taxYear" aria-label="Year">${years.map(x=>`<option ${x===y?'selected':''}>${x}</option>`).join('')}</select>
          ${type==='recurring'?'':`<select data-change="taxMonth" aria-label="Month"><option value="all">All months</option>${months.map(m=>`<option value="${m}" ${m===mo?'selected':''}>${monthName(m).split(' ')[0]}</option>`).join('')}</select>`}
          ${type==='income'?'':`<select data-change="taxCat" aria-label="Category"><option value="all">All categories</option>${EXP_CATS.map(c=>`<option ${c===cat?'selected':''}>${esc(c)}</option>`).join('')}</select>`}
          ${filtersOn?'<button class="btn sm ghost" data-act="taxClear">Clear</button>':''}
          ${type==='recurring'?'<button class="btn sm" data-act="modal" data-id="expense" data-ref="monthly">+ Add recurring</button>':''}
        </div>
      </div>
      <div class="txsum">${type==='recurring'?`<span>${rows.length} recurring expense${rows.length===1?'':'s'}</span>`:`<span>${rows.length} item${rows.length===1?'':'s'}</span>${fin?`<span>Income <strong class="plus">${money(r2(fin))}</strong></span>`:''}${fout?`<span>Expenses <strong class="minus">${money(r2(fout))}</strong></span>`:''}${fin&&fout?`<span>Net <strong>${money(r2(fin-fout))}</strong></span>`:''}`}</div>
      <div class="txlist">${list}</div>
    </section>
    <p class="small muted">Income adds up on its own from the payments you record. This is a record-keeping summary, not tax advice.</p>`;
}
let LAST_MODAL = null;
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>';
const STOPI = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5.5" y="5.5" width="13" height="13" rx="2.5"/></svg>';
const METRO_I = P('<path d="M9 3h6l4 18H5z"/><path d="M7.5 15h9M12 15l6-10"/>');
const CHEV = P('<path d="M9 6l6 6-6 6"/>');
const PERSON = P('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>');
const TICK = P('<path d="M5 12.5l4.5 4.5L19 7"/>','stroke-width="3"');
let METRO = {on:false,bpm:80,timer:null,ctx:null};
function metroTick(){ const c = METRO.ctx; if(!c) return; const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 1000; g.gain.setValueAtTime(.35,c.currentTime); g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.06); o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime+.07); }
function metroSet(on){ clearInterval(METRO.timer); METRO.on = on; if(!on) return; try{ METRO.ctx ||= new (window.AudioContext||window.webkitAudioContext)(); METRO.ctx.resume(); }catch(err){ METRO.on = false; toast('Sound isn’t available here'); return; } metroTick(); METRO.timer = setInterval(metroTick, 60000/METRO.bpm); }
function startBar(st){ const g = Math.max(5, Math.round(st.goal/7)), resume = elapsed()>0;
  return `<div class="startbar"><button class="playbig" data-act="startPractice" aria-label="${resume?'Resume practice':'Start practicing'}">${PLAY}</button><div class="sb-goal"><div class="n">${resume?fmtClock(elapsed()).slice(3):g}</div><div class="u">${resume?'RESUME':'MIN'}</div></div></div>`; }
function practiceSession(){
  const st = me(), items = assignFor(st.id), lesson = lessonsOf(st.id)[0], n = items.length, doneN = items.filter(a=>a.done.includes(TODAY)).length, started = TIMER.running || elapsed()>0;
  const goalMin = Math.max(5, Math.round(st.goal/7)), pct = Math.min(elapsed()/(goalMin*60),1)*100;
  const count = a => { const fs = a.files||[], vids = fs.filter(f=>(f.type||'').startsWith('video')).length + (a.video?1:0), other = fs.length - fs.filter(f=>(f.type||'').startsWith('video')).length; return `${other?`<span>${CLIP}${other}</span>`:''}${vids?`<span>${VIDICON}${vids}</span>`:''}`; };
  const rows = items.map(a=>{ const done = a.done.includes(TODAY); return `<div class="ss-item ${done?'done':''}"><button class="ss-circ" data-act="toggle" data-id="${a.id}" aria-pressed="${done}" aria-label="${done?'Uncheck':'Check off'} ${esc(a.title)}"><i>${TICK}</i></button><button class="ss-main" data-act="pItem" data-id="${a.id}"><span class="tx"><span class="ss-name">${esc(a.title)}</span><span class="ss-meta">${count(a)}</span></span><span class="ss-chev">${CHEV}</span></button></div>`; }).join('');
  return `<div class="session" role="dialog" aria-label="Practice session">
    <header class="ss-h"><div class="ss-in"><div class="ss-top"><div style="min-width:0"><h1>Current Lesson</h1><div class="ss-sub">${esc(st.name)} | ${doneN}/${n} completed</div></div><button class="iconbtn2" data-act="tab" data-tab="dashboard" aria-label="Close (the timer keeps going)">${XICON}</button></div>
      <div class="ss-pills">${S.settings.recordings?`<button class="ss-pill" data-act="tab" data-tab="feed">${VIDICON}Recordings</button>`:''}</div></div></header>
    <div class="ss-b"><div class="ss-in">${started?`${lesson&&lesson.notes?`<button class="ss-row" data-act="pNotes"><span class="ss-ic">${ICON.notes}</span><span class="ss-t"><strong>Teacher Notes</strong><span>Tap to read notes for this lesson</span></span><span class="ss-chev">${CHEV}</span></button>`:''}
      <div class="ss-sec">${PERSON}Private Class</div>${rows||'<p class="empty">No assignments yet.</p>'}`:''}</div></div>
    <footer class="ss-f"><div class="ss-in"><div class="ss-gem">${ICON.gem}<span>${doneN}/${n}</span></div>
      <div class="ss-clock"><div class="ss-time" id="clock">${fmtClock(elapsed())}</div><div class="ss-bar"><span id="clockbar" data-goal="${goalMin*60}" style="width:${pct}%"></span></div><div class="ss-goal">${goalMin} min goal</div></div>
      <div class="ss-btns"><button class="rbtn metro" data-act="modal" data-id="metro" aria-pressed="${METRO.on}" aria-label="Metronome">${METRO_I}</button>${TIMER.running?`<button class="rbtn pause" data-act="pause" aria-label="Pause">${PAUSE}</button>`:`<button class="rbtn play" data-act="start" aria-label="${started?'Resume':'Start'}">${PLAY}</button>`}<button class="rbtn stop" data-act="finish" aria-label="Finish and log practice">${STOPI}</button></div></div></footer>
  </div>`;
}

/* ---- confirmation popups for destructive or costly actions ---- */
const CONFIRM = {
  clearSchedule: () => ({title:'Clear all bookings?', text:'Every lesson time stays on the schedule, but all students are taken out of their slots. You’ll need to reassign them, or open sign-ups so parents can choose again.', yes:'Clear bookings'}),
  reset: () => ({title:'Reset demo data?', text:'This erases everything you’ve entered in this browser and brings back the sample families. It can’t be undone.', yes:'Reset everything'}),
  archive: id => { const st = user(id); return st && {title:`Archive ${st.name}?`, text:`${first(st.name)} comes off your roster, schedule and future bills. Their lessons, charts and practice history are kept, and you can restore them anytime from Families.`, yes:'Archive', tone:'warn'}; },
  rmSlot: id => { const sl = S.schedule.slots.find(x=>x.id===id); if(!sl) return null; const st = sl.sid && user(sl.sid); return {title:'Delete this lesson time?', text:`${DOW[sl.day]} at ${fmtTime(toMin(sl.start))} will be removed from the schedule.${st?` ${st.name} is booked here and will need a new time.`:''}`, yes:'Delete time'}; },
  rmEvent: id => { const ev = (S.events||[]).find(x=>x.id===id); return ev && {title:`Delete “${ev.title}”?`, text:`It comes off everyone’s calendar.${Number(ev.fee)>0?` The ${money(Number(ev.fee))} charge is also removed from each student’s bill.`:''}`, yes:'Delete event'}; },
  rmPay: id => { const x = S.payments.find(y=>y.id===id); return x && {title:'Undo this payment?', text:`The ${money(Number(x.amount))} ${String(x.method).toLowerCase()} payment from ${user(x.pid).name} on ${fmtDate(x.date)} will be removed, and their balance goes back up by that amount.`, yes:'Undo payment'}; },
  rmLine: (id, d) => { const iv = S.invoices.find(x=>x.id===id), l = iv && iv.lines.find(y=>y.id===d.line); return l && {title:'Remove this charge?', text:`“${l.label}” (${money(Number(l.amount))}) comes off ${user(iv.pid).name}’s bill.`, yes:'Remove charge'}; },
  rmExp: id => { const x = (S.expenses||[]).find(y=>y.id===id); return x && {title:'Delete this expense?', text:`“${x.desc}” will be removed from your records and tax totals.`, yes:'Delete expense'}; },
  rmAssign: id => { const a = S.assignments.find(x=>x.id===id); return a && {title:`Remove “${a.title}”?`, text:'It comes off the student’s practice list. Their past practice time is kept.', yes:'Remove'}; },
  rmGroup: id => { const g = S.groups.find(x=>x.id===id); return g && {title:`Delete ${g.name}?`, text:'Students stay in your studio. Announcements, challenges and events sent to this group will no longer reach anyone.', yes:'Delete group'}; },
  rmLib: id => { const l = S.library.find(x=>x.id===id); return l && {title:`Remove “${l.title}” from your library?`, text:'Students who already have it assigned keep it.', yes:'Remove'}; },
  rmLibMany: () => { const n = (UI.libSel||[]).length; return n && {title:`Delete ${n} library item${n>1?'s':''}?`, text:'Students who already have them assigned keep them.', yes:'Delete'}; },
  rmMedal: id => { const m = (S.medals||[]).find(x=>x.id===id); return m && {title:`Delete “${m.name}”?`, text:'It disappears from every student’s Rewards page, including students who already earned it.', yes:'Delete medal'}; },
  deleteFamily: id => { const fam = user(id); const kids = fam ? (fam.kids||[]).map(k=>user(k)).filter(Boolean).map(k=>k.name) : []; return fam && {title:`Delete ${fam.name}’s family?`, text:`This permanently deletes ${fam.name}${kids.length?`, ${kids.join(', ')}`:''}, their practice, lessons, messages, bills, and recordings. It cannot be undone.`, yes:'Delete family'}; },
  rmAnn: id => { const a = S.announcements.find(x=>x.id===id); return a && {title:'Delete this announcement?', text:`“${a.title}” disappears from every family’s dashboard.`, yes:'Delete'}; },
  rmChal: id => { const c = S.challenges.find(x=>x.id===id); return c && {title:`Delete “${c.title}”?`, text:'Students lose their progress toward it. Gems already collected are kept.', yes:'Delete challenge'}; },
  rmReward: id => { const r = S.rewards.find(x=>x.id===id); return r && {title:`Remove “${r.name}”?`, text:'Students can no longer buy it. Rewards already bought still show up to hand out.', yes:'Remove reward'}; },
  rmSection: () => ({title:'Delete this chart section?', text:'Every item in it, and every student’s Taught, Developing and Completed marks on those items, will be removed.', yes:'Delete section'}),
  rmChartItem: () => ({title:'Remove this chart item?', text:'Every student’s progress marks on this item will be removed too.', yes:'Remove item'}),
  newCode: () => ({title:'Make a new join code?', text:'The current code stops working right away. Families who haven’t joined yet will need the new one.', yes:'Make new code', tone:'warn'}),
  redeem: id => { const r = S.rewards.find(x=>x.id===id), u = me(); return r && u && u.role==='student' && {title:`Get “${r.name}”?`, text:`This spends ${r.cost} of your ${u.gems} gems. Pick it up at your next lesson.`, yes:`Spend ${r.cost} gems`, tone:'go'}; },
};
function askView(){
  const a = UI.ask, color = a.tone==='go' ? 'var(--accent)' : a.tone==='warn' ? 'var(--warn)' : 'var(--bad)';
  return `<div class="sheet-wrap" data-act="askBg" style="align-items:center"><div class="sheet confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="askT" aria-describedby="askD">
    <div class="sheet-b" style="gap:10px;padding:22px 22px 8px"><h2 id="askT">${esc(a.title)}</h2><p id="askD" class="muted">${esc(a.text)}</p></div>
    <div class="sheet-f" style="border-top:0;justify-content:flex-end"><button class="btn" data-act="askNo" id="askNo">Cancel</button><button class="btn" data-act="askYes" style="background:${color};border-color:${color};color:#fff">${esc(a.yes)}</button></div></div></div>`;
}
const XICON = P('<path d="M6 6l12 12M18 6L6 18"/>');
function modal(title, body){
  return `<div class="sheet-wrap m" data-act="modalBg"><div class="sheet modal" role="dialog" aria-modal="true" aria-label="${esc(title)}" data-modal><div class="sheet-h"><h2>${esc(title)}</h2><button class="iconbtn2" data-act="closeModal" aria-label="Close">${XICON}</button></div><div class="sheet-b">${body}</div></div></div>`;
}
const mfoot = label => `<div class="full row" style="justify-content:flex-end;gap:8px;margin-top:6px"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">${label}</button></div>`;
const audSel = () => `<input type="hidden" name="audience" value="all">`;
function modalView(){
  const m = UI.modal, k = m.kind;
  if(k==='medal') return medalModal((S.medals||[]).find(x=>x.id===m.ref));
  if(k==='awardMedal') return awardModal((S.medals||[]).find(x=>x.id===m.ref));
  if(k==='calExport') return calModal();
  if(k==='bulkLib') return modal('Bulk import', `<form class="formgrid" data-form="bulkLib">
      <label class="field full" for="blNames">Assignment names, one per line<textarea id="blNames" name="names" style="min-height:180px" placeholder="Lightly Row Cuckoos&#10;Lightly Row&#10;A Major Scale" required></textarea></label>
      <label class="field" for="blBook">Book<select id="blBook" name="book">${['All books','Pre-Twinkle',...Object.keys(PIECES)].map(b=>`<option>${b}</option>`).join('')}</select></label>
      <label class="field" for="blCat">Category<select id="blCat" name="cat">${CATS.map(c=>`<option ${c==='Working pieces'?'selected':''}>${c}</option>`).join('')}</select></label>
      <label class="field full" for="blGoal">Default goal (optional)<input type="text" id="blGoal" name="goal" placeholder="e.g. 3 good repetitions"></label>
      <p class="small muted full">Tip: copy a column straight from your spreadsheet and paste it here. Bullets and numbers are removed.</p>${mfoot('Import')}</form>`);
  if(k==='addFam') return modal('Add a family', `<form class="formgrid" data-form="newFamily">
      <label class="field full" for="nfParent">Parent name<input type="text" id="nfParent" name="parent" required></label>
      <label class="field" for="nfEmail">Parent email<input type="email" id="nfEmail" name="email" placeholder="We send the invite here"></label>
      <label class="field" for="nfPay">Pay code<input type="text" id="nfPay" name="payCode" placeholder="e.g. 1046"></label>
      <div class="full eyebrow" style="margin-top:6px">First student (optional, you can add more later)</div>
      ${studentFields('nf')}${mfoot('Add family')}</form>`);
  if(k==='addKid'){ const p = user(m.ref); if(!p) return ''; return modal(`Add a student to the ${p.name.split(' ').slice(-1)[0]} family`, `<form class="formgrid" data-form="newStudent"><input type="hidden" name="family" value="${p.id}">${studentFields('ns')}${mfoot('Add student')}</form>`); }
  if(k==='pay'){ const list = families().slice().sort((a,b)=>balance(b.id)-balance(a.id)); if(m.ref && user(m.ref) && !list.some(p=>p.id===m.ref)) list.push(user(m.ref));
    const pf = m.ref && user(m.ref) ? m.ref : (list[0]||{}).id; if(!pf) return modal('Record a payment','<p class="empty">Add a family first.</p>'); const bal = balance(pf);
    return modal('Record a payment', `<form class="formgrid" data-form="payment" data-id="${pf}">
      <label class="field full" for="qpFam">Family<select id="qpFam" data-change="payFam">${list.map(p=>`<option value="${p.id}" ${p.id===pf?'selected':''}>${esc(p.name)}${p.payCode?` (${esc(p.payCode)})`:''}${balance(p.id)>0.004?` · owes ${money(balance(p.id))}`:' · paid up'}</option>`).join('')}</select></label>
      <label class="field" for="qpAmt">Amount ($)<input type="number" id="qpAmt" name="amount" min="0.01" step="0.01" value="${bal>0?bal:''}" required></label>
      <label class="field" for="qpDate">Date<input type="date" id="qpDate" name="date" value="${TODAY}" required></label>
      <label class="field" for="qpMethod">Paid with<select id="qpMethod" name="method">${['Cash','Check','Venmo','Zelle','Card','Other'].map(x=>`<option>${x}</option>`).join('')}</select></label>
      <label class="field" for="qpNote">Note<input type="text" id="qpNote" name="note" placeholder="e.g. Check #1051"></label>${mfoot('Record payment')}</form>`); }
  if(k==='charge'){ const p = user(m.ref), mo = m.month||MONTH; if(!p) return ''; return modal('Add a charge or credit', `<form class="formgrid" data-form="charge" data-id="${p.id}" data-month="${mo}">
      <label class="field full" for="chLabel">Description<input type="text" id="chLabel" name="label" placeholder="e.g. Recital fee, makeup credit" required></label>
      <label class="field" for="chKind">Type<select id="chKind" name="kind"><option value="charge">Charge (adds to the bill)</option><option value="credit">Credit (takes off the bill)</option></select></label>
      <label class="field" for="chAmt">Amount ($)<input type="number" id="chAmt" name="amount" min="0.01" step="0.01" required></label>
      <p class="full small muted">Goes on ${esc(p.name)}’s ${monthName(mo)} bill.</p>${mfoot('Add to bill')}</form>`); }
  if(k==='event') return modal('New calendar event', `<form class="formgrid" data-form="newEvent">
      <label class="field" for="evType">Type<select id="evType" name="type">${Object.entries(EV_TYPES).map(([a,b])=>`<option value="${a}">${b}</option>`).join('')}</select></label>
      <label class="field" for="evTitle">Title<input type="text" id="evTitle" name="title" value="Monthly group lesson" required></label>
      <label class="field" for="evDate">Date<input type="date" id="evDate" name="date" value="${m.ref||TODAY}" required></label>
      <label class="field" for="evTime">Time<input type="time" id="evTime" name="time" value="10:00"></label>
      ${audSel('evAud','For')}
      <label class="field full" for="evFee">Charge per student ($, optional)<input type="number" id="evFee" name="fee" min="0" step="0.01" placeholder="e.g. 25"></label>
      <label class="field full" for="evNote">Note for families<input type="text" id="evNote" name="note" placeholder="e.g. Bring your review pieces"></label>
      <p class="full small muted">A charge is added to each student’s bill for that month. “Studio closed” crosses out that day’s lessons.</p>${mfoot('Add to calendar')}</form>`);
  if(k==='slots'){ const len = m.len||30; return modal(`Add lesson times on ${DOW[m.ref]}`, `<form class="formgrid" data-form="genSlots"><input type="hidden" name="day" value="${m.ref}">
      <label class="field" for="gsFrom">Start time<input type="time" id="gsFrom" name="from" value="${m.from||'15:30'}" required></label>
      <label class="field" for="gsLen">Lesson length<select id="gsLen" name="len">${[30,45,60].map(n=>`<option value="${n}" ${n===len?'selected':''}>${n} minutes</option>`).join('')}</select></label>
      <label class="field full" for="gsCount">How many back-to-back times<input type="number" id="gsCount" name="count" min="1" max="20" value="1"></label>${mfoot('Add times')}</form>`); }
  if(k==='expense'){ const rep = m.ref==='monthly'; return modal(rep?'Add a recurring expense':'Add an expense', `<form class="formgrid" data-form="newExpense">
      <label class="field full" for="exDesc">What was it for?<input type="text" id="exDesc" name="desc" required placeholder="e.g. Suzuki Book 2 sheet music"></label>
      <label class="field" for="exAmt">Amount ($)<input type="number" id="exAmt" name="amount" min="0.01" step="0.01" required></label>
      <label class="field" for="exDate">${rep?'First charge':'Date'}<input type="date" id="exDate" name="date" value="${TODAY}" required></label>
      <label class="field full" for="exCat">Category<select id="exCat" name="cat">${EXP_CATS.map(c=>`<option>${c}</option>`).join('')}</select></label>
      <label class="switch full" for="exRecur"><span>Repeats<span class="small muted" style="display:block;font-weight:600">Turn on for subscriptions, rent and other regular bills</span></span><input type="checkbox" id="exRecur" name="recur" role="switch" ${rep?'checked':''}></label>
      <label class="field full" for="exFreq" id="exFreqWrap" ${rep?'':'hidden'}>How often<select id="exFreq" name="freq"><option value="monthly">Every month</option><option value="yearly">Every year</option></select></label>
      ${mfoot('Save expense')}</form>`); }
  if(k==='logPractice'){ const p = me(), kids = p ? famKids(p.id) : []; if(!kids.length) return '';
    const sid = m.ref && kids.some(x=>x.id===m.ref) ? m.ref : (UI.child && kids.some(x=>x.id===UI.child) ? UI.child : kids[0].id), items = assignFor(sid);
    return modal('Log practice', `<form class="formgrid" data-form="parentLog">
      ${kids.length>1?`<label class="field full" for="plKid">Child<select id="plKid" name="sid" data-change="plKid">${kids.map(x=>`<option value="${x.id}" ${x.id===sid?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`:`<input type="hidden" name="sid" value="${sid}">`}
      <label class="field" for="plDate">Day practiced<input type="date" id="plDate" name="date" value="${TODAY}" max="${TODAY}" required></label>
      <label class="field" for="plMin">Minutes<input type="number" id="plMin" name="min" min="1" max="240" value="15" required></label>
      <label class="field full" for="plItem">Worked on (optional)<select id="plItem" name="item"><option value="">General practice</option>${items.map(a=>`<option value="${a.id}">${esc(a.title)}</option>`).join('')}</select></label>
      <p class="full small muted">For practice that happened without the timer. It counts toward the weekly goal, streak and gems.</p>${mfoot('Log practice')}</form>`); }
  if(k==='notes'){ const st = me(), l = st && lessonsOf(st.id)[0]; if(!l) return ''; return modal('Teacher Notes', `<div class="small muted">Lesson on ${parseKey(l.date).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</div><div class="note" style="font-size:1.02rem">${esc(l.notes||'No notes for this lesson.')}</div>`); }
  if(k==='metro') return modal('Metronome', `<div class="stack" style="align-items:center;gap:16px;padding:8px 0"><div style="font-size:3rem;font-weight:900;line-height:1"><span id="metroVal">${METRO.bpm}</span> <span class="small muted">BPM</span></div><input type="range" id="metroBpm" min="40" max="208" value="${METRO.bpm}" style="width:100%;accent-color:var(--accent)" aria-label="Beats per minute"><div class="row" style="justify-content:center"><button class="btn" data-act="metroStep" data-id="-5">−5</button><button class="btn ${METRO.on?'':'primary'}" data-act="metroToggle">${METRO.on?'Stop':'Start'}</button><button class="btn" data-act="metroStep" data-id="5">+5</button></div></div>`);
  if(k==='group') return modal('New group', `<form class="formgrid" data-form="newGroup"><label class="field full" for="gName">Group name<input type="text" id="gName" name="name" placeholder="e.g. Spring recital" required></label>${mfoot('Create group')}</form>`);
  if(k==='lib') return modal('Add to library', `<form class="formgrid" data-form="newLib">
      <label class="field full" for="nlTitle">Title<input type="text" id="nlTitle" name="title" required placeholder="e.g. Perpetual Motion in double stops"></label>
      <label class="field" for="nlBook">Book<select id="nlBook" name="book">${['All books','Pre-Twinkle',...Object.keys(PIECES)].map(b=>`<option>${b}</option>`).join('')}</select></label>
      <label class="field" for="nlCat">Category<select id="nlCat" name="cat">${CATS.map(c=>`<option>${c}</option>`).join('')}</select></label>
      <label class="field full" for="nlGoal">Default goal<input type="text" id="nlGoal" name="goal" required placeholder="e.g. 3 good repetitions"></label>
      <label class="field full" for="nlNotes">Notes<input type="text" id="nlNotes" name="notes" placeholder="Tips students will see"></label>
      <label class="field full" for="nlVid">Demonstration video (optional)<input type="file" id="nlVid" name="video" accept="video/*"></label>${mfoot('Save to library')}</form>`);
  if(k==='reward') return modal('New reward', `<form class="formgrid" data-form="newReward">
      <label class="field" for="rwName">Reward<input type="text" id="rwName" name="name" required placeholder="e.g. Play a duet with the teacher"></label>
      <label class="field" for="rwCost">Gem cost<input type="number" id="rwCost" name="cost" min="1" value="20" required></label>
      <label class="field full" for="rwDesc">Description<input type="text" id="rwDesc" name="desc" placeholder="What the student gets"></label>
      <label class="field full" for="rwImg">Picture (optional)<input type="file" id="rwImg" name="img" accept="image/*"></label>${mfoot('Add reward')}</form>`);
  if(k==='ann') return modal('New announcement', `<form class="formgrid" data-form="newAnn">
      <label class="field full" for="anTitle">Title<input type="text" id="anTitle" name="title" required placeholder="e.g. No lessons Thanksgiving week"></label>
      ${audSel('anAud','Send to')}
      <label class="field full" for="anText">Message<textarea id="anText" name="text" required></textarea></label>
      <label class="chk full"><input type="checkbox" name="pinned" id="anPin"> Pin to top</label>${mfoot('Post announcement')}</form>`);
  if(k==='chal') return modal('New challenge', `<form class="formgrid" data-form="newChal">
      <label class="field full" for="chTitle">Title<input type="text" id="chTitle" name="title" required placeholder="e.g. Thanksgiving practice-a-thon"></label>
      ${audSel('chAud','For')}
      <label class="field full" for="chDesc">Description<input type="text" id="chDesc" name="desc" placeholder="What students need to do"></label>
      <label class="field" for="chType">Measure<select id="chType" name="type">${Object.entries(CHAL_TYPES).map(([a,b])=>`<option value="${a}">${b}</option>`).join('')}</select></label>
      <label class="field" for="chTarget">Target<input type="number" id="chTarget" name="target" min="1" value="10" required></label>
      <label class="field" for="chStart">Starts<input type="date" id="chStart" name="start" value="${TODAY}" required></label>
      <label class="field" for="chEnd">Ends<input type="date" id="chEnd" name="end" value="${rel(14)}" required></label>
      <label class="field full" for="chGems">Gem prize<input type="number" id="chGems" name="gems" min="0" value="25"></label>${mfoot('Create challenge')}</form>`);
  if(k==='chartItem'){ const sec = S.charts.flatMap(c=>c.sections).find(x=>x.id===m.ref); if(!sec) return ''; return modal(`Add to ${sec.title}`, `<form class="formgrid" data-form="addChartItem" data-id="${sec.id}"><label class="field full" for="ciTitle">Item<input type="text" id="ciTitle" name="title" required></label>${mfoot('Add item')}</form>`); }
  if(k==='section'){ const c = chartById(UI.editChart)||S.charts[0]; return modal(`New section in ${c.name}`, `<form class="formgrid" data-form="addSection"><label class="field full" for="newSec">Section name<input type="text" id="newSec" name="title" placeholder="e.g. Scales, Reading" required></label>${mfoot('Add section')}</form>`); }
  if(k==='chart') return modal('New chart', `<form class="formgrid" data-form="newChart"><label class="field" for="ncName">Name<input type="text" id="ncName" name="name" required placeholder="e.g. Book 5"></label><label class="field" for="ncBook">Book<select id="ncBook" name="book">${BOOKS.map(b=>`<option>${b}</option>`).join('')}</select></label>${mfoot('Create chart')}</form>`);
  return '';
}

/* ============ navigation ============ */
function navFor(u){
  if(u.role==='teacher') return [
    {items:[['dashboard','Dashboard','grid'],['schedule','Calendar & schedule','calendar',null,S.schedule.open?'Open':null],['feed','Activity feed','feed',needFeedback().length],['chat','Chat','messages']]},
    {sec:'Teaching',items:[['charts','Skills charts','check'],['library','Library','library'],['challenges','Challenges','trophy'],['leaderboard','Leaderboard','podium'],['rewards','Rewards','gift',pendingRedemptions().length],['medals','Medals','medal']]},
    {sec:'Admin',items:[['announcements','Announcements','megaphone'],['families','Families','key'],['billing','Billing','receipt',families().filter(p=>famStatus(p.id)[0]==='Past due').length],['settings','Studio settings','gear']]},
  ];
  if(u.role==='student') return [{items:[['dashboard','Dashboard','grid'],['timer','Practice','timer'],['chart','Skills chart','check'],['challenges','Challenges','trophy'],...(S.settings.leaderboard?[['leaderboard','Leaderboard','podium']]:[]),['rewards','Rewards','gift'],['feed','Activity feed','feed']]}];
  return [{items:[['dashboard','Dashboard','grid'],['notes','Lessons','notes'],['schedule','Lesson schedule','calendar',null,S.schedule.open?'Sign up':null],['billing','Billing','receipt'],['chart','Skills chart','check'],['challenges','Challenges','trophy'],['feed','Activity feed','feed'],['chat','Chat','messages']]}];
}
function render(){
  if (UI.booting) { $('#app').innerHTML = loadingView(); return; }
  if (UI.configError || !hasConfig()) { $('#app').innerHTML = configErrorView(); return; }
  if (UI.needsConsent) { $('#app').innerHTML = consentView(); return; }
  const u = me();
  if(!u){ $('#app').innerHTML = loginView(); return; }
  const nav = navFor(u).map(s=>`${s.sec?`<div class="navsec">${s.sec}</div>`:''}${s.items.map(([k,l,ic,count,tag])=>`<button class="navbtn" data-act="tab" data-tab="${k}" ${(UI.tab==='students'?(UI.back||'dashboard'):UI.tab)===k?'aria-current="page"':''}>${ICON[ic]}<span>${titleCase(l)}</span>${count?`<span class="count">${count}</span>`:''}${tag?`<span class="tag">${tag}</span>`:''}</button>`).join('')}`).join('');
  const views = {
    teacher:{medals:tMedals,dashboard:tDashboard,students:tStudents,schedule:scheduleView,charts:tCharts,groups:tGroups,feed:feedView,chat:chatView,library:tLibrary,challenges:challengesView,leaderboard:leaderboardView,rewards:tRewards,announcements:tAnnouncements,families:tFamilies,billing:tBilling,settings:tSettings},
    student:{dashboard:sDashboard,timer:sTimer,chart:myChart,challenges:challengesView,leaderboard:leaderboardView,rewards:sRewards,feed:feedView},
    parent:{dashboard:pDashboard,schedule:scheduleView,billing:pBilling,notes:pNotes,chart:myChart,challenges:challengesView,feed:feedView,chat:chatView},
  }[u.role];
  const body = (views[UI.tab] || views.dashboard)();
  $('#app').innerHTML = `<div class="shell">
    <header class="mtop"><button class="iconbtn" data-act="menu" aria-label="Open menu">${ICON.menu}</button><span class="brand-name" style="font-size:1.05rem">${esc(S.settings.studio)}</span><span style="flex:1"></span></header>
    ${UI.menu?'<div class="scrim" data-act="menu"></div>':''}
    <aside class="side ${UI.menu?'open':''}" aria-label="Main menu"><div class="brand">${brandMark}<span class="brand-name">${esc(S.settings.studio)}</span></div>${nav}<div class="spacer"></div>
      <div class="sidewho">${avatar(u,'sm')}<div style="min-width:0"><div class="n">${esc(u.name)}</div>${u.role==='student' && user(UI.account) && user(UI.account).role==='parent'?'<button data-act="asParent">Back to parent</button>':''}<button data-act="logout">Sign out</button></div></div>${practiceMenu(u)}</aside>
    ${bottomNav(u)}
    <main><div class="wrap ${UI.tab==='schedule'&&u.role==='teacher'?'wide':''}">${body}</div></main></div>${UI.modal?modalView():''}${UI.pItem&&u.role==='student'?practiceSheet(u):''}${UI.ask?askView():''}`;
  if (UI.ask){ const n = document.getElementById('askNo'); if(n) n.focus(); }
  if (UI.tab==='chat'){ const t = $('.thread'); if(t) t.scrollTop = t.scrollHeight; }
  if (UI.modal && UI.modal!==LAST_MODAL){ const f = document.querySelector('[data-modal] input:not([type=hidden]):not([type=checkbox]),[data-modal] textarea'); if(f) f.focus(); }
  LAST_MODAL = UI.modal;
  { const ps = document.getElementById('psteps'), sel = ps && ps.querySelector('.pstep.sel'); if(ps && sel){ ps.scrollLeft = Math.max(0, sel.offsetLeft - ps.offsetLeft - (ps.clientWidth - sel.offsetWidth)/2); } }
}

function bottomNav(u){
  const items = {student:[['dashboard','Home','grid'],['timer','Practice','timer'],['chart','Chart','check'],['rewards','Rewards','gift']],
    parent:[['dashboard','Home','grid'],['schedule','Schedule','calendar'],['billing','Billing','receipt'],['chat','Chat','messages']],
    teacher:[['dashboard','Home','grid'],['schedule','Schedule','calendar'],['families','Families','key'],['billing','Billing','receipt']]}[u.role];
  const cur = UI.tab==='students' ? (UI.back||'dashboard') : UI.tab;
  return `<nav class="bnav" aria-label="Quick menu">${items.map(([k,l,ic])=>`<button data-act="tab" data-tab="${k}" ${cur===k?'aria-current="page"':''}>${ICON[ic]}<span>${l}</span></button>`).join('')}<button data-act="menu" aria-label="More pages">${ICON.menu}<span>More</span></button></nav>`;
}
function loadingView(){
  return `<div class="login"><div class="loginbanner">${brandMark}<div class="brand-name">${esc(S.settings.studio)}</div></div><p class="muted">Loading the studio…</p></div>`;
}
function configErrorView(){
  return `<div class="login"><div class="loginbanner">${brandMark}<div class="brand-name">${esc(S.settings.studio)}</div></div>
    <div class="card stack" style="max-width:520px"><h1>Almost ready</h1><p>The studio site is missing its connection to the database. Whoever is publishing the site still needs to add the Supabase address and the anon key, then publish again.</p><p class="small"><a href="/privacy.html">Privacy policy</a></p></div></div>`;
}
function consentView(){
  return `<div class="login"><div class="loginbanner">${brandMark}<div class="brand-name">${esc(S.settings.studio)}</div></div>
    <div class="login-hero"><h1>Before you continue</h1>
    <p class="muted">Your teacher invited you. Please read how the studio keeps practice logs, lesson notes, and recordings, then agree to continue.</p></div>
    <form class="card stack" data-form="consent" style="max-width:520px">
      <label class="chk" for="consentAgree" style="align-items:flex-start"><input type="checkbox" name="agree" id="consentAgree"><span>I am the parent or guardian of the children on this account, and I agree to the <a href="/privacy.html" target="_blank" rel="noopener">privacy policy</a>.</span></label>
      <div><button class="btn primary">Continue</button></div>
    </form></div>`;
}
function loginView(){
  const mode = UI.authMode || 'password';
  const err = UI.authError ? `<p class="small" style="color:var(--bad)">${esc(UI.authError)}</p>` : '';
  return `<div class="login"><div class="loginbanner">${brandMark}<div class="brand-name">${esc(S.settings.studio)}</div></div>
    <div class="login-hero"><h1>Practice, lessons and studio admin in one place.</h1>
    <p class="muted">Teachers sign in with the email and password for the studio. Parents use the invite from their teacher. Children practice from a parent’s sign-in.</p></div>
    <form class="card stack" data-form="signIn" style="max-width:420px">
      <label class="field" for="signEmail">Email<input type="email" id="signEmail" name="email" autocomplete="username" required></label>
      ${mode==='password'?`<label class="field" for="signPassword">Password<input type="password" id="signPassword" name="password" autocomplete="current-password" required></label>`:''}
      ${err}
      <div class="row"><button class="btn primary">${mode==='password'?'Sign in':'Email me a sign-in link'}</button>
      <button type="button" class="btn ghost" data-act="authMode">${mode==='password'?'Email me a link instead':'Use a password'}</button></div>
    </form>
    <p class="small muted"><a href="/privacy.html">Privacy policy</a></p></div>`;
}
function practiceMenu(u){
  const account = user(UI.account);
  if (!account || account.role!=='parent' || u.role==='student') return '';
  return `<div class="stack" style="gap:2px;padding:0 0 8px">${(account.kids||[]).map(k=>{ const s = user(k); if(!s) return ''; return `<button class="navbtn" data-act="asChild" data-id="${k}">${ICON.timer}<span>Practice as ${esc(first(s.name))}</span></button>`; }).join('')}</div>`;
}
function practiceAsRow(p){
  return `<div class="row">${(p.kids||[]).map(k=>{ const s = user(k); return s?`<button class="btn sm" data-act="asChild" data-id="${k}">Practice as ${esc(first(s.name))}</button>`:''; }).join('')}</div>`;
}

/* ============ teacher ============ */
function tDashboard(){
  const sts = students();
  const practiced = sts.filter(s=>weekMin(s)>0).length;
  const avg = sts.length ? Math.round(sts.reduce((a,s)=>a+Math.min(weekMin(s)/s.goal,1),0)/sts.length*100) : 0;
  const attention = sts.filter(s=>status(s)[1]==='bad');
  const fb = needFeedback(), red = pendingRedemptions();
  const upcoming = [0,1,2].map(n=>({k:rel(n), list:sts.filter(s=>s.lessonDay===addDays(TODAY_D,n).getDay()).sort((a,b)=>((slotFor(a.id)||{start:'99:99'}).start).localeCompare((slotFor(b.id)||{start:'99:99'}).start))})).filter(d=>d.list.length);
  const fams = families(), billed = fams.reduce((a,p)=>a+invTotal(invFor(p.id,MONTH)),0), collected = S.payments.filter(x=>x.date.startsWith(MONTH)).reduce((a,x)=>a+Number(x.amount),0), behind = fams.filter(p=>famStatus(p.id)[0]==='Past due');
  const active = S.challenges.filter(chalActive);
  const recent = S.sessions.slice().sort((a,b)=>b.date.localeCompare(a.date)).filter(s=>user(s.sid) && !user(s.sid).archived).slice(0,6);
  return `${pageHead(`Good evening, ${esc(first(me().name))}`, esc(TODAY_D.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})))}
    ${teacherWeek()}
    <div class="tiles">
      <div class="card tile"><div class="k">Practiced this week</div><div class="v num">${practiced} of ${sts.length}</div></div>
      <div class="card tile"><div class="k">Avg. of weekly goal</div><div class="v num">${avg}%</div></div>
      <div class="card tile"><div class="k">Recordings to review</div><div class="v num" style="color:${fb.length?'var(--warn)':'inherit'}">${fb.length}</div></div>
      <div class="card tile"><div class="k">Rewards to hand out</div><div class="v num" style="color:${red.length?'var(--gold)':'inherit'}">${red.length}</div></div>
    </div>
    <section class="card"><div class="card-h"><h2>${monthName(MONTH)} tuition</h2><button class="btn sm ghost" data-act="tab" data-tab="billing">Billing</button></div>
      <div class="row" style="justify-content:space-between;align-items:flex-end"><div><div class="bigmoney">${money(collected)}</div><div class="small muted">collected of ${money(billed)} billed this month</div></div>
      <div class="small" style="text-align:right">${behind.length?`<span class="pill bad">${behind.length} ${behind.length===1?'family':'families'} past due</span>`:'<span class="pill good">No one is past due</span>'}</div></div>
      <div class="bar" style="max-width:none;margin-top:12px"><span style="width:${billed?Math.min(collected/billed,1)*100:0}%"></span></div></section>
    <div class="grid2">
      <section class="card"><div class="card-h"><h2>Active challenges</h2><button class="btn sm ghost" data-act="tab" data-tab="challenges">Manage</button></div>
        <div class="stack">${active.map(c=>{const aud=chalAudience(c);const done=aud.filter(s=>chalProgress(c,s)>=c.target).length;return `<div><div class="row" style="justify-content:space-between"><strong>${esc(c.title)}</strong><span class="small muted num">${done} of ${aud.length} done</span></div><div class="bar gold" style="max-width:none"><span style="width:${aud.length?done/aud.length*100:0}%"></span></div></div>`;}).join('')||'<p class="empty">No active challenges.</p>'}</div></section>
      <section class="card"><div class="card-h"><h2>Recent practice</h2><button class="btn sm ghost" data-act="tab" data-tab="feed">Activity feed</button></div>
        <div class="list">${recent.map(s=>`<div><span>${esc(user(s.sid).name)}${s.item?` · <span class="muted">${esc(itemTitle(s))}</span>`:''}</span><span class="num muted" style="white-space:nowrap">${relDay(s.date)} · ${s.min} min</span></div>`).join('')}</div></section>
    </div>
    ${red.length?`<section class="card"><div class="card-h"><h2>Rewards to hand out at lessons</h2></div>${redemptionList()}</section>`:''}`;
}
function teacherWeek(){
  const off = UI.dashWeek||0; let mon = new Date(TODAY_D); while(mon.getDay()!==1) mon = addDays(mon,-1); mon = addDays(mon, off*7);
  const taught = d => S.schedule.slots.filter(x=>x.day===d && x.sid && user(x.sid) && !user(x.sid).archived).sort((a,b)=>a.start.localeCompare(b.start));
  const days = [1,2,3,4,5,6,0].filter(d=>d!==0 || taught(0).length);
  const total = days.reduce((a,d)=>a+taught(d).length,0);
  const cols = days.map(d=>{ const dt = addDays(mon,(d+6)%7), k = dkey(dt), evs = eventsOn(k), closed = evs.some(e=>e.type==='closed'), list = taught(d);
    return `<div class="wkcol ${k===TODAY?'istoday':''}"><div class="wkhead ${k===TODAY?'today':''}">${k===TODAY?'Today':DOW[d].slice(0,3)} <span>${dt.getMonth()+1}/${dt.getDate()}</span></div>${evs.map(e=>`<div class="ev ${e.type}" title="${esc(e.title)}">${esc(e.title)}</div>`).join('')}${list.map(sl=>{ const st = user(sl.sid); return `<button class="dl ${closed?'x':''}" data-act="open" data-id="${st.id}" title="Open ${esc(st.name)}"><span class="t">${fmtTime(toMin(sl.start))} · ${sl.len} min</span><span class="n">${esc(st.name)}</span><span class="b">${esc(st.book)}</span></button>`; }).join('')||'<div class="wkempty">No lessons</div>'}</div>`; }).join('');
  const range = `${fmtDate(dkey(mon))} – ${fmtDate(dkey(addDays(mon,days.includes(0)?6:5)))}`;
  return `<section class="card"><div class="card-h"><div><h2>${off===0?'This week’s lessons':'Lessons'}</h2><div class="small muted">${range} · ${total} lesson${total===1?'':'s'} · click a name to open the student</div></div>
    <div class="row" style="gap:6px"><button class="btn sm" data-act="dashWeek" data-id="-1" aria-label="Previous week">‹</button>${off?'<button class="btn sm ghost" data-act="dashWeek" data-id="0">This week</button>':''}<button class="btn sm" data-act="dashWeek" data-id="1" aria-label="Next week">›</button></div></div>
    <div class="wk"><div class="wkgrid" style="grid-template-columns:repeat(${days.length},minmax(120px,1fr))">${cols}</div></div></section>`;
}
function tStudents(){
  if(UI.view && user(UI.view)) return studentDetail(user(UI.view));
  return tFamilies();
  const sts = students().sort((a,b)=>weekMin(a)/a.goal - weekMin(b)/b.goal);
  const rows = sts.map(s=>{ const [label,tone] = status(s), w = weekMin(s), lp = lastPracticed(s);
    return `<button class="rrow" data-act="open" data-id="${s.id}">${avatar(s)}<div style="min-width:0"><div style="font-weight:800">${esc(s.name)}</div><div class="meta">${esc(s.book)} · ${lessonLabel(s)} · last practiced ${lp?relDay(lp).toLowerCase():'never'}</div><div class="bar" aria-hidden="true"><span style="width:${Math.min(w/s.goal,1)*100}%"></span></div></div>
      <div class="right"><span class="pill ${tone}">${label}</span><span class="small muted num">${w} / ${s.goal} min</span>${S.signoffs[signKey(s)]?'<span class="small" style="color:var(--good);font-weight:700">Parent signed</span>':''}</div></button>`; }).join('');
  return `${pageHead('Students', `${sts.length} active · sorted by who needs attention first`, '<button class="btn primary" data-act="tab" data-tab="families">Families</button>')}<div class="list-rows">${rows}</div>`;
}
function studentDetail(st){
  if(UI.draft && UI.draft.sid===st.id) return lessonBuilder(st);
  const [label,tone] = status(st), parent = user(st.parent), tab = UI.stTab;
  const tabs = [['lessons','Lessons'],['chart','Skills chart'],['log','Practice log'],['progress','Progress'],['gems','Gems'],['settings','Settings']];
  const body = {lessons:stLessons,chart:stChart,practice:stPractice,log:stLog,progress:stProgress,gems:gemsCard,settings:stSettingsTab}[tab](st);
  return `<div><button class="btn ghost sm" data-act="back" style="padding-left:0">${ICON.back} Back</button></div>
    <div class="pagehead"><div class="who">${avatar(st,'lg')}<div style="min-width:0"><h1>${esc(st.name)}</h1><div class="small muted">${esc(st.book)} · ${lessonLabel(st)} · parent ${esc(parent.name)}</div></div></div>
      <div class="row"><span class="pill ${tone}">${label}</span>${gemsTag(st)}${UI.draft?'':`<button class="btn primary" data-act="newLesson" data-id="${st.id}">+ New lesson</button>`}</div></div>
    <div class="tabbar" role="tablist">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${tab===k}" data-act="stTab" data-id="${k}">${l}</button>`).join('')}</div>
    ${body}`;
}
function lessonWeek(l, list){
  const i = list.indexOf(l), next = i>0 ? list[i-1].date : null;
  const end = next ? dkey(addDays(parseKey(next),-1)) : TODAY;
  const ss = sessFor(l.sid).filter(s=>s.date>=l.date && s.date<=end);
  return {min:ss.reduce((a,s)=>a+s.min,0), days:new Set(ss.map(s=>s.date)).size, current:!next};
}
function stLessons(st){
  const list = lessonsOf(st.id);
  const builder = '';
  const cards = list.map((l,i)=>{ const w = lessonWeek(l,list);
    return `<section class="card lesson" data-act="editLesson" data-id="${l.id}" role="button" tabindex="0" aria-label="Edit this lesson"><div class="lesson-h"><div class="row" style="gap:8px"><span class="lesson-date">${parseKey(l.date).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}</span>${w.current?'<span class="pill accent">Current</span>':''}</div><span class="row" style="gap:8px"><span class="small muted">Lesson ${list.length-i}</span><button class="btn sm ghost" data-act="editLesson" data-id="${l.id}">Edit</button></span></div>
      ${l.notes?`<div>${esc(l.notes)}</div>`:'<div class="muted">No notes.</div>'}
      ${l.items.length?`<div class="items">${l.items.map(it=>`<span>${esc(it.title)}</span>`).join('')}</div>`:''}
      <div class="stats"><span>${w.min} min practiced</span><span>${w.days} day${w.days===1?'':'s'}</span><span>${w.current?'since this lesson':'that week'}</span></div></section>`; }).join('');
  return `<div class="stack lessons-list">${cards||'<p class="empty">No lessons yet.</p>'}</div>`;
}
const TRASH = P('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>');
const CLIP = P('<path d="M21 11l-8.5 8.5a5 5 0 01-7-7L14 4a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L15 7"/>');
const GRIP = P('<path d="M5 9h14M5 15h14"/>');
const MAIL = P('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>');
const PLUS = P('<path d="M12 5v14M5 12h14"/>');
const FOLDER = P('<path d="M3 6a1 1 0 011-1h5l2 2h9a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1z"/>');

const VIDICON = P('<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>');
const FILEICON = P('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/>');
const IMGICON = P('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>');
const COLORS = ['#18213A','#2E4FD0','#B63B33','#1E7F55','#A87A12','#7A3E9D'];
function itemSheet(st){
  const e = UI.itemEdit, tab = e.tab||'details';
  const tool = (cmd,label,inner,val) => `<button type="button" data-cmd="${cmd}" ${val?`data-val="${val}"`:''} aria-label="${label}" title="${label}">${inner}</button>`;
  const tools = `<div class="rte-tools" role="toolbar" aria-label="Formatting">
    ${tool('bold','Bold','<b>B</b>')}${tool('italic','Italic','<i style="font-family:Georgia,serif">I</i>')}${tool('underline','Underline','<u>U</u>')}${tool('strikeThrough','Strikethrough','<s>S</s>')}
    ${tool('color','Text color',P('<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.3" fill="currentColor"/><circle cx="12" cy="7.5" r="1.3" fill="currentColor"/><circle cx="16" cy="10" r="1.3" fill="currentColor"/>'))}${tool('removeFormat','Clear formatting',P('<path d="M6 4h12M12 4l-4 16M4 20l16-16"/>'))}<span class="sep"></span>
    ${tool('formatBlock','Normal text','N','P')}${tool('formatBlock','Heading 1','H1','H1')}${tool('formatBlock','Heading 2','H2','H2')}${tool('formatBlock','Heading 3','H3','H3')}<span class="sep"></span>
    ${tool('insertOrderedList','Numbered list',P('<path d="M10 6h11M10 12h11M10 18h11M4 5h1v4M4 15h2l-2 3h2"/>'))}${tool('insertUnorderedList','Bulleted list',P('<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/>'))}
    ${tool('indent','Indent',P('<path d="M3 4h18M11 9h10M11 14h10M3 19h18M3 9l4 2.5L3 14z"/>'))}${tool('outdent','Outdent',P('<path d="M3 4h18M11 9h10M11 14h10M3 19h18M7 9l-4 2.5L7 14z"/>'))}<span class="sep"></span>
    ${tool('link','Add link',P('<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>'))}</div>
    ${e.colors?`<div class="swatches">${COLORS.map(c=>`<button type="button" data-cmd="foreColor" data-val="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}</div>`:''}
    ${e.linkBar?`<div class="swatches"><input type="text" id="linkUrl" placeholder="Paste a link, e.g. https://youtu.be/…" style="flex:1;min-width:180px"><button type="button" class="btn sm primary" data-cmd="applyLink" style="width:auto;height:auto;border-radius:99px;box-shadow:none">Add link</button></div>`:''}`;
  const files = (e.files||[]).map((f,i)=>`<div class="filerow">${(f.type||'').startsWith('video')?VIDICON:(f.type||'').startsWith('image')?IMGICON:FILEICON}<div style="min-width:0"><div class="fn">${esc(f.name)}</div><div class="small muted">${f.url?`<a href="${f.url}" target="_blank" rel="noopener" style="color:var(--accent)">Open</a>`:'Saved'}</div></div><button type="button" class="iconbtn2" data-act="rmItemFile" data-i="${i}" aria-label="Remove ${esc(f.name)}">${TRASH}</button></div>`).join('')
    + (e.video?`<div class="filerow">${VIDICON}<div style="min-width:0"><div class="fn">Demo video from your library</div></div><button type="button" class="iconbtn2" data-act="rmItemVideo" aria-label="Remove demo video">${TRASH}</button></div>`:'');
  let body;
  if(tab==='details'){
    body = `<label class="field" for="ieTitle">Assignment name<input type="text" id="ieTitle" data-ie="title" value="${esc(e.title)}" placeholder="e.g. Beans"></label>
      <div class="formgrid"><label class="field" for="ieCat">Category<select id="ieCat" data-ie="cat">${CATS.map(c=>`<option ${c===e.cat?'selected':''}>${c}</option>`).join('')}</select></label>${e.lib?`<label class="field" for="ieBook">Book<select id="ieBook" data-ie="book">${LIBBOOKS.map(b=>`<option ${b===e.book?'selected':''}>${b}</option>`).join('')}</select></label>`:''}</div>
      <div class="field" style="gap:6px"><span>Assignment details</span><div class="rte">${tools}<div class="rte-body rich" id="ieBody" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Assignment details" data-ph="Explain what to practice and how.">${cleanHTML(e.html)}</div></div></div>
      <label class="attachbtn" for="ieFiles">${CLIP}Attach file<input type="file" id="ieFiles" multiple accept="image/*,video/*,audio/*,application/pdf" hidden></label>${files}`;
  } else {
    const a = assignFor(st.id).find(x=>x.title===e.title);
    const ss = a ? S.sessions.filter(x=>x.item===a.id).sort((p,q)=>q.date.localeCompare(p.date)) : [];
    body = a ? `<div class="list"><div><span>Days checked off this week</span><strong>${weekDays(st).filter(k=>a.done.includes(k)).length} of ${daysInto(st)}</strong></div><div><span>Practice sessions on this</span><strong>${ss.length} · ${ss.reduce((x,y)=>x+y.min,0)} min</strong></div></div>
      <div class="dots" style="gap:5px">${weekDays(st).map(k=>`<i class="${a.done.includes(k)?'on':''}" style="width:12px;height:12px" title="${DOW[parseKey(k).getDay()]}"></i>`).join('')}</div>
      ${ss.length?`<div class="list">${ss.slice(0,12).map(x=>`<div><span>${parseKey(x.date).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}</span><span class="num muted">${x.min} min</span></div>`).join('')}</div>`:'<p class="empty">No timed practice on this yet.</p>'}`
      : `<p class="empty">No activity yet. You’ll see ${esc(first(st.name))}’s checkmarks and practice time here once this lesson is published.</p>`;
  }
  return `<div class="sheet-wrap" data-act="sheetBg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(e.title||'New assignment')}">
    <div class="sheet-h"><h2>${esc(e.title||'New assignment')}</h2><button class="iconbtn2" data-act="itemCancel" aria-label="Close">${P('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>
    ${e.lib?'':`<div class="tabbar" role="tablist"><button role="tab" aria-selected="${tab==='details'}" data-act="ieTab" data-id="details">Details</button><button role="tab" aria-selected="${tab==='activity'}" data-act="ieTab" data-id="activity">Activity</button></div>`}
    <div class="sheet-b">${body}</div>
    <div class="sheet-f">${e.lib?(e.libId?`<button class="btn ghost" data-act="rmLib" data-id="${e.libId}" style="color:var(--bad)">Delete from library</button>`:'<span></span>'):`<label class="chk"><input type="checkbox" data-ie="toLib" ${e.toLib?'checked':''}> Save to my library</label>`}<div class="row" style="gap:8px"><button class="btn" data-act="itemCancel">Cancel</button><button class="btn dark" data-act="itemSave">Save</button></div></div>
  </div></div>`;
}
function lessonBuilder(st){
  const d = UI.draft, tab = d.tab||'assign', q = (d.libQ||'').toLowerCase();
  const pieces = (PIECES[st.book]||[]).map(p=>`<option value="${esc(p)}">`).join('');
  const have = new Set(d.items.map(i=>i.title));
  const lib = S.library.filter(l=>(d.libAll || l.book===st.book || l.book==='All books') && (!q || l.title.toLowerCase().includes(q)));
  const head = `<div class="lb-head"><h1><button class="iconbtn2" data-act="cancelLesson" aria-label="Back to lessons">${P('<path d="M19 12H5M11 6l-6 6 6 6"/>')}</button>${d.editId?'Edit Lesson':'Create Lesson'}</h1>
    <div class="row" style="gap:6px"><button class="iconbtn2" data-act="confirmDel" aria-label="${d.editId?'Delete lesson':'Discard lesson'}">${TRASH}</button><button class="btn dark" data-act="saveLesson">${d.editId?'Save':'Publish'}</button></div></div>`;
  const who = `<div class="lb-who"><div class="who">${avatar(st,'lg')}<div><h2 style="font-size:1.35rem">${esc(st.name)}</h2><div class="small muted">${esc(st.book)}${d.editId?'':` · lesson ${lessonsOf(st.id).length+1}`}</div></div></div>
    <div class="lb-tools"><input type="date" id="dDate" class="date-subtle" data-draft="date" value="${d.date}" aria-label="Lesson date">
      <button class="circ" data-act="draftEmail" aria-pressed="${!!d.email}" title="Email the lesson notes to ${esc(user(st.parent).name)}" aria-label="Email notes to parent">${MAIL}</button>
      <label class="circ" title="Daily practice goal"><input type="number" min="1" max="300" data-draft="mins" value="${d.mins}" aria-label="Daily practice minutes"><span>mins</span></label></div></div>`;
  const tabs = `<div class="tabbar" role="tablist"><button role="tab" aria-selected="${tab==='notes'}" data-act="draftTab" data-id="notes">Notes</button><button role="tab" aria-selected="${tab==='assign'}" data-act="draftTab" data-id="assign">Assignments${d.items.length?` (${d.items.length})`:''}</button></div>`;
  let body;
  if(tab==='notes'){
    body = `<textarea id="dNotes" data-draft="notes" style="min-height:260px" placeholder="What you worked on today and what to focus on this week. ${esc(first(st.name))} and their parents see these.">${esc(d.notes)}</textarea>`;
  } else {
    const panelOld = false ? `<form class="card stack" data-form="draftNew" style="padding:16px;border-radius:8px"><div class="row" style="justify-content:space-between"><h3>Create assignment</h3><button type="button" class="btn sm ghost" data-act="draftAdd" data-id="">Close</button></div>
        <div class="formgrid"><label class="field" for="dnTitle">Title<input type="text" id="dnTitle" name="title" list="dPieces" placeholder="e.g. Beans, Twinkle Sandwich" required><datalist id="dPieces">${pieces}</datalist></label>
        <label class="field" for="dnCat">Category<select id="dnCat" name="cat">${CATS.map(c=>`<option ${c==='Working pieces'?'selected':''}>${c}</option>`).join('')}</select></label>
        <label class="field full" for="dnGoal">Instructions<input type="text" id="dnGoal" name="goal" placeholder="e.g. Squish beans between each finger to make a perfect circle" required></label>
        <label class="field full" for="dnFiles">Attachments (photos, videos, PDFs)<input type="file" id="dnFiles" name="files" multiple accept="image/*,video/*,audio/*,application/pdf"></label></div>
        <div class="row"><button class="btn primary">Add assignment</button><label class="chk"><input type="checkbox" name="toLib" id="dnToLib"> Also save to library</label></div></form>`
      : ''; const panel = d.add==='lib' ? `<div class="sheet-wrap m"><div class="sheet modal" role="dialog" aria-modal="true" aria-label="Attach from library"><div class="sheet-h"><h2>Attach from library</h2><button class="btn sm primary" data-act="draftAdd" data-id="">Done</button></div><div class="sheet-b">
        <div class="row" style="flex-wrap:nowrap"><input type="text" id="dLibQ" data-draft="libQ" value="${esc(d.libQ||'')}" placeholder="Search the library" aria-label="Search the library"><label class="chk" style="white-space:nowrap"><input type="checkbox" data-draft="libAll" ${d.libAll?'checked':''}> All books</label></div>
        <div class="libpick">${lib.map(l=>`<div><div style="min-width:0"><div style="font-weight:800">${esc(l.title)}</div><div class="small muted">${esc(l.book)} · ${esc(l.cat)} · ${esc(l.goal)}</div></div>${have.has(l.title)?'<span class="pill good">Attached</span>':`<button class="btn sm primary" data-act="draftLib" data-id="${l.id}">Attach</button>`}</div>`).join('')||'<div><span class="muted">Nothing matches.</span></div>'}</div></div></div></div>` : '';
    const cards = d.items.map((it,i)=>{ const att = (it.files||[]).length + (it.video?1:0);
      if(false) return `<div class="acard" style="grid-template-columns:1fr"><div class="formgrid"><label class="field" for="ei-t">Title<input type="text" id="ei-t" data-draft="title" data-i="${i}" value="${esc(it.title)}"></label><label class="field" for="ei-g">Instructions<input type="text" id="ei-g" data-draft="goal" data-i="${i}" value="${esc(it.goal)}"></label></div><div><button class="btn sm primary" data-act="editItem" data-i="${i}">Done</button></div></div>`;
      return `<div class="acard" draggable="true" data-drag="${i}"><button data-act="editItem" data-i="${i}" style="all:unset;cursor:pointer;min-width:0"><div class="at">${esc(it.title)}</div><div class="am">${att?`<span class="row" style="gap:4px">${CLIP}${att} attachment${att>1?'s':''}</span><span class="dot"></span>`:''}<span>${esc((it.html?plainText(it.html):it.goal).slice(0,120))}</span></div></button>
        <button class="iconbtn2" data-act="rmDraftItem" data-i="${i}" aria-label="Remove ${esc(it.title)}">${TRASH}</button><span class="handle" aria-hidden="true" title="Drag to reorder">${GRIP}</span></div>`; }).join('');
    body = `<div class="bigboxes"><button class="bigbox" data-act="itemNew"><span class="ib">${PLUS}</span><span><strong>Create assignment</strong><span class="s">Write a new one from scratch</span></span></button>
      <button class="bigbox" data-act="draftAdd" data-id="lib" aria-pressed="${d.add==='lib'}"><span class="ib">${FOLDER}</span><span><strong>Attach assignment</strong><span class="s">Attach from library</span></span></button></div>
      ${panel}<div class="stack" style="gap:8px">${cards||'<p class="empty">No assignments yet.</p>'}</div>
      ${d.items.length>1?'<p class="small muted">Drag the handle to reorder. Click an assignment to open it.</p>':''}`;
  }
  const confirm = d.confirmDel ? `<div class="sheet-wrap" data-act="confirmBg" style="align-items:center"><div class="sheet confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="cdTitle" aria-describedby="cdText">
    <div class="sheet-b" style="gap:10px;padding:22px 22px 8px"><h2 id="cdTitle">${d.editId?'Delete this lesson?':'Discard this draft?'}</h2>
      <p id="cdText" class="muted">${d.editId?`This removes the lesson from ${esc(first(st.name))}’s history. If it’s the current lesson, ${esc(first(st.name))}’s practice list goes back to the previous lesson. This can’t be undone.`:'Your notes and assignment changes for this lesson won’t be saved.'}</p></div>
    <div class="sheet-f" style="border-top:0;justify-content:flex-end"><button class="btn" data-act="confirmDel" autofocus>Keep editing</button><button class="btn" data-act="discardLesson" style="background:var(--bad);border-color:var(--bad);color:#fff">${d.editId?'Delete lesson':'Discard draft'}</button></div>
  </div></div>` : '';
  return `${head}${who}${tabs}${body}${UI.itemEdit?itemSheet(st):''}${confirm}`;
}
const SHORT = {pre:'Pre-Twinkle','1a':'1A','1b':'1B','2a':'2A','2b':'2B','3a':'3A','3b':'3B','4':'Book 4'};
const chartShort = c => SHORT[c.id] || c.name;
function chartPicker(st, active, editable){
  const cur = curChart(st), list = S.charts, ai = list.findIndex(c=>c.id===active.id);
  const ring = (pct, state) => { const r = 15, C = 2*Math.PI*r; return `<svg viewBox="0 0 38 38" width="38" height="38" aria-hidden="true"><circle cx="19" cy="19" r="${r}" fill="var(--surface)" stroke="var(--line)" stroke-width="4"/>${pct>0?`<circle cx="19" cy="19" r="${r}" fill="none" stroke="${state==='done'?'var(--good)':'var(--accent)'}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(C*pct).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 19 19)"/>`:''}${state==='done'?`<path d="M13 19.5l4 4 8-8.5" fill="none" stroke="var(--good)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`:''}</svg>`; };
  const steps = list.map((c,i)=>{ const n = chartCount(st,c), pct = n.total ? n.done/n.total : 0, state = n.total && n.done===n.total ? 'done' : c.id===cur.id ? 'cur' : n.done||n.dev ? 'some' : 'none';
    return `${i?`<span class="pline ${pct>0||state==='done'?'on':''}" aria-hidden="true"></span>`:''}<button class="pstep ${state} ${c.id===active.id?'sel':''}" data-act="chartView" data-id="${c.id}" aria-current="${c.id===active.id?'step':'false'}" aria-label="${esc(c.name)}: ${n.done} of ${n.total} completed${c.id===cur.id?', current chart':''}">
      ${ring(pct,state)}<span class="pl">${esc(chartShort(c))}</span><span class="pn num">${state==='done'?'Done':`${n.done}/${n.total}`}</span>${c.id===cur.id?'<span class="pcur">Current</span>':''}</button>`; }).join('');
  const prev = list[ai-1], next = list[ai+1];
  const note = active.id!==cur.id ? `<div class="pnote">Viewing <strong>${esc(chartShort(active))}</strong>. ${esc(first(st.name))}’s current chart is ${esc(chartShort(cur))}.${editable?` <button class="btn sm" data-act="setChart" data-id="${active.id}" data-sid="${st.id}">Make ${esc(chartShort(active))} current</button>`:''} <button class="btn sm ghost" data-act="chartView" data-id="${cur.id}">Back to ${esc(chartShort(cur))}</button></div>` : '';
  return `<div class="ppath"><button class="parrow" data-act="chartView" data-id="${prev?prev.id:''}" ${prev?'':'disabled'} aria-label="Previous chart">‹</button><div class="psteps" id="psteps">${steps}</div><button class="parrow" data-act="chartView" data-id="${next?next.id:''}" ${next?'':'disabled'} aria-label="Next chart">›</button></div>${note}`;
}
function chartBody(st, c, editable){
  const n = chartCount(st,c);
  const secs = c.sections.map(sec=>`<section class="card chart-sec"><div class="card-h"><h2>${esc(sec.title)}</h2><span class="small muted num">${sec.items.filter(i=>(prog(st.id,i.id)||{}).s===3).length} / ${sec.items.length}</span></div>
    ${sec.items.map(it=>{ const p = prog(st.id,it.id), sv = p?p.s:0;
      const right = editable ? `<div class="seg" role="group" aria-label="Status for ${esc(it.title)}">${[1,2,3].map(k=>`<button class="s${k}" data-act="setProg" data-id="${it.id}" data-sid="${st.id}" data-s="${k}" aria-pressed="${sv===k}">${STAT[k]}</button>`).join('')}</div>`
                             : `<span class="stat-tag s${sv}">${sv?STAT[sv]:'Not yet'}</span>`;
      return `<div class="crow"><div style="min-width:0"><div class="ct">${esc(it.title)}</div>${p?`<div class="cd">${STAT[sv]} ${fmtDate(p.d)}</div>`:''}</div>${right}</div>`; }).join('')}</section>`).join('');
  return `<section class="card"><div class="row" style="justify-content:space-between"><div><h2>${esc(c.name)}</h2><div class="small muted">${esc(c.src)}</div></div><div style="text-align:right"><div class="v num" style="font-weight:900;font-size:1.4rem">${n.done} / ${n.total}</div><div class="small muted">completed · ${n.dev} in progress</div></div></div>
    <div class="bar" style="max-width:none;margin-top:10px"><span style="width:${n.total?n.done/n.total*100:0}%;background:var(--good)"></span></div>
</section>${secs}`;
}
function stChart(st){
  const c = chartById(UI.chartView) || curChart(st);
  return `${chartPicker(st,c,true)}<p class="small muted">Tap Taught, Developing or Completed on any item. Tap it again to clear it. ${esc(first(st.name))} and their parents see the current chart.</p>${chartBody(st,c,true)}`;
}
function myChart(){
  const u = me(); let st = u;
  if(u.role==='parent'){ if(!UI.child || !u.kids.includes(UI.child)) UI.child = u.kids[0]; st = user(UI.child); }
  const c = chartById(UI.chartView) || curChart(st);
  return `${pageHead('Skills chart', u.role==='parent'?esc(st.name):esc(st.book))}${u.role==='parent'?childSwitch(u):''}${chartPicker(st,c,false)}${chartBody(st,c,false)}`;
}
function tCharts(){
  const c = chartById(UI.editChart) || S.charts[0];
  const on = students().filter(st=>curChart(st).id===c.id);
  return `${pageHead('Skills charts','Checklists for each book. Edit them here; track each student on their page.','<button class="btn dark" data-act="modal" data-id="chart">+ New chart</button>')}
    <label class="field" for="editChartSel" style="max-width:360px">Chart<select id="editChartSel" data-change="editChart">${S.charts.map(x=>`<option value="${x.id}" ${x.id===c.id?'selected':''}>${esc(x.name)} · ${chartItems(x).length} items</option>`).join('')}</select></label>
    <section class="card"><div class="card-h"><div><h2>${esc(c.name)}</h2><div class="small muted">${esc(c.src)} · ${chartItems(c).length} items</div></div></div></section>
    ${c.sections.map(sec=>`<section class="card"><div class="card-h"><h2>${esc(sec.title)}</h2><button class="btn sm ghost" data-act="rmSection" data-id="${sec.id}">Delete section</button></div>
      <div class="list">${sec.items.map(it=>`<div><span>${esc(it.title)}</span><button class="btn sm ghost" data-act="rmChartItem" data-id="${it.id}" aria-label="Remove ${esc(it.title)}">Remove</button></div>`).join('')||'<div><span class="muted">No items yet.</span></div>'}</div>
      <div style="margin-top:10px"><button class="btn sm" data-act="modal" data-id="chartItem" data-ref="${sec.id}">+ Add item</button></div></section>`).join('')}
    <div class="row"><button class="btn" data-act="modal" data-id="section">+ Add a section</button></div>`;
}
function stPractice(st){
  const pieces = (PIECES[st.book]||[]).map(p=>`<option value="${esc(p)}">`).join('');
  const libOpts = S.library.filter(l=>l.book===st.book||l.book==='All books').map(l=>`<option value="${l.id}">${esc(l.title)} · ${esc(l.cat)}</option>`).join('');
  return `<section class="card"><div class="card-h"><h2>Current practice list</h2><span class="small muted">From the latest lesson. Changes show up right away.</span></div>
      <div class="stack">${assignList(st,'teacher')}</div>
      <form class="row" data-form="fromLib" data-id="${st.id}" style="margin-top:18px;padding-top:16px;border-top:1px solid var(--line);flex-wrap:nowrap"><label class="field" for="libPick" style="flex:1">Add from your library<select id="libPick" name="item">${libOpts}</select></label><button class="btn primary" style="align-self:flex-end">Add</button></form>
      <form class="formgrid" data-form="assign" data-id="${st.id}" style="margin-top:14px">
        <label class="field" for="aCat">Category<select id="aCat" name="cat">${CATS.map(c=>`<option>${c}</option>`).join('')}</select></label>
        <label class="field" for="aTitle">Or write a new one<input type="text" id="aTitle" name="title" list="pieceList" placeholder="Start typing a ${esc(st.book)} piece" required><datalist id="pieceList">${pieces}</datalist></label>
        <label class="field" for="aGoal">Goal<input type="text" id="aGoal" name="goal" placeholder="e.g. 3 perfect repetitions" required></label>
        <label class="field" for="aNotes">Notes (optional)<input type="text" id="aNotes" name="notes" placeholder="e.g. Watch the shift in m. 12"></label>
        <div class="full row"><button class="btn primary">Add to practice list</button><label class="chk"><input type="checkbox" name="toLib" id="aToLib"> Also save to library</label></div></form></section>`;
}
function stLog(st){
  const ss = sessFor(st.id).slice().sort((a,b)=>b.date.localeCompare(a.date));
  const byDay = {}; ss.forEach(s=>(byDay[s.date] ||= []).push(s));
  const days = Object.keys(byDay).sort().reverse();
  return `<section class="card"><div class="card-h"><h2>Practice log</h2><span class="small muted num">${ss.length} sessions · ${totalMin(st).toLocaleString()} min total</span></div>
    ${days.length?`<div class="list">${days.map(k=>`<div style="align-items:flex-start"><span><strong>${parseKey(k).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}</strong><br><span class="small muted">${byDay[k].map(s=>esc(itemTitle(s))+(s.by&&(user(s.by)||{}).role==='parent'?' (logged by parent)':'')).join(' · ')}</span></span><span class="num" style="font-weight:800;white-space:nowrap">${byDay[k].reduce((a,s)=>a+s.min,0)} min</span></div>`).join('')}</div>`:'<p class="empty">No practice logged yet.</p>'}</section>`;
}
function stProgress(st){
  const ch = chalFor(st).filter(chalActive);
  return `<div class="tiles">
      <div class="card tile"><div class="k">This week</div><div class="v num">${weekMin(st)} / ${st.goal}</div></div>
      <div class="card tile"><div class="k">Day streak</div><div class="v num">${streak(st)}</div></div>
      <div class="card tile"><div class="k">Total minutes</div><div class="v num">${totalMin(st).toLocaleString()}</div></div>
      <div class="card tile"><div class="k">Practice points</div><div class="v num">${points(st).toLocaleString()}</div></div></div>
    <div class="grid2"><section class="card"><div class="card-h"><h2>This week</h2></div>${weekChart(st)}</section>
      <section class="card"><div class="card-h"><h2>Challenges</h2></div><div class="stack">${ch.map(c=>{const p=chalProgress(c,st);return `<div><div class="row" style="justify-content:space-between"><strong>${esc(c.title)}</strong><span class="small num muted">${Math.min(p,c.target)} / ${c.target}</span></div><div class="bar gold" style="max-width:none"><span style="width:${Math.min(p/c.target,1)*100}%"></span></div></div>`;}).join('')||'<p class="empty">No active challenges.</p>'}</div>
      <div class="eyebrow" style="margin-top:16px">Medals</div><div class="row" style="margin-top:6px">${badges(st).map(b=>`<span class="pill ${b.got?'gold':'neutral'}">${esc(b.name)}</span>`).join('')}</div></section></div>`;
}
function stSettingsTab(st){
  return `<section class="card"><div class="card-h"><h2>Student settings</h2></div>
      <form class="formgrid" data-form="stSettings" data-id="${st.id}">
        <label class="field" for="sGoal">Weekly goal (minutes)<input type="number" id="sGoal" name="goal" min="10" max="2000" value="${st.goal}"></label>
        <label class="field" for="sBook">Suzuki book<select id="sBook" name="book">${BOOKS.map(b=>`<option ${b===st.book?'selected':''}>${b}</option>`).join('')}</select></label>
        <label class="field" for="sLen">Lesson length<select id="sLen" name="len">${lenOpts(st.len||30)}</select></label>
        <div class="full"><button class="btn">Save settings</button><span class="small muted" style="margin-left:10px">Tuition comes from the lesson length. Set the rates in Studio settings.</span></div></form></section>
    <section class="card"><div class="card-h"><h2>Family</h2></div><div class="list"><div><span>Parent</span><strong>${esc(user(st.parent).name)}</strong></div><div><span>Email</span><span>${esc(user(st.parent).email)}</span></div><div><span>Student PIN</span><code class="code">${esc(st.pin)}</code></div><div><span>Balance</span><span class="money">${money(Math.max(balance(st.parent),0))}</span></div></div></section>`;
}
function tGroups(){
  const sts = students();
  const cards = S.groups.map(g=>{
    const mem = g.members.map(user).filter(s=>s && !s.archived);
    const non = sts.filter(s=>!g.members.includes(s.id));
    const wk = mem.reduce((a,s)=>a+weekMin(s),0);
    return `<section class="card stack"><div class="card-h" style="margin:0"><h2>${esc(g.name)}</h2><span class="small muted num">${mem.length} students · ${wk} min this week</span></div>
      <div class="chips">${mem.map(s=>`<span class="chip" style="display:inline-flex;align-items:center;gap:6px">${esc(s.name)}<button class="btn ghost sm" style="padding:0 2px" data-act="rmMember" data-id="${g.id}" data-sid="${s.id}" aria-label="Remove ${esc(s.name)}">×</button></span>`).join('')||'<span class="empty">No students yet.</span>'}</div>
      ${non.length?`<form class="row" data-form="addMember" data-id="${g.id}" style="flex-wrap:nowrap"><select name="sid" id="gm-${g.id}" aria-label="Add a student">${non.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select><button class="btn sm">Add</button></form>`:''}
      <div class="row"><button class="btn sm ghost" data-act="rmGroup" data-id="${g.id}">Delete group</button></div></section>`; }).join('');
  return `${pageHead('Groups','Group classes, ensembles and recital lists','<button class="btn primary" data-act="modal" data-id="group">+ New group</button>')}
    <div class="grid2">${cards}</div>`;
}
const SEARCH_I = P('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>');
const FILTER_I = P('<path d="M6 4v6M6 14v6M12 4v2M12 10v10M18 4v10M18 18v2M4 12h4M10 8h4M16 16h4"/>');
const DOTS_I = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
const isScore = f => /pdf|image/.test(f.type||'') || /\.(pdf|png|jpe?g|musicxml|mxl)$/i.test(f.name||'');
function tLibrary(){
  const tab = UI.libTab||'assign', q = (UI.libQ||'').toLowerCase(), sel = UI.libSel;
  const books = ['All','All books','Pre-Twinkle',...Object.keys(PIECES)];
  const desc = l => (l.html?plainText(l.html):[l.goal,l.notes].filter(Boolean).join('. '));
  const items = S.library.filter(l=>(UI.libBook==='All'||l.book===UI.libBook) && (UI.libCat==='All'||l.cat===UI.libCat) && (!q||l.title.toLowerCase().includes(q)||desc(l).toLowerCase().includes(q))).slice().sort((x,y)=>x.title.localeCompare(y.title,undefined,{numeric:true}));
  const filtersOn = UI.libBook!=='All' || UI.libCat!=='All';
  const head = `<div class="pagehead"><h1>Library</h1><div class="row" style="gap:14px">${tab==='assign'?`<button class="linkbtn" data-act="libSelect">${sel?'Done':'Select'}</button>`:''}<button class="btn dark" data-act="libNew">+ Add new</button></div></div>`;
  const tabs = `<div class="libtabs"><div class="tabbar" role="tablist" style="border:0">${[['assign','Assignments'],['files','Files'],['scores','Music scores']].map(([k,l])=>`<button role="tab" aria-selected="${tab===k}" data-act="libTab" data-id="${k}">${l}</button>`).join('')}</div><button class="linkbtn" data-act="modal" data-id="bulkLib">${P('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>')}Bulk import</button></div>`;
  const search = `<div class="libsearch"><label class="sbox">${SEARCH_I}<input type="text" id="libQ" data-input="libQ" value="${esc(UI.libQ||'')}" placeholder="${tab==='assign'?'Search for assignment':'Search files'}" aria-label="Search the library"></label>
    <button class="fbtn ${filtersOn?'on':''}" data-act="libFilters" aria-pressed="${!!UI.libFilters}" aria-label="Filters">${FILTER_I}${filtersOn?'<span class="fdot"></span>':''}</button></div>
    ${UI.libFilters?`<div class="card stack" style="padding:14px 16px"><div class="formgrid"><label class="field" for="libBook">Book<select id="libBook" data-change="libBook">${books.map(b=>`<option ${b===UI.libBook?'selected':''}>${b}</option>`).join('')}</select></label>
      <div class="field"><span>Category</span><div class="chips">${['All',...CATS].map(c=>`<button class="chip" data-act="libCat" data-id="${c}" aria-pressed="${UI.libCat===c}">${c}</button>`).join('')}</div></div></div>${filtersOn?`<div><button class="btn sm ghost" data-act="libClear">Clear filters</button></div>`:''}</div>`:''}`;
  let body;
  if(tab==='assign'){
    const chosen = sel ? sel.filter(id=>S.library.some(l=>l.id===id)) : [];
    const bar = sel ? `<div class="selbar"><label class="chk"><input type="checkbox" data-change="libAll" ${items.length&&items.every(l=>chosen.includes(l.id))?'checked':''}> Select all</label><span class="small muted">${chosen.length} selected</span><span style="flex:1"></span><button class="btn sm primary" data-act="libAssignMany" ${chosen.length?'':'disabled'}>Assign</button><button class="btn sm" data-act="rmLibMany" ${chosen.length?'':'disabled'} style="color:var(--bad)">Delete</button></div>` : '';
    body = bar + `<div class="librows">${items.map(l=>{ const att = (l.files||[]).length + (l.video?1:0), d = desc(l), on = sel && chosen.includes(l.id);
      return `<div class="librow ${on?'on':''}">${sel?`<input type="checkbox" class="libchk" data-change="libPick" data-id="${l.id}" ${on?'checked':''} aria-label="Select ${esc(l.title)}">`:''}
        <button class="libmain" data-act="${sel?'libToggle':'libEdit'}" data-id="${l.id}"><span class="lt">${esc(l.title)}</span><span class="lm"><span class="row" style="gap:5px">${CLIP}${att} attachment${att===1?'':'s'}</span>${d?`<span class="dot"></span><span class="ld">${esc(d.slice(0,140))}</span>`:''}</span></button>
        ${sel?'':`<div class="kebab"><button class="iconbtn2" data-act="libMenu" data-id="${l.id}" aria-label="More for ${esc(l.title)}" aria-expanded="${UI.libMenu===l.id}">${DOTS_I}</button>${UI.libMenu===l.id?`<div class="menu" role="menu"><button role="menuitem" data-act="libEdit" data-id="${l.id}">Edit</button><button role="menuitem" data-act="libAssign" data-id="${l.id}">Assign to students</button><button role="menuitem" data-act="libDup" data-id="${l.id}">Duplicate</button><button role="menuitem" data-act="rmLib" data-id="${l.id}" style="color:var(--bad)">Delete</button></div>`:''}</div>`}</div>`; }).join('')||'<p class="empty">Nothing matches that search.</p>'}</div>`;
  } else {
    const files = [];
    S.library.forEach(l=>(l.files||[]).forEach(f=>{ if(tab==='files' || isScore(f)) files.push({f,l}); }));
    const shown = files.filter(x=>!q || x.f.name.toLowerCase().includes(q) || x.l.title.toLowerCase().includes(q));
    body = `<div class="librows">${shown.map(({f,l})=>`<div class="librow"><button class="libmain" data-act="libEdit" data-id="${l.id}"><span class="lt">${esc(f.name)}</span><span class="lm"><span>In “${esc(l.title)}”</span>${f.url?`<span class="dot"></span><a href="${f.url}" target="_blank" rel="noopener" style="color:var(--accent);font-weight:800">Open</a>`:''}</span></button></div>`).join('')||`<p class="empty">${tab==='scores'?'No music scores yet. Attach PDFs or images of sheet music to a library assignment and they’ll collect here.':'No files yet. Files you attach to library assignments collect here.'}</p>`}</div>`;
  }
  const many = UI.assign && UI.assign.length ? UI.assign.map(id=>S.library.find(l=>l.id===id)).filter(Boolean) : [];
  const assignModal = many.length ? `<div class="sheet-wrap m" data-act="libAssignBg"><div class="sheet modal" role="dialog" aria-modal="true" aria-label="Assign to students" data-modal><div class="sheet-h"><h2>${many.length===1?`Assign “${esc(many[0].title)}”`:`Assign ${many.length} items`}</h2><button class="iconbtn2" data-act="cancelAssign" aria-label="Close">${XICON}</button></div>
    <div class="sheet-b"><form class="stack" data-form="libAssign" data-id="${many.map(l=>l.id).join(',')}">${many.length>1?`<div class="chips">${many.map(l=>`<span class="pill neutral">${esc(l.title)}</span>`).join('')}</div>`:''}
      <div class="eyebrow">Students</div><div class="grid3">${students().map(s=>`<label class="chk"><input type="checkbox" name="sid" value="${s.id}" id="la-${s.id}">${esc(s.name)} <span class="small muted">${esc(s.book)}</span></label>`).join('')}</div>
      ${many.length===1?`<label class="field" for="laGoal">Goal<input type="text" id="laGoal" name="goal" value="${esc(many[0].goal||'')}"></label>`:''}
      <div class="row" style="justify-content:flex-end;gap:8px"><button type="button" class="btn" data-act="cancelAssign">Cancel</button><button class="btn primary">Assign</button></div></form></div></div></div>` : '';
  return `${head}${tabs}${search}${body}${assignModal}
    ${UI.libMenu?'<div class="menuscrim" data-act="libMenuClose"></div>':''}
    ${UI.itemEdit&&UI.itemEdit.lib?itemSheet(null):''}`;
}
function tRewards(){
  return `${pageHead('Rewards','Real-world prizes students buy with gems')}
    
    <section class="card"><div class="card-h"><h2>Your studio rewards</h2><button class="btn sm primary" data-act="modal" data-id="reward">+ New reward</button></div>
      <div class="store">${S.rewards.map(r=>prodCard(r,null)).join('')}</div></section>`;
}
function redemptionList(sid){
  const all = S.redemptions.filter(r=>!sid||r.sid===sid).slice().sort((a,b)=>(a.status==='pending'?0:1)-(b.status==='pending'?0:1) || b.date.localeCompare(a.date)).slice(0,8);
  if(!all.length) return '<p class="empty">No rewards bought yet.</p>';
  return `<div class="list-rows">${all.map(r=>{ const s=user(r.sid), rw=S.rewards.find(x=>x.id===r.reward)||{name:'Reward'};
    return `<div class="rrow">${avatar(s,'sm')}<div style="min-width:0"><div style="font-weight:800">${esc(rw.name)}</div><div class="meta">${esc(s.name)} · ${relDay(r.date)}</div></div>${r.status==='pending'?(me().role==='teacher'?`<button class="btn sm primary" data-act="handOut" data-id="${r.id}">Mark handed out</button>`:'<span class="pill warn">At your next lesson</span>'):'<span class="pill good">Handed out</span>'}</div>`; }).join('')}</div>`;
}
function tAnnouncements(){
  const total = S.users.filter(u=>u.role!=='teacher' && !u.archived).length;
  return `${pageHead('Announcements','Shows on dashboards for everyone or one group','<button class="btn primary" data-act="modal" data-id="ann">+ New announcement</button>')}
    <div class="stack">${S.announcements.slice().sort((a,b)=>(b.pinned-a.pinned)||b.at.localeCompare(a.at)).map(a=>`<section class="card stack"><div class="row" style="justify-content:space-between"><div class="row" style="gap:8px"><h2>${esc(a.title)}</h2>${a.pinned?'<span class="pill accent">Pinned</span>':''}</div><span class="small muted">${relTime(a.at)}</span></div>
      <div>${esc(a.text)}</div><div class="row" style="justify-content:space-between"><div class="row"><span class="pill neutral">${esc(audName(a.audience))}</span><span class="small muted">Seen by ${a.reads.length}${a.audience==='all'?` of ${total}`:''}</span></div>
      <div class="row"><button class="btn sm" data-act="pinAnn" data-id="${a.id}">${a.pinned?'Unpin':'Pin'}</button><button class="btn sm ghost" data-act="rmAnn" data-id="${a.id}">Delete</button></div></div></section>`).join('')||'<p class="empty">No announcements yet.</p>'}</div>`;
}
function studentFields(prefix){
  return `<label class="field" for="${prefix}Name">Student name<input type="text" id="${prefix}Name" name="name" ${prefix==='ns'?'required':''}></label>
    <label class="field" for="${prefix}Book">Suzuki book<select id="${prefix}Book" name="book">${BOOKS.map(b=>`<option ${b==='Pre-Twinkle'?'selected':''}>${b}</option>`).join('')}</select></label>
    <label class="field" for="${prefix}Len">Lesson length<select id="${prefix}Len" name="len">${lenOpts(30)}</select></label>
    <label class="field" for="${prefix}Goal">Weekly practice goal (minutes)<input type="number" id="${prefix}Goal" name="goal" min="10" value="${S.settings.defaultGoal}"></label>`;
}
function tFamilies(){
  if(UI.famView && user(UI.famView)) return familyDetail(user(UI.famView));
  const parents = S.users.filter(u=>u.role==='parent');
  const archived = S.users.filter(u=>u.role==='student' && u.archived);
  const add = UI.addFam ? `<section class="card" style="border-color:var(--accent)"><div class="card-h"><h2>Add a family</h2><button class="btn sm ghost" data-act="addFam">Cancel</button></div>
    <form class="formgrid" data-form="newFamily">
      <label class="field" for="nfParent">Parent name<input type="text" id="nfParent" name="parent" required></label>
      <label class="field" for="nfEmail">Parent email<input type="email" id="nfEmail" name="email" placeholder="We send the invite here"></label>
      <div class="full eyebrow" style="margin-top:6px">First student (optional, you can add more after)</div>
      ${studentFields('nf')}
      <div class="full"><button class="btn primary">Add family</button></div></form></section>` : '';
  const rows = parents.map(p=>{ const kids = (p.kids||[]).map(user).filter(k=>k && !k.archived); const bal = balance(p.id);
    return `<button class="rrow" data-act="famView" data-id="${p.id}">${avatar(p)}<div style="min-width:0"><div style="font-weight:800">${esc(p.name)}</div><div class="meta">${esc(p.email&&p.email!=='—'?p.email:'No email')}${p.payCode?` · Pay code <strong>${esc(p.payCode)}</strong>`:''}</div><div class="meta">${kids.length?kids.map(k=>`${esc(first(k.name))} · ${esc(k.book)}`).join('  ·  '):'No students yet'}</div></div>
      <div class="right"><span class="pill ${p.status==='Active'?'good':'warn'}">${p.status}</span><span class="small muted">${kids.length} student${kids.length===1?'':'s'}${bal>0.004?` · <span class="money" style="color:var(--bad)">${money(bal)} due</span>`:''}</span></div></button>`; }).join('');
  return `${pageHead('Families', `${students().length} students in ${parents.length} families`, `<button class="btn primary" data-act="addFam">+ Add family</button>`)}
    ${add}
    <section class="card"><div class="card-h"><h2>Studio join code</h2><span class="small muted">Parents are invited by email. This code stays here as a spare studio code.</span></div>
      <div class="row"><code class="code" style="font-size:1.2rem;padding:6px 12px" id="joinCode">${esc(S.settings.joinCode)}</code><button class="btn sm" data-act="copyCode">Copy</button><button class="btn sm ghost" data-act="newCode">Make a new code</button></div></section>
    <div class="list-rows">${rows}</div>
    ${archived.length?`<section class="card"><div class="card-h"><h2>Archived students</h2><span class="small muted">Their history is kept</span></div><div class="list">${archived.map(s=>`<div><span>${esc(s.name)} <span class="muted small">${esc(s.book)} · ${esc(user(s.parent).name)}</span></span><button class="btn sm" data-act="restore" data-id="${s.id}">Restore</button></div>`).join('')}</div></section>`:''}`;
}
function familyDetail(p){
  const kids = (p.kids||[]).map(user).filter(Boolean), active = kids.filter(k=>!k.archived), arch = kids.filter(k=>k.archived), bal = balance(p.id), [bs,bt] = famStatus(p.id);
  const cards = active.map(k=>{ const sl = slotFor(k.id);
    return `<section class="card stack" style="border-radius:8px;padding:14px 16px"><div class="row" style="justify-content:space-between"><div class="who">${avatar(k)}<div><div style="font-weight:800">${esc(k.name)}</div><div class="small muted">${esc(k.book)} · ${sl?`${DOW[sl.day]}s at ${fmtTime(toMin(sl.start))}`:`${DOW[k.lessonDay]}s, no time slot`}</div></div></div>
      <div class="row" style="gap:6px"><button class="btn sm primary" data-act="open" data-id="${k.id}">Open student</button><button class="btn sm ghost" data-act="archive" data-id="${k.id}">Archive</button></div></div>
      <div class="list"><div><span>Student PIN</span><code class="code">${esc(k.pin)}</code></div><div><span>Lesson length · tuition</span><span><span class="muted small">${lenLabel(k.len||30)} · </span><span class="money">${money(Number(k.rate)||0)}/month</span></span></div><div><span>Weekly practice goal</span><span>${k.goal} min</span></div></div></section>`; }).join('');
  const tab = UI.famTab || 'info';
  const head = `<div><button class="btn ghost sm" data-act="famView" data-id="" style="padding-left:0">${ICON.back} All families</button></div>
    <div class="pagehead"><div class="who">${avatar(p,'lg')}<div style="min-width:0"><h1>${esc(p.name)}</h1><div class="row small muted" style="gap:8px;margin-top:4px"><span>${esc(p.email&&p.email!=='—'?p.email:'No email')}</span><span aria-hidden="true">·</span><span>Pay code <strong style="color:var(--ink)">${p.payCode?esc(p.payCode):'not set'}</strong></span><span class="pill ${p.status==='Active'?'good':'warn'}">${esc(p.status)}</span></div></div></div>
      ${p.status==='Invite sent'?`<div class="row"><button class="btn sm" data-act="resend" data-id="${p.id}">Resend invite</button></div>`:''}</div>`;
  const nav = `<div class="tabbar" role="tablist" aria-label="Family">${[['info','Students'],['billing','Billing'],['parent','Parent details']].map(([k,l])=>`<button role="tab" data-act="famTab" data-id="${k}" aria-selected="${tab===k}">${l}</button>`).join('')}</div>`;
  const info = `<div class="row" style="justify-content:flex-end"><button class="btn primary" data-act="addKid">+ Add student</button></div>
    <div class="stack" style="gap:10px">${cards||'<p class="empty">No students in this family yet.</p>'}</div>
    ${arch.length?`<section class="card"><div class="card-h"><h2>Archived</h2></div><div class="list">${arch.map(k=>`<div><span>${esc(k.name)}</span><button class="btn sm" data-act="restore" data-id="${k.id}">Restore</button></div>`).join('')}</div></section>`:''}`;
  const parent = `<section class="card"><div class="card-h"><h2>Parent details</h2></div><form class="formgrid" data-form="editParent" data-id="${p.id}">
      <label class="field" for="epName">Name<input type="text" id="epName" name="name" value="${esc(p.name)}" required></label>
      <label class="field" for="epEmail">Email<input type="email" id="epEmail" name="email" value="${esc(p.email==='—'?'':p.email)}"></label>
      <label class="field" for="epPay">Pay code<input type="text" id="epPay" name="payCode" value="${esc(p.payCode||'')}" placeholder="e.g. 1042"></label>
      <label class="field" for="epStatus">Status<select id="epStatus" name="status">${['Active','Invite sent','Inactive'].map(s=>`<option ${s===p.status?'selected':''}>${s}</option>`).join('')}</select></label>
      <div class="full row"><button class="btn">Save</button><button type="button" class="btn ghost" data-act="deleteFamily" data-id="${p.id}" style="color:var(--bad)">Delete this family’s data</button></div></form></section>`;
  return `${head}${nav}${tab==='billing'?famBilling(p):tab==='parent'?parent:info}`;
}
function famBilling(p){
  const bal = balance(p.id), [bs,bt] = famStatus(p.id), inv = invFor(p.id,MONTH);
  const invs = S.invoices.filter(i=>i.pid===p.id && i.month<=MONTH).sort((a,b)=>b.month.localeCompare(a.month));
  const pays = S.payments.filter(x=>x.pid===p.id).sort((a,b)=>b.date.localeCompare(a.date));
  const lines = inv ? inv.lines.map(l=>`<div><span>${esc(l.label)}</span><span class="row" style="gap:6px;flex-wrap:nowrap"><span class="money">${money(Number(l.amount))}</span>${l.kind==='extra'?`<button class="btn sm ghost" data-act="rmLine" data-id="${inv.id}" data-line="${l.id}" aria-label="Remove ${esc(l.label)}">×</button>`:''}</span></div>`).join('') : '<div><span class="muted">No bill this month</span></div>';
  return `<div class="tiles">
      <div class="card tile"><div class="k">Balance</div><div class="v money" style="color:${bal>0.004?'var(--bad)':'inherit'}">${money(Math.max(bal,0))}</div>${bal<-0.004?`<div class="small" style="color:var(--good)">${money(-bal)} credit</div>`:''}</div>
      <div class="card tile"><div class="k">${monthName(MONTH).split(' ')[0]} bill</div><div class="v money">${money(invTotal(inv))}</div></div>
      <div class="card tile"><div class="k">Status</div><div style="margin-top:6px"><span class="pill ${bt}">${bs}</span></div></div>
      <div class="card tile"><div class="k">Pay code</div><div class="v" style="font-size:1.25rem">${p.payCode?esc(p.payCode):'—'}</div></div></div>
    <div class="row"><button class="btn primary" data-act="modal" data-id="pay" data-ref="${p.id}">Record payment</button><button class="btn" data-act="modal" data-id="charge" data-ref="${p.id}">+ Add charge or credit</button><button class="btn ghost" data-act="copyReminder" data-id="${p.id}">Copy reminder text</button></div>
    <section class="card"><div class="card-h"><h2>${monthName(MONTH)} bill</h2><button class="btn sm ghost" data-act="refreshInv" data-id="${p.id}">Update from current rates</button></div><div class="list">${lines}<div><strong>Total</strong><span class="money">${money(invTotal(inv))}</span></div></div></section>
    <div class="grid2">
      <section class="card"><div class="card-h"><h2>Payments</h2></div>${pays.length?`<div class="list">${pays.map(x=>`<div><span>${fmtDate(x.date)} <span class="muted small">· ${esc(x.method)}${x.note?' · '+esc(x.note):''}</span></span><span class="row" style="gap:6px;flex-wrap:nowrap"><span class="money">${money(Number(x.amount))}</span><button class="btn sm ghost" data-act="rmPay" data-id="${x.id}" aria-label="Undo payment">Undo</button></span></div>`).join('')}</div>`:'<p class="empty">No payments yet.</p>'}</section>
      <section class="card"><div class="card-h"><h2>Monthly bills</h2></div>${invs.length?`<div class="list">${invs.map(i=>`<div><span>${monthName(i.month)}</span><span class="money">${money(invTotal(i))}</span></div>`).join('')}</div>`:'<p class="empty">No bills yet.</p>'}</section>
    </div>`;
}

function gemHistory(sid, title){
  const log = (S.gemLog||[]).filter(g=>g.sid===sid).slice().reverse().slice(0,8);
  if(!log.length) return '';
  return `<section class="card"><div class="card-h"><h2>${title}</h2></div><div class="list">${log.map(g=>`<div><span>${esc(g.reason||'Gems')} <span class="muted small">· ${relDay(g.date)}</span></span><span class="${g.amount>0?'plus':'minus'} num">${g.amount>0?'+':'−'}${Math.abs(g.amount)}</span></div>`).join('')}</div></section>`;
}
function gemsCard(st){
  const log = (S.gemLog||[]).filter(g=>g.sid===st.id).slice().reverse();
  const since = rel(-29), recent = log.filter(g=>g.date>=since);
  const earned = recent.filter(g=>g.amount>0).reduce((a,g)=>a+g.amount,0), spent = recent.filter(g=>g.amount<0).reduce((a,g)=>a-g.amount,0);
  const src = g => g.by===st.id ? (g.amount<0 ? 'Spent' : 'Earned') : g.by ? 'From you' : 'Earned';
  const reasons = ['Great practice week','Lovely tone today','Helped a friend','Finished a piece','Forgot violin','Not ready for lesson'];
  return `<div class="gemhero card"><div class="gembig">${ICON.gem}<div><div class="v num">${st.gems}</div><div class="k">gems to spend</div></div></div>
      <div class="gemstats"><div><div class="v num plus">+${earned}</div><div class="k">earned, last 30 days</div></div><div><div class="v num minus">−${spent}</div><div class="k">spent or taken, last 30 days</div></div></div></div>
    <section class="card stack" style="gap:14px"><div class="card-h" style="margin:0"><h2>Give or take gems</h2><span class="small muted">${esc(first(st.name))} sees the reason in their gem history</span></div>
      <form class="stack" data-form="gems" data-id="${st.id}" style="gap:14px">
        <div class="gemrow"><span class="gemlbl">Amount</span><div class="stepper"><button type="button" data-act="gemStep" data-n="-1" aria-label="One less">−</button><input type="number" id="gAmt" name="amount" min="1" max="999" value="5" required aria-label="Number of gems"><button type="button" data-act="gemStep" data-n="1" aria-label="One more">+</button></div>
          <div class="chips">${[1,5,10,20].map(n=>`<button type="button" class="chip" data-act="gemSet" data-n="${n}">${n}</button>`).join('')}</div></div>
        <div class="gemrow" style="align-items:flex-start"><span class="gemlbl" style="padding-top:9px">Reason</span><div class="stack" style="gap:8px;flex:1;min-width:0"><input type="text" id="gWhy" name="reason" placeholder="Type a reason or pick one below">
          <div class="chips">${reasons.map(r=>`<button type="button" class="chip" data-act="gemWhy" data-id="${esc(r)}">${esc(r)}</button>`).join('')}</div></div></div>
        <div class="row" style="justify-content:flex-end;gap:8px;border-top:1px solid var(--line);padding-top:14px"><button class="btn" name="dir" value="take">− Take away</button><button class="btn primary" name="dir" value="give">+ Give gems</button></div>
      </form></section>
    <section class="card"><div class="card-h"><h2>History</h2><span class="small muted">${log.length} change${log.length===1?'':'s'}</span></div>
      ${log.length?`<div class="list">${log.slice(0,30).map(g=>`<div style="align-items:center"><span style="min-width:0"><strong>${esc(g.reason||'Gems')}</strong><br><span class="small muted">${relDay(g.date)} · ${src(g)}</span></span><span class="${g.amount>0?'plus':'minus'} num" style="font-size:1.05rem">${g.amount>0?'+':'−'}${Math.abs(g.amount)}</span></div>`).join('')}</div>`:'<p class="empty">No gem changes yet. Practice, challenges, prizes and your bonuses will show up here.</p>'}</section>`;
}

/* ---- lesson schedule ---- */
const DAY_ORDER = [1,2,3,4,5,6,0];
function shortName(st, viewer){
  if(viewer.role==='teacher' || viewer.id===st.id || (viewer.kids||[]).includes(st.id)) return st.name;
  const [f,l] = st.name.split(' '); return `${f} ${l?l[0]+'.':''}`;
}
function schedCal(u, sch, kids, canBook, slotRow){
  const view = UI.schedView||'week', off = UI.schedWeek||0;
  let mon = new Date(TODAY_D); while(mon.getDay()!==1) mon = addDays(mon,-1); mon = addDays(mon, off*7);
  const order = [1,2,3,4,5,6];
  const dateOf = d => addDays(mon, (d+6)%7);
  const daySlots = d => sch.slots.filter(x=>x.day===d).sort((a,b)=>a.start.localeCompare(b.start));
  const sel = sch.slots.find(x=>x.id===UI.selSlot);
  const label = (sl) => { const st = sl.sid?user(sl.sid):null; if (st) return u.role==='teacher' ? (()=>{const [f,l]=st.name.split(' ');return `${f} ${l?l[0]+'.':''}`;})() : shortName(st,u); return sl.booked ? 'Booked' : 'Open'; };
  const bar = `<div class="schedbar"><div class="segtabs" role="group" aria-label="View"><button data-act="schedView" data-id="week" aria-pressed="${view==='week'}">Week</button><button data-act="schedView" data-id="day" aria-pressed="${view==='day'}">Day</button><button data-act="schedView" data-id="month" aria-pressed="${view==='month'}">Month</button></div>
    ${view==='month' ? monthNav() : view==='week' ? `<div class="row" style="gap:6px"><button class="btn sm" data-act="schedWeek" data-id="-1" aria-label="Previous week">‹</button><strong class="small" style="min-width:130px;text-align:center">${fmtDate(dkey(mon))} – ${fmtDate(dkey(addDays(mon,5)))}</strong><button class="btn sm" data-act="schedWeek" data-id="1" aria-label="Next week">›</button>${off?'<button class="btn sm ghost" data-act="schedWeek" data-id="0">This week</button>':''}</div>`
      : `<div class="chips">${[1,2,3,4,5,6].map(d=>`<button class="chip" data-act="schedDay" data-id="${d}" aria-pressed="${(UI.schedDay??1)===d}">${DOW[d].slice(0,3)}</button>`).join('')}</div>`}</div>`;
  if(view==='month') return `${bar}${monthGrid(u, kids)}`;
  if(view==='day'){ const d = UI.schedDay ?? 1, list = daySlots(d);
    return `${bar}<section class="card"><div class="card-h"><h2>${DOW[d]}</h2><span class="small muted">${list.filter(x=>x.sid||x.booked).length} of ${list.length} booked</span></div>${list.map(slotRow).join('')||'<p class="empty">No lesson times on this day.</p>'}${u.role==='teacher'?`<button class="addtime" style="margin-top:10px" data-act="addTime" data-id="${d}">+ Add time</button>`:''}</section>`; }
  const cols = order.map(d=>{ const dt = dateOf(d), isToday = dkey(dt)===TODAY, list = daySlots(d);
    const evs = eventsOn(dkey(dt)).filter(e=>visibleEvent(e,u));
    return `<div class="wkcol"><div class="wkhead ${isToday?'today':''}">${DOW[d].slice(0,3)} <span>${dt.getMonth()+1}/${dt.getDate()}</span></div>${evs.map(e=>`<div class="ev ${e.type}" title="${esc(e.title)}">${e.time?fmtTime(toMin(e.time)).replace(' PM','').replace(' AM','a')+' ':''}${esc(e.title)}</div>`).join('')}${list.map(sl=>{ const st = sl.sid?user(sl.sid):null, mine = st && kids.some(k=>k.id===st.id), taken = !!(st || sl.booked);
      return `<button class="sl ${taken?'':'open'} ${mine?'mine':''} ${sl.id===UI.selSlot?'sel':''}" data-act="selSlot" data-id="${sl.id}" title="${fmtTime(toMin(sl.start))} · ${sl.len} min"><span class="t">${fmtTime(toMin(sl.start)).replace(' PM','').replace(' AM','a')}</span><span class="n">${esc(label(sl))}</span></button>`; }).join('')||'<div class="wkempty">No lessons</div>'}${u.role==='teacher'?`<button class="addtime" data-act="addTime" data-id="${d}">+ Add time</button>`:''}</div>`; }).join('');
  const panel = sel ? modal(`${DOW[sel.day]} · ${fmtTime(toMin(sel.start))}–${fmtTime(toMin(sel.start)+sel.len)}`, `<div class="small muted">${sel.len} minute lesson</div>${slotRow(sel)}`) : '';
  return `${bar}<div class="wk ${u.role==='teacher'?'big':''}"><div class="wkgrid" style="grid-template-columns:repeat(${order.length},minmax(110px,1fr))">${cols}</div></div>${panel}`;
}

function monthNav(){
  const off = UI.calMonth||0, d = new Date(TODAY_D.getFullYear(), TODAY_D.getMonth()+off, 1, 12);
  return `<div class="row" style="gap:6px"><button class="btn sm" data-act="calMonth" data-id="-1" aria-label="Previous month">‹</button><strong style="min-width:130px;text-align:center">${d.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</strong><button class="btn sm" data-act="calMonth" data-id="1" aria-label="Next month">›</button>${off?'<button class="btn sm ghost" data-act="calMonth" data-id="0">Today</button>':''}</div>`;
}
function monthGrid(u, kids){
  const off = UI.calMonth||0, first1 = new Date(TODAY_D.getFullYear(), TODAY_D.getMonth()+off, 1, 12), mo = first1.getMonth();
  let start = new Date(first1); while(start.getDay()!==1) start = addDays(start,-1);
  let end = new Date(first1.getFullYear(), mo+1, 0, 12); while(end.getDay()!==0) end = addDays(end,1);
  const cells = []; for(let d = new Date(start); d<=end; d = addDays(d,1)) cells.push(d);
  const isTeacher = u.role==='teacher';
  const dayLessons = d => S.schedule.slots.filter(x=>x.day===d.getDay() && x.sid && (isTeacher || kids.some(k=>k.id===x.sid))).sort((a,b)=>a.start.localeCompare(b.start));
  const sel = UI.calSel;
  const grid = `<div class="mgrid">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>`<div class="dh">${x}</div>`).join('')}${cells.map(d=>{ const k = dkey(d), evs = eventsOn(k).filter(e=>visibleEvent(e,u)), closed = evs.some(e=>e.type==='closed'), ls = dayLessons(d);
      return `<button class="mday ${d.getMonth()!==mo?'other':''} ${k===TODAY?'today':''} ${k===sel?'sel':''}" data-act="calSel" data-id="${k}" aria-label="${d.toDateString()}"><span class="dn">${d.getDate()}</span>${evs.map(e=>`<span class="ev ${e.type}">${esc(e.title)}</span>`).join('')}${ls.length?`<span class="lc ${closed?'x':''}">${isTeacher?`${ls.length} lesson${ls.length>1?'s':''}`:ls.map(x=>`${esc(first(user(x.sid).name))} ${fmtTime(toMin(x.start)).replace(' PM','').replace(' AM','a')}`).join(', ')}</span>`:''}</button>`; }).join('')}</div>`;
  let panel = '';
  if(sel){ const d = parseKey(sel), evs = eventsOn(sel).filter(e=>visibleEvent(e,u)), ls = dayLessons(d), closed = evs.some(e=>e.type==='closed');
    panel = `<section class="card"><div class="card-h"><h2>${d.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</h2><div class="row" style="gap:6px"><button class="btn sm ghost" data-act="calSel" data-id="${sel}">Close</button></div></div>
      ${evs.map(e=>`<div class="rrow" style="margin-bottom:8px;grid-template-columns:auto minmax(0,1fr) auto"><span class="ev ${e.type}" style="font-size:.75rem">${EV_TYPES[e.type]}</span><div style="min-width:0"><div style="font-weight:800">${esc(e.title)}${e.time?` · ${fmtTime(toMin(e.time))}`:''}</div><div class="meta">${esc(audName(e.audience))}${Number(e.fee)>0?` · ${money(Number(e.fee))} per student added to bills`:''}${e.note?` · ${esc(e.note)}`:''}</div></div>${isTeacher?`<button class="btn sm ghost" data-act="rmEvent" data-id="${e.id}">Delete</button>`:''}</div>`).join('')}
      ${ls.length?`<div class="eyebrow" style="margin:6px 0">${closed?'Lessons (cancelled, studio closed)':'Lessons'}</div><div class="list">${ls.map(x=>`<div style="${closed?'text-decoration:line-through;color:var(--muted)':''}"><span>${fmtTime(toMin(x.start))} · ${esc(isTeacher?user(x.sid).name:shortName(user(x.sid),u))}</span><span class="muted small">${x.len} min</span></div>`).join('')}</div>`:(evs.length?'':'<p class="empty">Nothing scheduled.</p>')}</section>`; }
  const form = isTeacher && UI.addEvent ? `<section class="card" style="border-color:var(--accent)"><div class="card-h"><h2>New event</h2><button class="btn sm ghost" data-act="addEvent" data-id="">Cancel</button></div>
    <form class="formgrid" data-form="newEvent">
      <label class="field" for="evType">Type<select id="evType" name="type">${Object.entries(EV_TYPES).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
      <label class="field" for="evTitle">Title<input type="text" id="evTitle" name="title" value="Monthly group lesson" required></label>
      <label class="field" for="evDate">Date<input type="date" id="evDate" name="date" value="${UI.addEvent}" required></label>
      <label class="field" for="evTime">Time<input type="time" id="evTime" name="time" value="10:00"></label>
      <input type="hidden" name="audience" value="all">
      <label class="field" for="evFee">Charge per student ($, optional)<input type="number" id="evFee" name="fee" min="0" step="0.01" placeholder="e.g. 25"></label>
      <label class="field full" for="evNote">Note for families<input type="text" id="evNote" name="note" placeholder="e.g. Bring your review pieces"></label>
      <div class="full row"><button class="btn primary">Add to calendar</button><span class="small muted">A charge is added to each student’s bill for that month. “Studio closed” crosses out that day’s lessons.</span></div></form></section>` : '';
  return `${form}${grid}${panel}`;
}

/* ---- calendar export (.ics for Apple/Outlook/Google import, plus Google quick links) ---- */
const icsDate = (k, t) => k.replace(/-/g,'') + (t ? 'T' + t.replace(':','') + '00' : '');
const icsEsc = v => String(v||'').replace(/\\/g,'\\\\').replace(/[,;]/g,m=>'\\'+m).replace(/\n/g,'\\n');
function calLessons(u){
  const kids = u.role==='parent' ? famKids(u.id) : u.role==='student' ? [u] : null;
  return S.schedule.slots.filter(x=>x.sid && user(x.sid) && !user(x.sid).archived && (!kids || kids.some(k=>k.id===x.sid))).sort((a,b)=>a.day-b.day || a.start.localeCompare(b.start)).map(sl=>{
    let d = new Date(TODAY_D); while(d.getDay()!==sl.day) d = addDays(d,1);
    const st = user(sl.sid), endM = toMin(sl.start)+sl.len, end = `${pad(Math.floor(endM/60))}:${pad(endM%60)}`;
    const title = u.role==='teacher' ? `Violin lesson: ${st.name}` : `${first(st.name)}’s violin lesson`;
    return {sl, st, date:dkey(d), end, title}; });
}
function calEvents(u){ return (S.events||[]).filter(e=>e.date>=TODAY && visibleEvent(e,u)).sort((a,b)=>a.date.localeCompare(b.date)); }
function buildICS(u){
  const studio = S.settings.studio, stamp = new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z', L = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rosin//Lesson schedule//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH',`X-WR-CALNAME:${icsEsc(studio)} lessons`];
  calLessons(u).forEach(x=>{ const closed = (S.events||[]).filter(e=>e.type==='closed' && parseKey(e.date).getDay()===x.sl.day && e.date>=x.date);
    L.push('BEGIN:VEVENT',`UID:lesson-${x.sl.id}-${x.st.id}@rosin`,`DTSTAMP:${stamp}`,`DTSTART:${icsDate(x.date,x.sl.start)}`,`DTEND:${icsDate(x.date,x.end)}`,'RRULE:FREQ=WEEKLY',...closed.map(e=>`EXDATE:${icsDate(e.date,x.sl.start)}`),`SUMMARY:${icsEsc(x.title)}`,`DESCRIPTION:${icsEsc(`${x.sl.len}-minute lesson with ${studio}`)}`,'END:VEVENT'); });
  calEvents(u).forEach(e=>{ const allDay = !e.time; const endT = e.time ? (()=>{ const m = toMin(e.time)+60; return `${pad(Math.floor(m/60))}:${pad(m%60)}`; })() : null;
    L.push('BEGIN:VEVENT',`UID:event-${e.id}@rosin`,`DTSTAMP:${stamp}`, allDay?`DTSTART;VALUE=DATE:${icsDate(e.date)}`:`DTSTART:${icsDate(e.date,e.time)}`, allDay?`DTEND;VALUE=DATE:${icsDate(dkey(addDays(parseKey(e.date),1)))}`:`DTEND:${icsDate(e.date,endT)}`,`SUMMARY:${icsEsc(e.title)}`,`DESCRIPTION:${icsEsc([EV_TYPES[e.type],e.note].filter(Boolean).join(' · '))}`,'END:VEVENT'); });
  L.push('END:VCALENDAR'); return L.join('\r\n')+'\r\n';
}
function googleLink(x){
  const q = new URLSearchParams({action:'TEMPLATE', text:x.title, dates:`${icsDate(x.date,x.sl.start)}/${icsDate(x.date,x.end)}`, recur:'RRULE:FREQ=WEEKLY', details:`${x.sl.len}-minute lesson with ${S.settings.studio}`});
  return 'https://calendar.google.com/calendar/render?'+q.toString();
}
function calModal(){
  const u = me(), ls = calLessons(u), evs = calEvents(u), isT = u.role==='teacher';
  const sum = `${ls.length} weekly lesson${ls.length===1?'':'s'}${evs.length?` and ${evs.length} upcoming event${evs.length===1?'':'s'}`:''}`;
  if(!ls.length && !evs.length) return modal('Add to your calendar','<p class="empty">There are no booked lessons or upcoming events to add yet.</p>');
  return modal('Add to your calendar', `<p class="muted">This adds ${sum} to your calendar. Lessons repeat every week, and studio-closed days are skipped.</p>
    <div class="calopt"><div class="calh">${P('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>')}<div><strong>Apple Calendar</strong><span>iPhone, iPad or Mac. Also works for Outlook.</span></div></div>
      <button class="btn primary" data-act="calIcs">Download calendar file</button><p class="small muted">Open the downloaded file, then tap <strong>Add All</strong>.</p></div>
    <div class="calopt"><div class="calh">${P('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M8 14h3v3H8z"/>')}<div><strong>Google Calendar</strong><span>${isT?'Best done on a computer.':'Add each lesson with one tap.'}</span></div></div>
      ${isT?`<ol class="small calsteps"><li>Download the calendar file above.</li><li>Open Google Calendar on a computer, then go to <strong>Settings</strong> → <strong>Import &amp; export</strong>.</li><li>Choose the file and press <strong>Import</strong>.</li></ol>`
        :`<div class="list">${ls.map(x=>`<div style="align-items:center"><span><strong>${esc(first(x.st.name))}</strong> <span class="small muted">· ${DOW[x.sl.day]}s at ${fmtTime(toMin(x.sl.start))}</span></span><a class="btn sm" href="${esc(googleLink(x))}" target="_blank" rel="noopener">Add to Google</a></div>`).join('')}</div>
        <p class="small muted">Studio events aren’t included in these links. To add those too, import the calendar file in Google Calendar under Settings → Import &amp; export.</p>`}</div>
    <p class="small muted">This is a snapshot. If lesson times change, add it again. Once the app is hosted, this can become a link that keeps your calendar up to date on its own.</p>`);
}
function scheduleView(){
  const u = me(), sch = S.schedule, isT = u.role==='teacher';
  const kids = u.role==='parent' ? famKids(u.id) : u.role==='student' ? [u] : [];
  const canBook = u.role==='parent' && sch.open;
  const days = DAY_ORDER.filter(d=>sch.slots.some(s=>s.day===d));
  const opts = sel => { const all = students().slice().sort((a,b)=>a.name.localeCompare(b.name)), free = all.filter(st=>!slotFor(st.id)), taken = all.filter(st=>slotFor(st.id));
    const o = st => { const sl = slotFor(st.id); return `<option value="${st.id}" ${st.id===sel?'selected':''}>${esc(st.name)}${sl?` (${DOW[sl.day].slice(0,3)} ${fmtTime(toMin(sl.start))})`:''}</option>`; };
    return `<option value="">Open</option>` + (free.length?`<optgroup label="Not scheduled yet">${free.map(o).join('')}</optgroup>`:'') + (taken.length?`<optgroup label="Already have a time">${taken.map(o).join('')}</optgroup>`:''); };
  const slotRow = sl => {
    const st = sl.sid ? user(sl.sid) : null, mine = st && kids.some(k=>k.id===st.id), taken = !!(st || sl.booked), a = toMin(sl.start);
    let who;
    if(isT) who = `<select data-change="slotAssign" data-id="${sl.id}" aria-label="Student for ${DOW[sl.day]} ${fmtTime(a)}">${opts(sl.sid)}</select>`;
    else if(st) who = `<span class="who-n" style="font-weight:${mine?800:600}">${esc(shortName(st,u))}</span>`;
    else if(sl.booked) who = `<span class="who-n">Booked</span>`;
    else who = `<span class="who-n">Open</span>`;
    let act = '';
    if(isT) act = `<button class="btn sm ghost" data-act="rmSlot" data-id="${sl.id}" aria-label="Delete slot">×</button>`;
    else if(canBook && mine) act = `<button class="btn sm ghost" data-act="unbook" data-id="${sl.id}">Cancel</button>`;
    else if(canBook && !taken) act = kids.map(k=>`<button class="btn sm primary" data-act="book" data-id="${sl.id}" data-sid="${k.id}">${kids.length>1?esc(first(k.name)):'Choose'}</button>`).join(' ');
    return `<div class="slot ${taken?'':'open'} ${mine?'mine':''}"><div class="tm">${fmtTime(a)}<span>${sl.len} min</span></div><div style="min-width:0">${who}</div><div class="row" style="gap:4px;justify-content:flex-end">${act}</div></div>`;
  };
  const grid = schedCal(u, sch, kids, canBook, slotRow); void `<div class="days" hidden>${days.map(d=>`<section class="card"><div class="card-h"><h2>${DOW[d]}</h2><span class="small muted">${sch.slots.filter(s=>s.day===d&&s.sid).length} of ${sch.slots.filter(s=>s.day===d).length} booked</span></div>${sch.slots.filter(s=>s.day===d).sort((a,b)=>a.start.localeCompare(b.start)).map(slotRow).join('')}</section>`).join('')||'<p class="empty">No lesson times yet.</p>'}</div>`;
  const statusPill = sch.open ? '<span class="pill good">Sign-ups open</span>' : '<span class="pill neutral">Sign-ups closed</span>';
  if(!isT){
    const mineList = kids.map(k=>{ const sl = slotFor(k.id); return `<div><span>${esc(first(k.name))}</span><strong>${sl?`${DOW[sl.day]} at ${fmtTime(toMin(sl.start))} · ${sl.len} min`:'No time yet'}</strong></div>`; }).join('');
    const banner = sch.open
      ? `<div class="announce">${ICON.calendar}<div><strong>Sign-ups are open.</strong><div>${u.role==='parent'?'Pick an open time for each child. You can switch or cancel until sign-ups close.':'Ask your parent to pick your lesson time.'}</div></div></div>`
      : `<div class="announce" style="background:var(--surface-2)">${ICON.calendar}<div><strong>Sign-ups are closed.</strong><div>This is the lesson roster. Message your teacher to change a time.</div></div></div>`;
    return `${pageHead('Lesson schedule','','<button class="btn" data-act="modal" data-id="calExport">Add to calendar</button>')}${banner}<section class="card"><div class="card-h"><h2>${u.role==='parent'?'Your lesson times':'Your lesson time'}</h2></div><div class="list">${mineList}</div></section>${grid}`;
  }
  const unsched = students().filter(st=>!slotFor(st.id));
  return `${pageHead('Lesson schedule', '', `<button class="switch" role="switch" aria-checked="${sch.open}" data-act="toggleSignup"><span class="track"><span class="knob"></span></span>Parent sign-ups</button><button type="button" class="btn primary" data-act="addEvent" data-id="${UI.calSel||TODAY}">+ Add event</button><button type="button" class="btn" data-act="clearSchedule" title="Clear all bookings">Clear</button>`)}
    <form class="schedset" data-form="schedSettings" id="schedForm" ${unsched.length?'':'hidden'}>
      <span class="small muted" style="flex:1;min-width:200px;text-align:right">${unsched.length?`<span style="color:var(--warn);font-weight:800">Not scheduled: ${unsched.map(st=>esc(first(st.name))).join(', ')}</span>`:''}</span></form>
    ${grid}`;
}

/* ---- billing ---- */
function tBilling(){
  if((UI.billTab||'tuition')==='taxes') return taxView();
  const fams = families();
  const months = [...new Set(S.invoices.map(i=>i.month))].sort().reverse();
  const m = UI.billMonth && months.includes(UI.billMonth) ? UI.billMonth : MONTH;
  const billed = fams.reduce((a,p)=>a+invTotal(invFor(p.id,m)),0);
  const collected = S.payments.filter(x=>x.date.startsWith(m)).reduce((a,x)=>a+Number(x.amount),0);
  const outstanding = fams.reduce((a,p)=>a+Math.max(balance(p.id),0),0);
  const paidUp = fams.filter(p=>balance(p.id)<=0.004).length;
  const rows = fams.slice().sort((a,b)=>balance(b.id)-balance(a.id)).map(p=>famBlock(p,m)).join('');
  const recent = S.payments.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,10);
  const owing = fams.slice().sort((a,b)=>balance(b.id)-balance(a.id)), pf = UI.payAny && user(UI.payAny) ? UI.payAny : (owing[0]||{}).id;
  const quick = UI.payOpen ? `<section class="card" style="border-color:var(--accent)"><div class="card-h"><h2>Record a payment</h2><button class="btn sm ghost" data-act="payOpen">Cancel</button></div>
    <form class="formgrid" data-form="payment" data-id="${pf}">
      <label class="field" for="qpFam">Family<select id="qpFam" data-change="payFam">${owing.map(p=>`<option value="${p.id}" ${p.id===pf?'selected':''}>${esc(p.name)}${balance(p.id)>0.004?` · owes ${money(balance(p.id))}`:' · paid up'}</option>`).join('')}</select></label>
      <label class="field" for="qpAmt">Amount ($)<input type="number" id="qpAmt" name="amount" min="0.01" step="0.01" value="${pf&&balance(pf)>0?balance(pf):''}" required></label>
      <label class="field" for="qpDate">Date<input type="date" id="qpDate" name="date" value="${TODAY}" required></label>
      <label class="field" for="qpMethod">Paid with<select id="qpMethod" name="method">${['Cash','Check','Venmo','Zelle','Card','Other'].map(x=>`<option>${x}</option>`).join('')}</select></label>
      <label class="field full" for="qpNote">Note<input type="text" id="qpNote" name="note" placeholder="e.g. Check #1051"></label>
      <div class="full"><button class="btn primary">Record payment</button></div></form></section>` : '';
  return `${pageHead('Billing', '', `<button class="btn primary" data-act="payOpen">Record payment</button>`)}${billTabs()}${quick}
    <div class="chips">${months.map(x=>`<button class="chip" data-act="billMonth" data-id="${x}" aria-pressed="${x===m}">${monthName(x)}</button>`).join('')}</div>
    <div class="tiles">
      <div class="card tile"><div class="k">Billed in ${monthName(m).split(' ')[0]}</div><div class="v money">${money(billed)}</div></div>
      <div class="card tile"><div class="k">Collected in ${monthName(m).split(' ')[0]}</div><div class="v money">${money(collected)}</div></div>
      <div class="card tile"><div class="k">Owed right now</div><div class="v money" style="color:${outstanding?'var(--bad)':'inherit'}">${money(outstanding)}</div></div>
      <div class="card tile"><div class="k">Families paid up</div><div class="v num">${paidUp} of ${fams.length}</div></div>
    </div>
    <div class="stack" style="gap:14px">${rows}</div>
    <div>
      <section class="card"><div class="card-h"><h2>Recent payments</h2></div>${recent.length?`<div class="list">${recent.map(x=>`<div><span>${esc(user(x.pid).name)} <span class="muted small">· ${esc(x.method)} · ${relDay(x.date)}${x.note?' · '+esc(x.note):''}</span></span><span class="row" style="gap:6px;flex-wrap:nowrap"><span class="money">${money(Number(x.amount))}</span><button class="btn sm ghost" data-act="rmPay" data-id="${x.id}" aria-label="Delete payment">Undo</button></span></div>`).join('')}</div>`:'<p class="empty">No payments recorded yet.</p>'}</section>
    </div>`;
}
function famBlock(p, m){
  const kids = famKids(p.id), inv = invFor(p.id,m), bal = balance(p.id), [stx,tone] = famStatus(p.id), open = UI.billFam===p.id;
  const lines = inv ? inv.lines.map(l=>`<div><span>${esc(l.label)}</span><span class="row" style="gap:6px;flex-wrap:nowrap"><span class="money">${money(Number(l.amount))}</span>${l.kind==='extra'?`<button class="btn sm ghost" data-act="rmLine" data-id="${inv.id}" data-line="${l.id}" aria-label="Remove">×</button>`:''}</span></div>`).join('') : '<div><span class="muted">No bill this month</span></div>';
  const pays = S.payments.filter(x=>x.pid===p.id).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
  const panel = open ? `<div class="panel">
      <div class="stack"><h3>Record a payment</h3>
        <form class="formgrid" data-form="payment" data-id="${p.id}">
          <label class="field" for="pyAmt">Amount ($)<input type="number" id="pyAmt" name="amount" min="0.01" step="0.01" value="${bal>0?bal:invTotal(inv)}" required></label>
          <label class="field" for="pyDate">Date<input type="date" id="pyDate" name="date" value="${TODAY}" required></label>
          <label class="field" for="pyMethod">Paid with<select id="pyMethod" name="method">${['Cash','Check','Venmo','Zelle','Card','Other'].map(x=>`<option>${x}</option>`).join('')}</select></label>
          <label class="field" for="pyNote">Note<input type="text" id="pyNote" name="note" placeholder="e.g. Check #1051"></label>
          <div class="full"><button class="btn primary">Record payment</button></div></form>
        <h3 style="margin-top:6px">Payment history</h3>${pays.length?`<div class="list">${pays.map(x=>`<div><span>${fmtDate(x.date)} <span class="muted small">· ${esc(x.method)}${x.note?' · '+esc(x.note):''}</span></span><span class="money">${money(Number(x.amount))}</span></div>`).join('')}</div>`:'<p class="empty">No payments yet.</p>'}</div>
      <div class="stack"><h3>${monthName(m)} bill</h3><div class="list">${lines}<div><strong>Total</strong><span class="money">${money(invTotal(inv))}</span></div></div>
        <form class="formgrid" data-form="charge" data-id="${p.id}" data-month="${m}">
          <label class="field" for="chLabel">Add a charge or credit<input type="text" id="chLabel" name="label" placeholder="e.g. Recital fee, makeup credit" required></label>
          <label class="field" for="chAmt">Amount (use − for a credit)<input type="number" id="chAmt" name="amount" step="0.01" required></label>
          <div class="full"><button class="btn">Add to bill</button></div></form>
        <div class="row">${m===MONTH?`<button class="btn sm" data-act="refreshInv" data-id="${p.id}">Update from current rates</button>`:''}<button class="btn sm" data-act="copyReminder" data-id="${p.id}">Copy reminder text</button></div></div>
    </div>` : '';
  return `<section class="card fam"><div class="famrow">
      <div class="who">${avatar(p)}<div style="min-width:0"><div style="font-weight:800">${esc(p.name)}${p.payCode?` <span class="pill neutral">${esc(p.payCode)}</span>`:''}</div><div class="small muted">${kids.map(k=>`${esc(first(k.name))} ${money(Number(k.rate)||0)}`).join(' · ')}</div></div></div>
      <div><div class="lbl">${monthName(m).split(' ')[0]} bill</div><div class="money">${money(invTotal(inv))}</div></div>
      <div><div class="lbl">Balance</div><div class="money" style="color:${bal>0.004?(tone==='bad'?'var(--bad)':'var(--ink)'):'var(--good)'}">${money(Math.max(bal,0))}${bal<-0.004?` <span class="small" style="color:var(--good)">(${money(-bal)} credit)</span>`:''}</div></div>
      <div class="row" style="justify-content:flex-end"><span class="pill ${tone}">${stx}</span><button class="btn sm" data-act="famBill" data-id="${p.id}">Open</button><button class="btn sm primary" data-act="modal" data-id="pay" data-ref="${p.id}">Record payment</button></div>
    </div>${panel}</section>`;
}
function pBilling(){
  const p = me(), bal = balance(p.id), [stx,tone] = famStatus(p.id);
  const invs = S.invoices.filter(i=>i.pid===p.id && i.month<=MONTH).sort((a,b)=>b.month.localeCompare(a.month));
  const cur = invFor(p.id,MONTH);
  const pays = S.payments.filter(x=>x.pid===p.id).sort((a,b)=>b.date.localeCompare(a.date));
  return `${pageHead('Billing', esc(S.settings.studio))}
    <div class="grid2">
      <section class="card stack"><div class="row" style="justify-content:space-between"><h2>Balance</h2><span class="pill ${tone}">${stx}</span></div>
        <div class="bigmoney">${money(Math.max(bal,0))}</div>${p.payCode?`<div>Your pay code: <strong>${esc(p.payCode)}</strong></div>`:''}
        <p class="muted small">${bal>0.004?'You can pay in cash at your next lesson. Your teacher records payments here.':bal<-0.004?`You have a ${money(-bal)} credit.`:'You’re all paid up. Thank you!'}</p></section>
      <section class="card"><div class="card-h"><h2>${monthName(MONTH)}</h2></div><div class="list">${cur?cur.lines.map(l=>`<div><span>${esc(l.label)}</span><span class="money">${money(Number(l.amount))}</span></div>`).join(''):''}<div><strong>Total</strong><span class="money">${money(invTotal(cur))}</span></div></div></section>
    </div>
    <div class="grid2">
      <section class="card"><div class="card-h"><h2>Monthly bills</h2></div><div class="list">${invs.map(i=>`<div><span>${monthName(i.month)}</span><span class="money">${money(invTotal(i))}</span></div>`).join('')}</div></section>
      <section class="card"><div class="card-h"><h2>Payments</h2></div>${pays.length?`<div class="list">${pays.map(x=>`<div><span>${fmtDate(x.date)} <span class="muted small">· ${esc(x.method)}</span></span><span class="money">${money(Number(x.amount))}</span></div>`).join('')}</div>`:'<p class="empty">No payments yet.</p>'}</section>
    </div>`;
}
function tSettings(){
  const st = S.settings;
  const tog = (name,label,desc) => `<label class="chk" style="align-items:flex-start"><input type="checkbox" name="${name}" id="set-${name}" ${st[name]?'checked':''}><span><span style="display:block">${label}</span><span class="small muted" style="font-weight:400">${desc}</span></span></label>`;
  return `${pageHead('Studio settings')}
    <form class="stack" data-form="settings" style="gap:20px">
      <section class="card"><div class="card-h"><h2>Studio</h2></div><div class="formgrid">
        <label class="field full" for="setStudio">Studio name<input type="text" id="setStudio" name="studio" value="${esc(st.studio)}" required></label>
        <label class="field" for="setGoal">Default weekly goal for new students (minutes)<input type="number" id="setGoal" name="defaultGoal" min="10" value="${st.defaultGoal}"></label>
        </div></section>
      <section class="card"><div class="card-h"><h2>Monthly tuition by lesson length</h2></div><div class="grid3">${[30,45,60].map(n=>`<label class="field" for="setR${n}">${lenLabel(n)} ($ per month)<input type="number" id="setR${n}" name="rate${n}" min="0" step="0.01" value="${(st.rates||{})[n]||0}"></label>`).join('')}</div>
        <p class="small muted" style="margin-top:10px">Changing a rate updates every student with that lesson length. On a family’s Billing tab, use “Update from current rates” to apply it to this month’s bill.</p></section>
      <section class="card"><div class="card-h"><h2>Points and gems</h2></div><div class="formgrid">
        <label class="field" for="setPpm">Practice points per minute<input type="number" id="setPpm" name="ppm" min="1" value="${st.ppm}"></label>
        <label class="field" for="setGem">Minutes of practice per gem<input type="number" id="setGem" name="minPerGem" min="1" value="${st.minPerGem}"></label></div></section>
      <section class="card stack"><div class="card-h" style="margin:0"><h2>Features</h2></div>
        ${tog('leaderboard','Show the leaderboard to students','Turn off if you would rather students not compare points.')}
        ${tog('signoff','Ask parents to sign off each week','Adds a sign-off button to the parent dashboard.')}
        ${tog('recordings','Let students post recordings','Students can upload video or audio to the activity feed.')}</section>
      <div class="row"><button class="btn primary">Save settings</button><button type="button" class="btn" data-act="backup">Download backup</button></div>
    </form>`;
}

/* ============ shared views ============ */
function feedView(){
  const u = me(); const posts = S.posts.filter(p=>user(p.sid) && !user(p.sid).archived).sort((a,b)=>b.date.localeCompare(a.date));
  const upload = (u.role==='student' && S.settings.recordings) ? `<section class="card"><div class="card-h"><h2>Share a recording</h2><span class="small muted">Your teacher can leave feedback</span></div>
    <form class="formgrid" data-form="upload"><label class="field" for="upTitle">What are you playing?<input type="text" id="upTitle" name="title" placeholder="e.g. Minuet 1, first half" required></label>
    <label class="field" for="upFile">Video or audio file<input type="file" id="upFile" name="file" accept="video/*,audio/*" required></label>
    <div class="full"><button class="btn primary">Post recording</button></div></form></section>` : '';
  return `${pageHead('Activity feed', u.role==='teacher'?`${needFeedback().length} recordings waiting for feedback`:'Recordings from the studio')}${upload}<div class="stack" style="gap:16px">${posts.map(postCard).join('')}</div>`;
}
function challengesView(){
  const u = me();
  const icon = t => t==='recordings'?ICON.video:t==='streak'?ICON.flame:t==='minutes'?ICON.timer:ICON.trophy;
  if(u.role==='teacher'){
    const cards = S.challenges.slice().sort((a,b)=>b.end.localeCompare(a.end)).map(c=>{
      const aud = chalAudience(c), done = aud.filter(s=>chalProgress(c,s)>=c.target);
      return `<section class="card chal"><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><span class="ico">${icon(c.type)}</span><div style="min-width:0;flex:1"><div class="row" style="justify-content:space-between"><h2>${esc(c.title)}</h2>${chalActive(c)?'<span class="pill good">Active</span>':c.start>TODAY?'<span class="pill accent">Upcoming</span>':'<span class="pill neutral">Ended</span>'}</div>
        <div class="small muted">${esc(c.desc)}</div><div class="small muted">${fmtDate(c.start)} – ${fmtDate(c.end)} · ${esc(audName(c.audience))} · <span class="gem">${ICON.gem}${c.gems}</span></div></div></div>
        <div class="list">${aud.map(s=>{const p=chalProgress(c,s);return `<div><span>${esc(s.name)}</span><span class="num ${p>=c.target?'':'muted'}" style="${p>=c.target?'color:var(--good);font-weight:800':''}">${Math.min(p,c.target)} / ${c.target}${p>=c.target?' ✓':''}</span></div>`;}).join('')}</div>
        <div class="row"><span class="small muted">${done.length} of ${aud.length} complete</span><button class="btn sm ghost" data-act="rmChal" data-id="${c.id}">Delete</button></div></section>`; }).join('');
    return `${pageHead('Challenges','Goals students complete for bonus gems','<button class="btn primary" data-act="modal" data-id="chal">+ New challenge</button>')}
      <div class="grid2">${cards}</div>`;
  }
  const st = u.role==='student' ? u : user(UI.child || u.kids[0]);
  const list = chalFor(st).sort((a,b)=>chalActive(b)-chalActive(a) || a.end.localeCompare(b.end));
  return `${pageHead('Challenges', u.role==='parent'?`${esc(first(st.name))}’s challenges`:'Finish these for bonus gems', u.role==='student'?gemsTag(st):'')}${u.role==='parent'?childSwitch(u):''}
    <div class="grid2">${list.map(c=>{ const p = chalProgress(c,st), done = p>=c.target, claimed = c.claimed.includes(st.id);
      return `<section class="card chal"><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><span class="ico">${icon(c.type)}</span><div style="min-width:0;flex:1"><h2>${esc(c.title)}</h2><div class="small muted">${esc(c.desc)}</div></div><span class="gem">${ICON.gem}${c.gems}</span></div>
        <div><div class="row" style="justify-content:space-between"><span class="small muted">${chalActive(c)?`Ends ${relDay(c.end).toLowerCase()==='today'?'today':fmtDate(c.end)}`:c.start>TODAY?`Starts ${fmtDate(c.start)}`:'Ended'}</span><span class="num" style="font-weight:800">${Math.min(p,c.target)} / ${c.target} ${CHAL_TYPES[c.type]}</span></div><div class="bar gold" style="max-width:none"><span style="width:${Math.min(p/c.target,1)*100}%"></span></div></div>
        ${done ? (claimed?'<span class="pill good">Completed · gems collected</span>':(u.role==='student'?`<div><button class="btn primary sm" data-act="claim" data-id="${c.id}">Collect ${c.gems} gems</button></div>`:'<span class="pill good">Completed</span>')) : ''}</section>`; }).join('')||'<p class="empty">No challenges right now.</p>'}</div>`;
}
function leaderboardView(){
  const u = me(), range = UI.lbRange;
  const ranges = [[7,'Last 7 days'],[30,'Last 30 days'],[0,'All time']];
  const chips = `<div class="chips">${ranges.map(([v,l])=>`<button class="chip" data-act="lbRange" data-id="${v}" aria-pressed="${range===v}">${l}</button>`).join('')}</div>`;
  if (u.role!=='teacher' && S.board) {
    const rows = (S.board[range]||[]).slice().sort((a,b)=>b.pts-a.pts);
    return `${pageHead('Leaderboard','Practice points across the studio')}${chips}
      <section class="card"><div class="lb">${rows.map((r,i)=>{ const fake = {name:r.name, role:'student', ring:'ultramarine'}; return `<div class="lbrow ${r.id===u.id?'me':''}"><span class="rank ${i===0?'r1':''} num">${i+1}</span>${avatar(fake,'sm')}<div style="min-width:0"><div style="font-weight:800">${esc(r.name)}${r.id===u.id?' (you)':''}</div><div class="small muted">${esc(r.book||'')} · ${r.streak}-day streak</div></div><span class="num" style="font-weight:900">${Number(r.pts||0).toLocaleString()} pts</span></div>`; }).join('')||'<p class="empty">No practice logged in this range yet.</p>'}</div></section>`;
  }
  const from = range===0 ? '0000-00-00' : rel(-(range-1));
  const rows = students().map(s=>({s, pts:minsBetween(s.id,from,TODAY)*S.settings.ppm})).sort((a,b)=>b.pts-a.pts);
  return `${pageHead('Leaderboard','Practice points across the studio')}${chips}
    <section class="card"><div class="lb">${rows.map((r,i)=>`<div class="lbrow ${r.s.id===u.id?'me':''}"><span class="rank ${i===0?'r1':''} num">${i+1}</span>${avatar(r.s,'sm')}<div style="min-width:0"><div style="font-weight:800">${esc(r.s.name)}${r.s.id===u.id?' (you)':''}</div><div class="small muted">${esc(r.s.book)} · ${streak(r.s)}-day streak</div></div><span class="num" style="font-weight:900">${r.pts.toLocaleString()} pts</span></div>`).join('')}</div></section>
    ${u.role==='teacher'?`<p class="small muted">${S.settings.leaderboard?'Students can see this page.':'Hidden from students. Change this in Studio settings.'}</p>`:''}`;
}
function chatView(){
  const u = me(); const t = teacher();
  const parents = S.users.filter(x=>x.role==='parent');
  if (u.role==='teacher' && !parents.length) return `${pageHead('Chat','Messages with families')}<p class="empty">No families yet. Add one, then you can message them here.</p>`;
  if (u.role==='parent' && !t) return `${pageHead('Chat','Messages with your teacher')}<p class="empty">Your teacher’s sign-in isn’t set up yet.</p>`;
  const pid = u.role==='parent' ? u.id : (UI.thread || parents[0].id);
  const th = S.threads[pid] || [];
  const other = u.role==='parent' ? t : user(pid);
  const thread = `<section class="card"><div class="card-h"><div class="who">${avatar(other,'sm')}<h2>${esc(other.name)}</h2></div>${u.role==='teacher'?`<span class="small muted">${other.kids.map(k=>first(user(k).name)).join(' & ')}</span>`:''}</div>
    <div class="thread">${th.map(m=>`<div class="msg ${m.by===u.id?'me':''}">${esc(m.text)}<span class="when">${relTime(m.at)}</span></div>`).join('')||'<p class="empty">No messages yet. Say hello!</p>'}</div>
    <form class="row" data-form="msg" data-id="${pid}" style="flex-wrap:nowrap;margin-top:12px"><input type="text" id="msgText" name="text" placeholder="Write a message…" aria-label="Message" required><button class="btn primary">Send</button></form></section>`;
  if(u.role==='parent') return `${pageHead('Chat','Messages with your teacher')}${thread}`;
  const list = parents.map(pp=>{ const tt = S.threads[pp.id]||[]; const last = tt[tt.length-1];
    return `<button class="rrow" data-act="thread" data-id="${pp.id}" style="${pp.id===pid?'border-color:var(--accent);background:var(--accent-soft)':''}">${avatar(pp,'sm')}<div style="min-width:0"><div style="font-weight:800">${esc(pp.name)}</div><div class="meta" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${last?esc(last.text):'No messages yet'}</div></div><span class="small muted">${last?relDay(dkey(new Date(last.at))):''}</span></button>`; }).join('');
  return `${pageHead('Chat','Messages with families')}<div class="grid2 wl"><div class="list-rows">${list}</div>${thread}</div>`;
}

/* ============ student ============ */
function sDashboard(){
  const st = me(), [label,tone] = status(st), sk = streak(st);
  const ch = chalFor(st).filter(chalActive).slice(0,3);
  return `${pageHead(`Hi, ${esc(first(st.name))}!`, `${esc(st.book)} · ${lessonLabel(st)}`, gemsTag(st))}${startBar(st)}<div aria-hidden="true" style="order:99;height:70px"></div>
    ${annBanners(st)}
    <section class="card hero">${goalRing(st)}<div class="stack"><div class="row"><span class="pill ${tone}">${label}</span><span class="small muted">Day ${daysInto(st)} of your practice week</span></div>
      <div class="statline"><div class="stat"><div class="v num" style="color:var(--warn)">${sk}</div><div class="k">day streak</div></div>
      <div class="stat"><div class="v num">${points(st).toLocaleString()}</div><div class="k">practice points</div></div>
      <div class="stat"><div class="v num" style="color:var(--gold)">${st.gems}</div><div class="k">gems</div></div></div>
      </div></section>
    <div class="grid2">
      <div style="display:contents"><section class="card"><div class="card-h"><h2>Your week</h2></div>${weekChart(st)}</section>
      <section class="card"><div class="card-h"><h2>Challenges</h2><button class="btn sm ghost" data-act="tab" data-tab="challenges">See all</button></div><div class="stack">${ch.map(c=>{const p=chalProgress(c,st);return `<div><div class="row" style="justify-content:space-between"><strong>${esc(c.title)}</strong><span class="small num muted">${Math.min(p,c.target)} / ${c.target}</span></div><div class="bar gold" style="max-width:none"><span style="width:${Math.min(p/c.target,1)*100}%"></span></div></div>`;}).join('')||'<p class="empty">None right now.</p>'}</div></section>
      <section class="card">${(()=>{const c=curChart(st),n=chartCount(st,c);return `<div class="card-h"><h2>${esc(c.name)}</h2><button class="btn sm ghost" data-act="tab" data-tab="chart">Open chart</button></div><div class="row" style="justify-content:space-between"><span class="small muted">${n.dev} in progress</span><strong class="num">${n.done} / ${n.total} completed</strong></div><div class="bar" style="max-width:none"><span style="width:${n.total?n.done/n.total*100:0}%;background:var(--good)"></span></div>`;})()}</section>
      <section class="card">${latestNote(st)}</section></div>
    </div>`;
}
function sTimer(){ return practiceSession(); }
function sTimerOld(){
  const st = me(), items = assignFor(st.id);
  const opts = sel => `<option value="">General practice</option>` + items.map(a=>`<option value="${a.id}" ${sel===a.id?'selected':''}>${esc(a.title)}</option>`).join('');
  const today = sessFor(st.id).filter(s=>s.date===TODAY);
  const lesson = lessonsOf(st.id)[0], doneN = items.filter(a=>a.done.includes(TODAY)).length, started = TIMER.running || elapsed()>0;
  return `${pageHead('Practice', lesson?`Lesson from ${parseKey(lesson.date).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}`:esc(st.book), gemsTag(st))}
    <section class="card timer" style="padding:20px 18px">
      <div class="clock" id="clock">${fmtClock(elapsed())}</div>
      <div class="row">${TIMER.running?`<button class="btn" data-act="pause">Pause</button>`:`<button class="btn primary" data-act="start">${elapsed()>0?'Resume':'Start'}</button>`}
      <button class="btn" data-act="finish" ${elapsed()<1?'disabled':''}>Finish & log</button>${elapsed()>0&&!TIMER.running?'<button class="btn ghost" data-act="resetTimer">Clear</button>':''}</div>
      <p class="small muted">Every ${S.settings.minPerGem} minutes earns a gem. Practiced without the timer? Ask a parent to add it.</p></section>
    ${started?`<section class="card"><div class="card-h"><h2>Practice list</h2><span class="small muted num">${doneN} of ${items.length} checked off today · starts fresh each day</span></div>
      <div class="bar" style="max-width:none;margin:-6px 0 14px"><span style="width:${items.length?doneN/items.length*100:0}%;background:var(--good)"></span></div>
      <div class="stack" style="gap:8px">${items.map(a=>itemRow(a,st,'timer')).join('')||'<p class="empty">No assignments yet.</p>'}</div>
      ${items.length&&doneN===items.length?`<div class="announce" style="margin-top:14px;background:var(--good-soft)">${ICON.check.replace('<svg','<svg style="color:var(--good)"')}<div><strong>Everything is checked off!</strong><div>Tap Finish & log to save your practice time.</div></div></div>`:''}</section>`:''}
    <div>
      <section class="card"><div class="card-h"><h2>Today</h2><span class="small muted num">${today.reduce((a,s)=>a+s.min,0)} min</span></div>
        ${today.length?`<div class="list">${today.map(s=>`<div><span>${esc(itemTitle(s))}</span><span class="num muted">${s.min} min</span></div>`).join('')}</div>`:'<p class="empty">Nothing logged yet today.</p>'}</section>
    </div>`;
}
function practiceSheet(st){
  const a = assignFor(st.id).find(x=>x.id===UI.pItem); if(!a) return ''; const done = a.done.includes(TODAY), tab = (UI.pTab==='act'?null:UI.pTab)||'details', fs = a.files||[], nAtt = fs.length + (a.video?1:0);
  const files = fs.map(f=>{ const t = f.type||'';
    if(f.url && t.startsWith('image')) return `<img src="${f.url}" alt="${esc(f.name)}" style="max-width:100%;border-radius:10px;display:block">`;
    if(f.url && t.startsWith('video')) return `<video controls playsinline src="${f.url}" style="width:100%;border-radius:10px"></video>`;
    if(f.url && t.startsWith('audio')) return `<audio controls src="${f.url}" style="width:100%"></audio>`;
    return `<div class="filerow" style="background:#fff">${t.startsWith('video')?VIDICON:t.startsWith('image')?IMGICON:FILEICON}<div style="min-width:0"><div class="fn">${esc(f.name)}</div></div>${f.url?`<a class="btn sm" href="${f.url}" target="_blank" rel="noopener">Open</a>`:'<span class="small muted">Ask your teacher</span>'}</div>`; }).join('')
    + (a.video?`<div class="filerow" style="background:#fff">${VIDICON}<div style="min-width:0"><div class="fn">Demo video from your teacher</div></div><span></span></div>`:'');
  let body;
  if(tab==='details') body = `${a.html?`<div class="rich" style="font-size:1.08rem">${cleanHTML(a.html)}</div>`:`<div style="font-size:1.08rem">${esc(a.goal)}</div>`}${a.notes?`<div class="note" style="margin-top:14px">${esc(a.notes)}</div>`:''}`;
  else if(tab==='att') body = nAtt ? `<div class="stack" style="gap:12px">${files}</div>` : '<p class="empty">No attachments.</p>';
  else { const days = a.done.slice().sort().reverse(); body = days.length ? `<div class="list">${days.slice(0,30).map(k=>`<div><span>${parseKey(k).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}</span><span class="pill good">Completed</span></div>`).join('')}</div>` : '<p class="empty">Not completed yet.</p>'; }
  return `<div class="ss-detail" role="dialog" aria-modal="true" aria-label="${esc(a.title)}"><div class="dh"><div class="ss-in"><div class="ss-top"><h2>${esc(a.title)}</h2><button class="iconbtn2" data-act="closeModal" aria-label="Close">${XICON}</button></div>
    <div class="ss-tabs" role="tablist">${[['details','Details'],['att',`Attachments (${nAtt})`]].map(([k,l])=>`<button role="tab" data-act="pTab" data-id="${k}" aria-selected="${tab===k}">${l}</button>`).join('')}</div></div></div>
    <div class="db"><div class="ss-in">${body}</div></div>
    <div class="df"><div class="ss-in" style="display:flex;gap:14px"><button class="metrosq" data-act="modal" data-id="metro" aria-label="Metronome">${METRO_I}</button><button class="markbtn ${done?'undo':''}" data-act="pDone" data-id="${a.id}">${done?'Mark not complete':`${TICK}Mark Complete`}</button></div></div></div>`;
}
function practiceSheetOld(st){
  const a = assignFor(st.id).find(x=>x.id===UI.pItem); if(!a) return ''; const done = a.done.includes(TODAY);
  const files = (a.files||[]).map(f=>{ const t = f.type||'';
    if(f.url && t.startsWith('image')) return `<img src="${f.url}" alt="${esc(f.name)}" style="max-width:100%;border-radius:10px;display:block">`;
    if(f.url && t.startsWith('video')) return `<video controls playsinline src="${f.url}" style="width:100%;border-radius:10px"></video>`;
    if(f.url && t.startsWith('audio')) return `<audio controls src="${f.url}" style="width:100%"></audio>`;
    return `<div class="filerow">${t.startsWith('video')?VIDICON:t.startsWith('image')?IMGICON:FILEICON}<div style="min-width:0"><div class="fn">${esc(f.name)}</div></div>${f.url?`<a class="btn sm" href="${f.url}" target="_blank" rel="noopener">Open</a>`:'<span class="small muted">Ask your teacher</span>'}</div>`; }).join('');
  const body = `<div class="row" style="gap:8px"><span class="pill neutral">${esc(a.cat)}</span>${done?'<span class="pill good">Done today</span>':''}</div>
    ${a.html?`<div class="rich" style="font-size:1rem">${cleanHTML(a.html)}</div>`:`<div style="font-size:1rem">${esc(a.goal)}</div>`}
    ${a.notes?`<div class="note">${esc(a.notes)}</div>`:''}
    ${files||a.video?`<div class="stack" style="gap:10px"><div class="eyebrow">Attachments</div>${files}${a.video?`<div class="filerow">${VIDICON}<div style="min-width:0"><div class="fn">Demo video from your teacher</div></div><span></span></div>`:''}</div>`:''}
    <div class="row" style="justify-content:flex-end;gap:8px;margin-top:8px"><button class="btn" data-act="closeModal">Close</button><button class="btn ${done?'':'primary'}" data-act="pDone" data-id="${a.id}">${done?'Uncheck':'Done! Check it off'}</button></div>`;
  return modal(a.title, body);
}
function sRewards(){
  const st = me(), b = badges(st);
  const medal = x => `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="${x.got?'var(--gold-soft)':'var(--surface-2)'}" stroke="${x.got?'var(--gold)':'var(--line)'}" stroke-width="3"/><circle cx="32" cy="32" r="21" fill="none" stroke="${x.got?'var(--gold)':'var(--line)'}" stroke-width="1.5" stroke-dasharray="2 3"/><text x="32" y="38" text-anchor="middle" font-family="Nunito, system-ui" font-weight="900" font-size="${x.ch.length>2?14:18}" fill="${x.got?'var(--gold)':'var(--muted)'}">${x.ch}</text></svg>`;
  const rings = Object.entries(RINGS).map(([k,r])=>{ const owned = st.owned.includes(k), active = st.ring===k;
    return `<div class="shopitem"><span class="av" style="--ring:${r.color}">${esc(initials(st.name))}</span><div><div style="font-weight:800">${r.name} ring</div><div class="small muted">${r.cost?`<span class="gem">${ICON.gem}${r.cost}</span>`:'Free'}</div></div>
      ${active?'<span class="pill good">Wearing</span>':owned?`<button class="btn sm" data-act="wear" data-id="${k}">Wear</button>`:`<button class="btn sm primary" data-act="buy" data-id="${k}" ${st.gems<r.cost?'disabled':''}>Buy</button>`}</div>`; }).join('');
  const mine = S.redemptions.filter(r=>r.sid===st.id);
  return `${pageHead('Rewards','Spend gems on prizes', gemsTag(st))}
    <section class="card"><div class="card-h"><h2>Prize shop</h2><span class="small muted">You have ${gemsTag(st)} · pick up prizes at your next lesson</span></div>
      <div class="store">${S.rewards.map(r=>prodCard(r,st)).join('')}</div>
      ${mine.length?`<div style="margin-top:16px">${redemptionList(st.id)}</div>`:''}</section>
    ${gemHistory(st.id,'Gem history')}
    <section class="card"><div class="card-h"><h2>Medals</h2><span class="small muted">${b.filter(x=>x.got).length} of ${b.length} earned</span></div>
      <div class="badges">${b.map(x=>`<div class="badge ${x.got?'':'locked'}">${medalSVG(x,x.got)}<span>${esc(x.name)}</span><span class="small muted" style="font-weight:600">${esc(x.desc||'')}</span></div>`).join('')||'<p class="empty">No medals yet.</p>'}</div></section>
    <section class="card"><div class="card-h"><h2>Gem shop</h2></div>
      <div class="shop">${rings}
      <div class="shopitem"><span class="av" style="--ring:var(--warn);color:var(--warn)">${ICON.flame.replace('<svg','<svg width="20" height="20"')}</span><div><div style="font-weight:800">Streak saver</div><div class="small muted">Covers one missed day · <span class="gem">${ICON.gem}30</span></div></div>
        <div class="row"><button class="btn sm primary" data-act="freeze" ${st.gems<30?'disabled':''}>Buy</button>${st.freezes?`<span class="pill accent">${st.freezes} owned</span>`:''}</div></div></div></section>`;
}

/* ============ parent ============ */
function childSwitch(p){
  if(p.kids.length<2) return '';
  return `<div class="tabbar kidtabs" role="tablist" aria-label="Choose child">${p.kids.map(k=>{ const s = user(k); return `<button role="tab" data-act="child" data-id="${k}" aria-selected="${k===UI.child}">${esc(first(s.name))}</button>`; }).join('')}</div>`;
}
function pDashboard(){
  const p = me(); if(!UI.child || !p.kids.includes(UI.child)) UI.child = p.kids[0];
  const st = user(UI.child), [label,tone] = status(st), signed = S.signoffs[signKey(st)];
  const bal = balance(p.id), [bs,bt] = famStatus(p.id);
  const billStrip = bal>0 ? `<div class="announce" style="background:${bt==='bad'?'var(--bad-soft)':'var(--warn-soft)'};align-items:center">${ICON.receipt.replace('<svg','<svg style="color:var(--'+(bt==='bad'?'bad':'warn')+')"')}<div style="flex:1">${monthName(MONTH)} tuition: <strong>${money(bal)}</strong> due${bt==='bad'?' (includes past months)':''}</div><button class="btn sm" data-act="tab" data-tab="billing">View billing</button></div>` : '';
  return `${pageHead(`${esc(first(st.name))}’s week`, `${esc(st.book)} · ${lessonLabel(st)}`, '<button class="btn primary" data-act="modal" data-id="logPractice">+ Log practice</button>')}${childSwitch(p)}${practiceAsRow(p)}${billStrip}${annBanners(p)}
    <div class="grid2">
      <section class="card"><div class="card-h"><h2>Practice so far</h2><span class="pill ${tone}">${label}</span></div>
        <div class="row" style="gap:20px">${goalRing(st)}<div class="statline" style="flex-direction:column;gap:8px"><div class="stat"><div class="v num">${streak(st)}</div><div class="k">day streak</div></div><div class="stat"><div class="v num">${lastPracticed(st)?relDay(lastPracticed(st)):'—'}</div><div class="k">last practiced</div></div></div></div>
        ${weekChart(st)}
        ${S.settings.signoff?`<div class="row" style="margin-top:12px">${signed?`<span class="pill good">You signed off this week</span><button class="btn ghost sm" data-act="unsign" data-id="${st.id}">Undo</button>`:`<button class="btn primary" data-act="sign" data-id="${st.id}">Sign off this week’s practice</button>`}</div>`:''}</section>
      ${lessonsCard(st)}
    </div>`;
}
function lessonsCard(st){
  const list = lessonsOf(st.id).slice(0,4);
  return `<section class="card"><div class="card-h"><h2>Lessons</h2>${list.length?'<button class="btn sm ghost" data-act="tab" data-tab="notes">See all</button>':''}</div>
    ${list.length?`<div class="lsnlist">${list.map((l,i)=>lessonRow(l,i===0)).join('')}</div>`:'<p class="empty">No lessons yet.</p>'}</section>`;
}
function lessonRow(l, isCur){
  const d = parseKey(l.date), n = (l.items||[]).length;
  return `<button class="lsnrow" data-act="pLesson" data-id="${l.id}"><span class="lsndate"><span class="m">${d.toLocaleDateString(undefined,{month:'short'})}</span><span class="d">${d.getDate()}</span></span>
    <span style="min-width:0"><span class="row" style="gap:6px"><strong>${d.toLocaleDateString(undefined,{weekday:'long'})}</strong>${isCur?'<span class="pill accent">Current</span>':''}</span><span class="lsnsnip">${esc(l.notes||'No notes for this lesson.')}</span><span class="small muted">${n} assignment${n===1?'':'s'}</span></span>${CHEV.replace('<svg','<svg width="18" height="18" style="color:var(--muted);flex:none"')}</button>`;
}
function pNotes(){
  const p = me(); if(!UI.child || !p.kids.includes(UI.child)) UI.child = p.kids[0]; const st = user(UI.child);
  const l = UI.pLesson && S.lessons.find(x=>x.id===UI.pLesson && x.sid===st.id);
  if(l) return lessonView(st, l);
  const list = lessonsOf(st.id);
  return `${pageHead('Lessons', esc(st.name))}${childSwitch(p)}<section class="card">${list.length?`<div class="lsnlist">${list.map((x,i)=>lessonRow(x,i===0)).join('')}</div>`:'<p class="empty">No lessons yet.</p>'}</section>`;
}
function lessonView(st, l){
  const isCur = lessonsOf(st.id)[0]===l, tab = UI.pLessonTab||'notes';
  const items = isCur ? assignFor(st.id).map(a=>({title:a.title,cat:a.cat,html:a.html,goal:a.goal,files:a.files||[]})) : (l.items||[]).map(i=>({title:i.title,cat:i.cat,html:i.html,goal:i.goal,files:i.files||[]}));
  const d = parseKey(l.date);
  const cards = items.map(it=>{ const att = (it.files||[]).length; return `<div class="acard" style="grid-template-columns:1fr"><div style="min-width:0"><div class="at">${esc(it.title)}</div>
      <div class="am"><span class="row" style="gap:4px">${CLIP}${att} attachment${att===1?'':'s'}</span><span class="dot"></span><span>${esc(it.cat||'')}</span></div>
      ${it.html?`<div class="rich" style="margin-top:6px">${cleanHTML(it.html)}</div>`:it.goal?`<div style="margin-top:6px">${esc(it.goal)}</div>`:''}
      ${att?`<div class="row small" style="margin-top:6px;gap:10px">${it.files.map(f=>f.url?`<a href="${f.url}" target="_blank" rel="noopener" style="color:var(--accent);font-weight:800">${esc(f.name)}</a>`:`<span class="muted">${esc(f.name)}</span>`).join('')}</div>`:''}</div></div>`; }).join('');
  return `<div class="lb-head"><h1><button class="iconbtn2" data-act="pLesson" data-id="" aria-label="Back to lessons">${P('<path d="M19 12H5M11 6l-6 6 6 6"/>')}</button>${d.toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'})}</h1>${isCur?'<span class="pill accent">Current lesson</span>':''}</div>
    <div class="lb-who"><div class="who">${avatar(st,'lg')}<div><h2 style="font-size:1.35rem">${esc(st.name)}</h2><div class="small muted">${esc(st.book)}</div></div></div>
      <div class="lb-tools"><div class="circ" title="Daily practice goal"><strong style="font-size:1.05rem">${Math.round(st.goal/7)}</strong><span>mins</span></div></div></div>
    <div class="tabbar" role="tablist"><button role="tab" aria-selected="${tab==='notes'}" data-act="pLessonTab" data-id="notes">Notes</button><button role="tab" aria-selected="${tab==='assign'}" data-act="pLessonTab" data-id="assign">Assignments (${items.length})</button></div>
    ${tab==='notes' ? `<section class="card"><div style="white-space:pre-wrap">${esc(l.notes||'No notes for this lesson.')}</div></section>` : `<div class="stack" style="gap:8px">${cards||'<p class="empty">No assignments for this lesson.</p>'}</div>`}`;
}

/* ============ timer ============ */
const elapsed = () => Math.floor((TIMER.acc + (TIMER.running ? Date.now()-TIMER.start : 0))/1000);
const fmtClock = s => `${pad(Math.floor(s/3600))}:${pad(Math.floor(s/60)%60)}:${pad(s%60)}`;
setInterval(()=>{ if(!TIMER.running) return; const c = $('#clock'); if(c) c.textContent = fmtClock(elapsed()); const b = $('#clockbar'); if(b) b.style.width = Math.min(elapsed()/Number(b.dataset.goal||600),1)*100+'%'; }, 250);
let wake = null;
async function keepAwake(on){ try{ if(on && navigator.wakeLock){ wake = await navigator.wakeLock.request('screen'); } else if(wake){ await wake.release(); wake=null; } }catch(e){} }

/* ============ actions ============ */
function toast(t){ const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(()=>el.hidden=true, 2600); }
function downloadFile(filename, data, mime){
  const blob = new Blob([data], {type: mime || 'text/plain'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 1500);
}
function logSession(st, min, item){
  S.sessions.push({id:uid(),sid:st.id,date:TODAY,min,item:item||null});
  const gems = Math.max(1, Math.floor(min/S.settings.minPerGem)); st.gems += gems; logGems(st.id, gems, `Practiced ${min} min`, st.id);
  if(item){ const a = S.assignments.find(x=>x.id===item); if(a && !a.done.includes(TODAY)) a.done.push(TODAY); }
  save(); toast(`Logged ${min} minute${min===1?'':'s'}. +${gems} gem${gems===1?'':'s'}`);
}
function markRead(){ const u = me(); if(!u || u.role==='teacher') return; annFor(u).forEach(a=>{ if(!a.reads.includes(u.id)) a.reads.push(u.id); }); }
document.addEventListener('click', e=>{
  const b = e.target.closest('[data-act]'); if(!b) return;
  const act = b.dataset.act, id = b.dataset.id, u = me();
  if(CONFIRM[act] && b.dataset.confirmed!=='1'){ const c = CONFIRM[act](id, b.dataset); if(c){ UI.ask = {...c, data:{...b.dataset}}; render(); return; } }
  switch(act){
    case 'askNo': UI.ask = null; break;
    case 'taxType': UI.taxType = id; if(id==='income') UI.taxCat = 'all'; if(id==='recurring') UI.taxMonth = 'all'; break;
    case 'taxClear': UI.taxType = 'all'; UI.taxMonth = 'all'; UI.taxCat = 'all'; UI.taxQ = ''; break;
    case 'gemStep': { const i = document.getElementById('gAmt'); if(i) i.value = Math.max(1, Math.min(999, (Number(i.value)||0) + Number(b.dataset.n))); return; }
    case 'gemSet': { const i = document.getElementById('gAmt'); if(i) i.value = b.dataset.n; return; }
    case 'gemWhy': { const i = document.getElementById('gWhy'); if(i){ i.value = id; i.focus(); } return; }
    case 'askBg': if(e.target!==b) return; UI.ask = null; break;
    case 'askYes': { const d = UI.ask.data; UI.ask = null; const f = document.createElement('button'); Object.entries(d).forEach(([k,v])=>f.dataset[k]=v); f.dataset.confirmed='1'; f.hidden = true; document.body.appendChild(f); f.click(); f.remove(); render(); return; }
    case 'authMode': UI.authMode = UI.authMode==='magic' ? 'password' : 'magic'; UI.authError = ''; break;
    case 'logout': UI.menu=false; TIMER = {running:false,start:0,acc:0,item:''}; enteredFor = null; UI.user = null; UI.account = null; UI.needsConsent = false; try{sessionStorage.removeItem('rosin-child')}catch(e){} S = blankState(); { const sb = getSupabase(); if (sb) sb.auth.signOut(); } break;
    case 'asChild': { const account = user(UI.account); if(!account || account.role!=='parent' || !(account.kids||[]).includes(id)) return; UI.user = id; UI.child = id; UI.tab = 'dashboard'; UI.menu = false; UI.view = null; UI.draft = null; try{sessionStorage.setItem('rosin-child', id)}catch(e){} window.scrollTo(0,0); break; }
    case 'asParent': UI.user = UI.account; UI.tab = 'dashboard'; UI.menu = false; UI.view = null; try{sessionStorage.removeItem('rosin-child')}catch(e){} window.scrollTo(0,0); break;
    case 'reset': toast('Demo reset isn’t part of the hosted studio.'); break;
    case 'backup': { if(!me() || me().role!=='teacher') return; downloadFile(`suzuki-studio-backup-${TODAY}.json`, JSON.stringify(backupPayload(S), null, 2), 'application/json'); toast('Backup downloaded. Keep this file somewhere safe.'); return; }
    case 'deleteFamily': { const pid = id; (async()=>{ try { await removeFamily(pid, S); const loaded = await loadStudio(); if(loaded.S) S = loaded.S; UI.famView = null; toast('That family’s data has been deleted.'); render(); } catch(err){ console.error(err); toast('Couldn’t delete that family. Nothing was removed.'); } })(); return; }
    case 'menu': UI.menu = !UI.menu; break;
    case 'tab': UI.pLesson = null; if(b.dataset.tab==='timer' && u && u.role==='student' && !TIMER.running && elapsed()===0){ TIMER.running = true; TIMER.start = Date.now(); keepAwake(true); }
      UI.pItem = null; UI.chartView = null; UI.famView = null; UI.addKid = false; UI.addFam = false; UI.tab = b.dataset.tab; UI.view = null; UI.menu = false; UI.assign = null; window.scrollTo(0,0); break;
    case 'child': UI.child = id; UI.chartView = null; UI.pLesson = null; break;
    case 'pLesson': UI.pLesson = id || null; UI.pLessonTab = 'notes'; if(id) UI.tab = 'notes'; window.scrollTo(0,0); break;
    case 'pLessonTab': UI.pLessonTab = id; break;
    case 'toggle': { const a = S.assignments.find(x=>x.id===id); const i = a.done.indexOf(TODAY); if(i>=0) a.done.splice(i,1); else { a.done.push(TODAY); toast('Nice work! Checked off for today.'); } save(); break; }
    case 'practice': TIMER.item = id; UI.tab = 'timer'; window.scrollTo(0,0); break;
    case 'startPractice': UI.tab = 'timer'; if(!TIMER.running){ TIMER.running = true; TIMER.start = Date.now(); keepAwake(true); } window.scrollTo(0,0); break;
    case 'libNew': UI.itemEdit = {lib:true, libId:null, i:null, title:'', cat:'Working pieces', book:'All books', html:'', files:[], video:false, tab:'details'}; break;
    case 'libEdit': { UI.libMenu = null; const l = S.library.find(x=>x.id===id); if(!l) return; UI.itemEdit = {lib:true, libId:l.id, i:null, title:l.title, cat:l.cat, book:l.book, html:l.html || (esc(l.goal||'') + (l.notes?`<p>${esc(l.notes)}</p>`:'')), files:[...(l.files||[])], video:!!l.video, tab:'details'}; break; }
    case 'start': TIMER.running = true; TIMER.start = Date.now(); keepAwake(true); break;
    case 'pause': TIMER.acc += Date.now()-TIMER.start; TIMER.running = false; keepAwake(false); break;
    case 'resetTimer': TIMER.acc = 0; TIMER.running = false; break;
    case 'finish': { const s = elapsed(); TIMER.running=false; keepAwake(false); metroSet(false); UI.pItem = null; UI.tab = 'dashboard';
      if(s<5){ TIMER.acc = 0; toast('Practice cancelled'); break; }
      logSession(u, Math.max(1, Math.ceil(s/60)), TIMER.item); TIMER.acc = 0; break; }
    case 'pNotes': UI.modal = {kind:'notes'}; break;
    case 'pTab': UI.pTab = id; break;
    case 'metroToggle': metroSet(!METRO.on); break;
    case 'metroStep': METRO.bpm = Math.max(40, Math.min(208, METRO.bpm + Number(id))); if(METRO.on) metroSet(true); break;
    case 'buy': { const r = RINGS[id]; if(u.gems>=r.cost){ u.gems -= r.cost; u.owned.push(id); u.ring = id; save(); toast(`${r.name} ring unlocked`); } break; }
    case 'wear': u.ring = id; save(); break;
    case 'freeze': if(u.gems>=30){ u.gems -= 30; u.freezes = (u.freezes||0)+1; save(); toast('Streak saver added'); } break;
    case 'redeem': { const r = S.rewards.find(x=>x.id===id); if(u.gems>=r.cost){ u.gems -= r.cost; S.redemptions.push({id:uid(),sid:u.id,reward:id,date:TODAY,status:'pending'}); logGems(u.id,-r.cost,`Bought: ${r.name}`,u.id); save(); toast(`Got it! Pick up “${r.name}” at your next lesson.`); } break; }
    case 'handOut': S.redemptions.find(r=>r.id===id).status = 'given'; save(); toast('Marked as handed out'); break;
    case 'rmReward': S.rewards = S.rewards.filter(r=>r.id!==id); save(); break;
    case 'claim': { const c = S.challenges.find(x=>x.id===id); if(!c.claimed.includes(u.id) && chalProgress(c,u)>=c.target){ c.claimed.push(u.id); u.gems += c.gems; logGems(u.id,c.gems,`Challenge: ${c.title}`,u.id); save(); toast(`Challenge complete! +${c.gems} gems`); } break; }
    case 'rmChal': S.challenges = S.challenges.filter(c=>c.id!==id); save(); toast('Challenge deleted'); break;
    case 'like': { const p = S.posts.find(x=>x.id===id); const i = p.likes.indexOf(u.id); if(i>=0) p.likes.splice(i,1); else p.likes.push(u.id); save(); break; }
    case 'sign': S.signoffs[signKey(user(id))] = true; save(); toast('Signed off. Your teacher will see it.'); break;
    case 'unsign': delete S.signoffs[signKey(user(id))]; save(); break;
    case 'open': if(UI.tab!=='students') UI.back = UI.tab; UI.tab = 'students'; UI.view = id; UI.stTab = 'lessons'; UI.draft = null; window.scrollTo(0,0); break;
    case 'stTab': UI.stTab = id; UI.chartView = null; break;
    case 'chartView': if(!id) return; UI.chartView = id; break;
    case 'setProg': { const sid = b.dataset.sid, k = Number(b.dataset.s); (S.progress[sid] ||= {}); const cur = S.progress[sid][id];
      if(cur && cur.s===k) delete S.progress[sid][id]; else S.progress[sid][id] = {s:k,d:TODAY}; save(); break; }
    case 'setChart': user(b.dataset.sid).chart = id; save(); toast('Current chart updated'); break;
    case 'editChart': UI.editChart = id; break;
    case 'openChart': UI.back='charts'; UI.tab='students'; UI.view = id; UI.stTab = 'chart'; UI.chartView = b.dataset.chart; UI.draft=null; window.scrollTo(0,0); break;
    case 'rmChartItem': S.charts.forEach(c=>c.sections.forEach(sec=>sec.items = sec.items.filter(i=>i.id!==id))); save(); break;
    case 'rmSection': S.charts.forEach(c=>c.sections = c.sections.filter(sec=>sec.id!==id)); save(); toast('Section deleted'); break;
    case 'newLesson': { const st = user(id); UI.stTab = 'lessons'; UI.draft = {sid:id, date:TODAY, notes:'', tab:'notes', mins:Math.round(st.goal/7), items:assignFor(id).map(a=>({cat:a.cat,title:a.title,goal:a.goal,html:a.html,files:a.files,notes:a.notes,keep:true}))}; window.scrollTo(0,0); break; }
    case 'cancelLesson': UI.draft = null; UI.itemEdit = null; break;
    case 'draftTab': UI.draft.tab = id; break;
    case 'draftEmail': UI.draft.email = !UI.draft.email; break;
    case 'confirmDel': UI.draft.confirmDel = !UI.draft.confirmDel; break;
    case 'confirmBg': if(e.target!==b) return; UI.draft.confirmDel = false; break;
    case 'discardLesson': { const d = UI.draft; if(d.editId){ const st = user(d.sid), wasLatest = lessonsOf(st.id)[0].id===d.editId; S.lessons = S.lessons.filter(l=>l.id!==d.editId);
        if(wasLatest){ const prev = lessonsOf(st.id)[0]; assignFor(st.id).forEach(a=>S.sessions.forEach(x=>{ if(x.item===a.id) x.itemTitle = a.title; })); S.assignments = S.assignments.filter(a=>a.sid!==st.id);
          if(prev) prev.items.forEach(i=>S.assignments.push({id:uid(),sid:st.id,cat:i.cat,title:i.title,goal:i.goal,notes:'',done:[],lessonId:prev.id})); }
        save(); toast('Lesson deleted'); } UI.draft = null; break; }
    case 'rmDraftItem': UI.draft.items.splice(Number(b.dataset.i),1); UI.draft.editIdx = null; break;
    case 'editItem': { const i = Number(b.dataset.i), it = UI.draft.items[i]; UI.itemEdit = {i, title:it.title, cat:it.cat||'Working pieces', html:it.html || esc(it.goal||''), files:[...(it.files||[])], video:!!it.video, toLib:false, tab:'details'}; break; }
    case 'itemNew': UI.itemEdit = {i:null, title:'', cat:'Working pieces', html:'', files:[], video:false, toLib:false, tab:'details'}; UI.draft.add = null; break;
    case 'ieTab': syncEditor(); UI.itemEdit.tab = id; break;
    case 'rmItemFile': syncEditor(); UI.itemEdit.files.splice(Number(b.dataset.i),1); break;
    case 'rmItemVideo': syncEditor(); UI.itemEdit.video = false; break;
    case 'sheetBg': if(e.target!==b) return; UI.itemEdit = null; break;
    case 'itemCancel': UI.itemEdit = null; break;
    case 'itemSave': { syncEditor(); const ed = UI.itemEdit, html = cleanHTML(ed.html), title = ed.title.trim();
      if(!title){ toast('Give the assignment a name'); return; }
      const goal = plainText(html).slice(0,140) || '';
      if(ed.lib){ const hasVid = !!(ed.video || (ed.files||[]).some(f=>(f.type||'').startsWith('video')));
        if(ed.libId){ const l = S.library.find(x=>x.id===ed.libId); if(l) Object.assign(l,{title,cat:ed.cat,book:ed.book,html,goal,notes:'',files:ed.files,video:hasVid}); }
        else S.library.unshift({id:uid(),book:ed.book,cat:ed.cat,title,goal,html,notes:'',files:ed.files,video:hasVid});
        UI.itemEdit = null; save(); toast(ed.libId?'Library item saved':'Added to your library'); break; }
      const it = ed.i===null ? {keep:true,isNew:true} : UI.draft.items[ed.i];
      Object.assign(it, {title, cat:ed.cat, html, goal, files:ed.files, video:ed.video});
      if(ed.i===null) UI.draft.items.push(it);
      if(ed.toLib) S.library.unshift({id:uid(),book:user(UI.draft.sid).book,cat:it.cat,title,goal,html,notes:'',video:!!(ed.video||(ed.files||[]).some(f=>(f.type||'').startsWith('video')))});
      UI.itemEdit = null; save(); toast(ed.toLib?'Saved and added to your library':'Assignment saved'); break; }
    case 'draftAdd': UI.draft.add = UI.draft.add===id ? null : (id||null); break;
    case 'draftLib': { const l = S.library.find(x=>x.id===id); if(!l||!UI.draft) return; UI.draft.items.push({cat:l.cat,title:l.title,goal:l.goal,html:l.html||'',files:[...(l.files||[])],notes:l.notes,keep:true,isNew:true,video:l.video}); toast(`Attached ${l.title}`); break; }
    case 'editLesson': { const l = S.lessons.find(x=>x.id===id), latest = lessonsOf(l.sid)[0]===l;
      const items = latest ? assignFor(l.sid).map(a=>({cat:a.cat,title:a.title,goal:a.goal,html:a.html,files:a.files,notes:a.notes,keep:true})) : l.items.map(i=>({...i,keep:true}));
      UI.draft = {sid:l.sid, editId:l.id, date:l.date, notes:l.notes||'', tab:'notes', mins:Math.round(user(l.sid).goal/7), items}; UI.stTab='lessons'; window.scrollTo(0,0); break; }
    case 'saveLesson': { const d = UI.draft, st = user(d.sid), keep = d.items.filter(i=>i.keep);
      if(!d.notes.trim() && !keep.length){ toast('Add notes or at least one practice item'); return; }
      if(d.editId){ const l = S.lessons.find(x=>x.id===d.editId), latest = lessonsOf(st.id)[0]===l;
        l.date = d.date||l.date; l.notes = d.notes.trim(); l.items = keep.map(i=>({cat:i.cat,title:i.title,goal:i.goal}));
        if(latest){ const old = assignFor(st.id), next = keep.map(i=>{ const a = old.find(o=>o.title===i.title); return a ? Object.assign(a,{cat:i.cat,goal:i.goal,html:i.html||'',files:i.files||[]}) : {id:uid(),sid:st.id,cat:i.cat,title:i.title,goal:i.goal,html:i.html||'',files:i.files||[],notes:i.notes||'',done:[],lessonId:l.id}; });
          old.filter(o=>!next.includes(o)).forEach(a=>S.sessions.forEach(x=>{ if(x.item===a.id) x.itemTitle = a.title; }));
          S.assignments = S.assignments.filter(a=>a.sid!==st.id).concat(next); }
        if(d.mins) st.goal = Math.max(10, Math.round(d.mins)*7); UI.draft = null; save(); toast('Lesson updated'); break; }
      const lid = uid();
      assignFor(st.id).forEach(a=>S.sessions.forEach(x=>{ if(x.item===a.id) x.itemTitle = a.title; }));
      S.assignments = S.assignments.filter(a=>a.sid!==st.id);
      keep.forEach(i=>S.assignments.push({id:uid(),sid:st.id,cat:i.cat,title:i.title,goal:i.goal,html:i.html||'',files:i.files||[],notes:i.notes||'',done:[],lessonId:lid}));
      S.lessons.push({id:lid,sid:st.id,date:d.date||TODAY,notes:d.notes.trim(),items:keep.map(i=>({cat:i.cat,title:i.title,goal:i.goal}))});
      if(d.mins) st.goal = Math.max(10, Math.round(d.mins)*7);
      UI.draft = null; save(); toast(d.email ? `Lesson published. ${first(user(st.parent).name)} will get it by email once the app is hosted.` : `Lesson published to ${first(st.name)}.`); break; }
    case 'back': UI.view = null; UI.draft = null; UI.tab = UI.back || 'dashboard'; window.scrollTo(0,0); break;
    case 'schedView': UI.schedView = id; UI.selSlot = null; break;
    case 'calMonth': UI.calMonth = id==='0' ? 0 : (UI.calMonth||0) + Number(id); UI.calSel = null; break;
    case 'calSel': UI.calSel = UI.calSel===id ? null : id; break;
    case 'addEvent': UI.modal = {kind:'event', ref:id||TODAY}; break;
    case 'rmEvent': { const ev = S.events.find(e=>e.id===id); removeEventCharge(id); S.events = S.events.filter(e=>e.id!==id); save(); toast(Number(ev.fee)>0?'Event deleted and its charges removed from bills':'Event deleted'); break; }
    case 'schedWeek': UI.schedWeek = id==='0' ? 0 : (UI.schedWeek||0) + Number(id); break;
    case 'schedDay': UI.schedDay = Number(id); break;
    case 'selSlot': UI.selSlot = UI.selSlot===id ? null : id; break;
    case 'toggleSignup': S.schedule.open = !S.schedule.open; save(); toast(S.schedule.open?'Sign-ups are open. Parents can choose times.':'Sign-ups closed. The roster is now read-only for families.'); break;
    case 'book': { if(!S.schedule.open) return; const sl = S.schedule.slots.find(x=>x.id===id); const sid = b.dataset.sid; if(sl.sid || sl.booked) { toast('Someone just took that time'); break; }
      S.schedule.slots.forEach(x=>{ if(x.sid===sid) x.sid=null; }); sl.sid = sid; user(sid).lessonDay = sl.day; UI.selSlot = null; save(); toast(`${first(user(sid).name)} is set for ${DOW[sl.day]}s at ${fmtTime(toMin(sl.start))}`); break; }
    case 'unbook': { if(!S.schedule.open) return; const sl = S.schedule.slots.find(x=>x.id===id); sl.sid = null; UI.selSlot = null; save(); toast('Lesson time released'); break; }
    case 'rmSlot': S.schedule.slots = S.schedule.slots.filter(x=>x.id!==id); if(UI.selSlot===id) UI.selSlot=null; save(); break;
    case 'clearSchedule': S.schedule.slots.forEach(x=>x.sid=null); save(); toast('All bookings cleared'); break;
    case 'billTab': UI.billTab = id; break;
    case 'taxYear': UI.taxYear = id; break;
    case 'rmExp': S.expenses = S.expenses.filter(x=>x.id!==id); save(); toast('Expense deleted'); break;
    case 'stopRec': { const r = S.recurring.find(x=>x.id===id); if(r) r.end = TODAY; save(); toast('Recurring expense stopped. Past charges are kept.'); break; }
    case 'calIcs': { downloadFile('suzuki-lessons.ics', buildICS(u), 'text/calendar'); toast('Calendar file saved. Open it to add your lessons.'); return; }
    case 'taxCsv': { const y = id, q = v => `"${String(v).replace(/"/g,'""')}"`, rows = [['Type','Date','Description','Category','Amount']];
      S.payments.filter(p=>p.date.startsWith(y)).sort((a,c)=>a.date.localeCompare(c.date)).forEach(p=>rows.push(['Income',p.date,`${(user(p.pid)||{name:'Family'}).name} · ${p.method}${p.note?' · '+p.note:''}`,'Lesson income',Number(p.amount).toFixed(2)]));
      expensesFor(y).reverse().forEach(x=>rows.push(['Expense',x.date,x.desc,x.cat,(-Number(x.amount)).toFixed(2)]));
      const csv = rows.map(r=>r.map(q).join(',')).join('\n');
      downloadFile(`suzuki-${y}-income-expenses.csv`, csv, 'text/csv'); toast('Saved'); return; }
    case 'billMonth': UI.billMonth = id; UI.billFam = null; break;
    case 'payOpen': UI.modal = {kind:'pay'}; break;
    case 'billFam': UI.billFam = UI.billFam===id ? null : id; break;
    case 'rmPay': S.payments = S.payments.filter(x=>x.id!==id); save(); toast('Payment removed'); break;
    case 'rmLine': { const iv = S.invoices.find(x=>x.id===id); iv.lines = iv.lines.filter(l=>l.id!==b.dataset.line); save(); break; }
    case 'refreshInv': { const iv = invFor(id,MONTH); if(iv){ iv.lines = [...tuitionLines(id), ...iv.lines.filter(l=>l.kind==='extra')]; } save(); toast('Bill updated from current rates'); break; }
    case 'copyReminder': { const p = user(id), m = UI.billMonth||MONTH, kids = famKids(id).map(k=>first(k.name));
      const txt = `Hi ${first(p.name)}, a quick reminder that ${monthName(m)} tuition for ${kids.join(' and ')} is ${money(invTotal(invFor(id,m)))}. Your current balance is ${money(Math.max(balance(id),0))}. You're welcome to pay at your next lesson. Thank you! ${first(teacher().name)}`;
      try{ navigator.clipboard.writeText(txt).then(()=>toast('Reminder copied. Paste it into a text or email.'),()=>toast('Copying isn’t allowed here')); }catch(err){ toast('Copying isn’t allowed here'); } return; }
    case 'rmAssign': S.assignments = S.assignments.filter(a=>a.id!==id); save(); toast('Assignment removed'); break;
    case 'thread': UI.thread = id; break;
    case 'rmMember': { const g = S.groups.find(x=>x.id===id); g.members = g.members.filter(m=>m!==b.dataset.sid); save(); break; }
    case 'rmGroup': S.groups = S.groups.filter(g=>g.id!==id); save(); toast('Group deleted'); break;
    case 'libCat': UI.libCat = id; break;
    case 'libAssign': UI.assign = [id]; UI.libMenu = null; break;
    case 'libAssignMany': UI.assign = (UI.libSel||[]).slice(); break;
    case 'libAssignBg': if(e.target!==b) return; UI.assign = null; break;
    case 'libTab': UI.libTab = id; UI.libSel = null; UI.libMenu = null; break;
    case 'libFilters': UI.libFilters = !UI.libFilters; break;
    case 'libClear': UI.libBook = 'All'; UI.libCat = 'All'; break;
    case 'libSelect': UI.libSel = UI.libSel ? null : []; UI.libMenu = null; break;
    case 'libToggle': { const i = UI.libSel.indexOf(id); if(i>=0) UI.libSel.splice(i,1); else UI.libSel.push(id); break; }
    case 'libMenu': UI.libMenu = UI.libMenu===id ? null : id; break;
    case 'libMenuClose': UI.libMenu = null; break;
    case 'libDup': { const l = S.library.find(x=>x.id===id); if(!l) return; const c = JSON.parse(JSON.stringify(l)); c.id = uid(); c.title = l.title+' (copy)'; S.library.splice(S.library.indexOf(l)+1,0,c); UI.libMenu = null; save(); toast('Duplicated'); break; }
    case 'rmLibMany': { const ids = UI.libSel||[]; S.library = S.library.filter(l=>!ids.includes(l.id)); UI.libSel = null; save(); toast(`Deleted ${ids.length} item${ids.length>1?'s':''}`); break; }
    case 'cancelAssign': UI.assign = null; break;
    case 'pickGroup': { const g = S.groups.find(x=>x.id===id); g.members.forEach(m=>{ const cb = document.getElementById('la-'+m); if(cb) cb.checked = true; }); return; }
    case 'rmLib': S.library = S.library.filter(l=>l.id!==id); UI.itemEdit = null; UI.libMenu = null; save(); toast('Removed from library'); break;
    case 'lbRange': UI.lbRange = Number(id); break;
    case 'pinAnn': { const a = S.announcements.find(x=>x.id===id); a.pinned = !a.pinned; save(); break; }
    case 'rmMedal': S.medals = (S.medals||[]).filter(x=>x.id!==id); Object.values(S.medalAwards||{}).forEach(l=>{ for(let i=l.length-1;i>=0;i--) if(l[i].mid===id) l.splice(i,1); }); save(); toast('Medal deleted'); break;
    case 'rmAnn': S.announcements = S.announcements.filter(a=>a.id!==id); save(); toast('Announcement deleted'); break;
    case 'copyCode': { const code = S.settings.joinCode; const done = () => toast('Join code copied');
      try{ navigator.clipboard.writeText(code).then(done,()=>{ selectCode(); toast('Press Ctrl+C or Cmd+C to copy'); }); }catch(err){ selectCode(); } return; }
    case 'newCode': S.settings.joinCode = 'LANC-' + Math.floor(1000+Math.random()*9000); save(); toast('New join code made. The old one stops working.'); break;
    case 'resend': { const p = user(id); if(!p || !p.email || p.email==='—'){ toast('Add an email address first.'); return; } sendInvite(p.id, p.email).then(r=>toast(r.ok?`Invite resent to ${p.email}`:'The invite email did not send. Check the address, then try again.')); return; }
    case 'famView': UI.famView = id || null; UI.famTab = 'info'; window.scrollTo(0,0); break;
    case 'famTab': UI.famTab = id; break;
    case 'famBill': UI.tab = 'families'; UI.famView = id; UI.famTab = 'billing'; UI.view = null; window.scrollTo(0,0); break;
    case 'addFam': UI.modal = {kind:'addFam'}; break;
    case 'addKid': UI.modal = {kind:'addKid', ref:UI.famView}; break;
    case 'modal': UI.modal = {kind:id, ref:b.dataset.ref||null, month:b.dataset.month||MONTH}; break;
    case 'closeModal': if(UI.modal || UI.selSlot){ UI.modal = null; UI.selSlot = null; } else { UI.pItem = null; UI.pTab = null; } break;
    case 'pItem': UI.pItem = id; break;
    case 'pDone': { const a = S.assignments.find(x=>x.id===id); if(!a) break; const i = a.done.indexOf(TODAY); if(i>=0) a.done.splice(i,1); else { a.done.push(TODAY); toast('Nice work! Checked off for today.'); } UI.pItem = null; UI.pTab = null; save(); break; }
    case 'modalBg': if(e.target!==b) return; if(UI.modal || UI.selSlot){ UI.modal = null; UI.selSlot = null; } else { UI.pItem = null; UI.pTab = null; } break;
    case 'dashWeek': UI.dashWeek = id==='0' ? 0 : (UI.dashWeek||0) + Number(id); break;
    case 'addTime': { const d = Number(id), last = S.schedule.slots.filter(x=>x.day===d).sort((a,c)=>a.start.localeCompare(c.start)).pop(), mins = last ? toMin(last.start)+last.len : 15*60+30;
      UI.modal = {kind:'slots', ref:d, from:`${pad(Math.floor(mins/60))}:${pad(mins%60)}`, len:last?last.len:30}; break; }
    case 'archive': user(id).archived = true; save(); toast(`${first(user(id).name)} archived`); break;
    case 'restore': user(id).archived = false; save(); toast(`${first(user(id).name)} restored`); break;
    default: return;
  }
  render();
});
document.addEventListener('keydown', e=>{ if(e.key!=='Escape') return;
  if(UI.itemEdit){ UI.itemEdit = null; render(); return; }
  if(UI.draft && UI.draft.add){ UI.draft.add = null; render(); return; }
  if(UI.modal || UI.selSlot){ UI.modal = null; UI.selSlot = null; render(); return; }
  if(UI.pItem){ UI.pItem = null; UI.pTab = null; render(); } });
function selectCode(){ const el = document.getElementById('joinCode'); if(!el) return; const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
function syncEditor(){ const b = document.getElementById('ieBody'); if(b && UI.itemEdit) UI.itemEdit.html = b.innerHTML; const t = document.getElementById('ieTitle'); if(t && UI.itemEdit) UI.itemEdit.title = t.value; }
let SAVED_RANGE = null;
function rerenderSheet(){ syncEditor(); render(); }
document.addEventListener('mousedown', e=>{
  const t = e.target.closest && e.target.closest('[data-cmd]'); if(!t) return;
  const cmd = t.dataset.cmd, val = t.dataset.val, body = document.getElementById('ieBody'); if(!body) return;
  if(cmd==='applyLink') return;
  e.preventDefault();
  const sel = getSelection(); if(sel.rangeCount && body.contains(sel.anchorNode)) SAVED_RANGE = sel.getRangeAt(0).cloneRange();
  if(cmd==='color'){ UI.itemEdit.colors = !UI.itemEdit.colors; UI.itemEdit.linkBar = false; rerenderSheet(); restoreRange(); return; }
  if(cmd==='link'){ UI.itemEdit.linkBar = !UI.itemEdit.linkBar; UI.itemEdit.colors = false; rerenderSheet(); const i = document.getElementById('linkUrl'); if(i) i.focus(); return; }
  body.focus(); restoreRange();
  try{ document.execCommand('styleWithCSS', false, false); }catch(err){}
  if(cmd==='formatBlock') document.execCommand('formatBlock', false, val==='P'?'<p>':'<'+val.toLowerCase()+'>');
  else if(cmd==='foreColor'){ document.execCommand('foreColor', false, val); UI.itemEdit.colors = false; UI.itemEdit.html = body.innerHTML; rerenderSheet(); return; }
  else document.execCommand(cmd, false, null);
  UI.itemEdit.html = body.innerHTML;
});
function restoreRange(){ const body = document.getElementById('ieBody'); if(!SAVED_RANGE || !body) return; body.focus(); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(SAVED_RANGE); }
document.addEventListener('click', e=>{
  const t = e.target.closest && e.target.closest('[data-cmd="applyLink"]'); if(!t) return;
  const url = (document.getElementById('linkUrl')||{}).value||''; const full = /^https?:\/\//i.test(url) ? url : (url ? 'https://'+url : '');
  if(!full){ toast('Paste a link first'); return; }
  restoreRange(); const sel = getSelection();
  if(sel.isCollapsed) document.execCommand('insertHTML', false, `<a href="${esc(full)}">${esc(full)}</a>`); else document.execCommand('createLink', false, full);
  UI.itemEdit.linkBar = false; rerenderSheet();
});
document.addEventListener('keydown', e=>{ if(e.key==='Escape' && UI.ask){ UI.ask = null; render(); } });
let DRAG = null;
document.addEventListener('dragstart', e=>{ const c = e.target.closest && e.target.closest('[data-drag]'); if(!c) return; DRAG = Number(c.dataset.drag); try{ e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain',String(DRAG)); }catch(err){} });
document.addEventListener('dragover', e=>{ const c = e.target.closest && e.target.closest('[data-drag]'); if(!c || DRAG===null) return; e.preventDefault(); document.querySelectorAll('.drag-over').forEach(x=>x.classList.remove('drag-over')); c.classList.add('drag-over'); });
document.addEventListener('drop', e=>{ const c = e.target.closest && e.target.closest('[data-drag]'); if(!c || DRAG===null || !UI.draft) return; e.preventDefault(); const to = Number(c.dataset.drag); const [it] = UI.draft.items.splice(DRAG,1); UI.draft.items.splice(to,0,it); DRAG = null; render(); });
document.addEventListener('dragend', ()=>{ DRAG = null; document.querySelectorAll('.drag-over').forEach(x=>x.classList.remove('drag-over')); });
document.addEventListener('change', e=>{
  if(e.target.id==='ieFiles' && UI.itemEdit){ syncEditor(); const picked=[...e.target.files]; if(picked.some(f=>f.size>ATTACHMENT_MAX)){ toast('Attachments need to be 8 MB or smaller.'); return; } picked.forEach(f=>UI.itemEdit.files.push({name:f.name,type:f.type,url:URL.createObjectURL(f)})); render(); return; }
  if(e.target.dataset.ie==='cat' && UI.itemEdit){ UI.itemEdit.cat = e.target.value; return; }
  if(e.target.id==='exRecur'){ const w = document.getElementById('exFreqWrap'); if(w) w.hidden = !e.target.checked; return; }
  if(e.target.dataset.ie==='book' && UI.itemEdit){ UI.itemEdit.book = e.target.value; return; }
  if(e.target.dataset.rewardimg){ const r = S.rewards.find(x=>x.id===e.target.dataset.rewardimg), file = e.target.files[0]; if(r && file) imgToData(file, url=>{ r.img = url; save(); render(); toast('Picture saved'); }); return; }
  if(e.target.dataset.ie==='toLib' && UI.itemEdit){ UI.itemEdit.toLib = e.target.checked; return; }
  const c = e.target.dataset.change;
  if(e.target.dataset.draft==='keep' && UI.draft){ UI.draft.items[+e.target.dataset.i].keep = e.target.checked; render(); return; }
  if(e.target.dataset.draft==='date' && UI.draft){ UI.draft.date = e.target.value; return; }
  if(e.target.dataset.draft==='libAll' && UI.draft){ UI.draft.libAll = e.target.checked; render(); return; }
  if(c==='timerItem') TIMER.item = e.target.value;
  if(c==='libBook'){ UI.libBook = e.target.value; render(); }
  if(c==='libPick'){ const i = UI.libSel.indexOf(e.target.dataset.id); if(e.target.checked && i<0) UI.libSel.push(e.target.dataset.id); if(!e.target.checked && i>=0) UI.libSel.splice(i,1); render(); return; }
  if(c==='libAll'){ const q=(UI.libQ||'').toLowerCase(); UI.libSel = e.target.checked ? S.library.filter(l=>(UI.libBook==='All'||l.book===UI.libBook)&&(UI.libCat==='All'||l.cat===UI.libCat)&&(!q||l.title.toLowerCase().includes(q))).map(l=>l.id) : []; render(); return; }
  if(c==='taxYear'){ UI.taxYear = e.target.value; UI.taxMonth = 'all'; render(); return; }
  if(c==='taxMonth'){ UI.taxMonth = e.target.value; render(); return; }
  if(c==='taxCat'){ UI.taxCat = e.target.value; render(); return; }
  if(c==='medalPrev'){ medalPreview(); return; }
  if(c==='editChart'){ UI.editChart = e.target.value; render(); return; }
  if(c==='payFam'){ if(UI.modal) UI.modal.ref = e.target.value; render(); return; }
  if(c==='plKid'){ if(UI.modal) UI.modal.ref = e.target.value; render(); return; }
  if(c==='showSun'){ UI.showSun = e.target.checked; render(); }
  if(c==='slotAssign'){ const sl = S.schedule.slots.find(x=>x.id===e.target.dataset.id); const sid = e.target.value || null;
    if(sid) S.schedule.slots.forEach(x=>{ if(x.sid===sid) x.sid=null; });
    sl.sid = sid; if(sid) user(sid).lessonDay = sl.day; UI.selSlot = null; save(); render(); if(sid) toast(`${first(user(sid).name)} moved to ${DOW[sl.day]} ${fmtTime(toMin(sl.start))}`); }
});
function medalPreview(){ const pv = document.getElementById('medalPrev'); if(!pv) return; pv.innerHTML = medalSVG({ch:(document.getElementById('mdCh').value||document.getElementById('mdName').value.slice(0,1)||'★'),color:document.getElementById('mdColor').value},true,72); }
document.addEventListener('input', e=>{
  if(e.target.dataset.input==='medalPrev' || e.target.id==='mdName'){ medalPreview(); return; }
  if(e.target.dataset.ie==='title' && UI.itemEdit){ UI.itemEdit.title = e.target.value; return; }
  if(e.target.id==='ieBody' && UI.itemEdit){ UI.itemEdit.html = e.target.innerHTML; return; }
  const dr = e.target.dataset.draft;
  if(dr && UI.draft){ if(dr==='libQ'){ UI.draft.libQ = e.target.value; const pos = e.target.selectionStart; render(); const el = document.getElementById('dLibQ'); if(el){ el.focus(); el.setSelectionRange(pos,pos); } return; }
    if(dr==='notes') UI.draft.notes = e.target.value; else if(dr==='date') UI.draft.date = e.target.value; else if(dr==='goal') UI.draft.items[+e.target.dataset.i].goal = e.target.value; else if(dr==='title') UI.draft.items[+e.target.dataset.i].title = e.target.value; else if(dr==='mins') UI.draft.mins = Number(e.target.value)||0; return; }
  if(e.target.id==='metroBpm'){ METRO.bpm = Number(e.target.value); const v = document.getElementById('metroVal'); if(v) v.textContent = METRO.bpm; if(METRO.on) metroSet(true); return; }
  if(e.target.dataset.input==='taxQ'){ UI.taxQ = e.target.value; const pos = e.target.selectionStart; render(); const el = document.getElementById('taxQ'); if(el){ el.focus(); el.setSelectionRange(pos,pos); } return; }
  if(e.target.dataset.input==='libQ'){ UI.libQ = e.target.value; const pos = e.target.selectionStart; render(); const el = document.getElementById('libQ'); if(el){ el.focus(); el.setSelectionRange(pos,pos); } }
});
document.addEventListener('submit', e=>{
  const f = e.target.closest('[data-form]'); if(!f) return; e.preventDefault();
  const kind = f.dataset.form, id = f.dataset.id, fd = new FormData(f), u = me();
  const str = k => String(fd.get(k)||'').trim();
  switch(kind){
    case 'signIn': {
      const email = str('email'), password = String(fd.get('password')||'');
      UI.authError = '';
      const sb = getSupabase();
      if(!sb){ UI.configError = true; break; }
      if(UI.authMode==='magic'){
        sb.auth.signInWithOtp({email, options:{emailRedirectTo:location.origin+'/'}}).then(({error})=>{ UI.authError = error?error.message:''; toast(error?error.message:'Check your email for a sign-in link.'); render(); });
        return;
      }
      sb.auth.signInWithPassword({email, password}).then(({error})=>{ if(error){ UI.authError = error.message; UI.booting = false; render(); return; } return enterSession(); });
      return;
    }
    case 'consent': {
      if(!fd.get('agree')){ toast('Please check the box to continue.'); return; }
      const sb = getSupabase();
      sb.from('users').update({consent_at:new Date().toISOString()}).eq('id', UI.account).then(({error})=>{
        if(error){ toast('Couldn’t save that. Please try again.'); return; }
        UI.needsConsent = false; return enterSession(true);
      });
      return;
    }
    case 'gems': { const st = user(id), n = Math.max(1, Math.floor(Number(fd.get('amount'))||0)), dir = (e.submitter && e.submitter.value) || 'give', why = str('reason');
      if(dir==='give'){ st.gems += n; logGems(id, n, why||'Bonus from your teacher', u.id); toast(`Gave ${n} gems to ${first(st.name)}`); }
      else { const t = Math.min(n, st.gems); if(!t){ toast(`${first(st.name)} has no gems to take`); return; } st.gems -= t; logGems(id, -t, why||'Taken by your teacher', u.id); toast(`Took ${t} gems from ${first(st.name)}`); }
      save(); break; }
    case 'genSlots': { const day = Number(fd.get('day')), len = Number(fd.get('len')); let a = toMin(fd.get('from')); const z = a + len*Math.max(1, Math.min(20, Number(fd.get('count'))||1)); let n = 0;
      while(a+len<=z){ const st = `${pad(Math.floor(a/60))}:${pad(a%60)}`; if(!S.schedule.slots.some(x=>x.day===day && x.start===st)){ S.schedule.slots.push({id:uid(),day,start:st,len,sid:null}); n++; } a += len; }
      save(); toast(n?`Added ${n} lesson time${n>1?'s':''} on ${DOW[day]}`:'Those times already exist'); break; }
    case 'newExpense': { const amt = Math.round(Number(fd.get('amount'))*100)/100; if(!(amt>0)) return; const rep = fd.get('recur') ? (fd.get('freq')||'monthly') : '', base = {id:uid(),desc:str('desc'),cat:fd.get('cat'),amount:amt};
      if(rep){ (S.recurring ||= []).push({...base,freq:rep,start:fd.get('date')||TODAY,end:null}); toast(`Recurring expense added (${rep==='yearly'?'every year':'every month'})`); }
      else { (S.expenses ||= []).push({...base,date:fd.get('date')||TODAY}); toast(`Expense of ${money(amt)} added`); }
      UI.billTab = 'taxes'; save(); break; }
    case 'schedSettings': S.schedule.term = str('term')||S.schedule.term; save(); toast('Saved'); break;
    case 'payment': { const amt = Math.round(Number(fd.get('amount'))*100)/100; if(!(amt>0)) return; S.payments.push({id:uid(),pid:id,date:fd.get('date')||TODAY,amount:amt,method:fd.get('method'),note:str('note')}); UI.billFam = null; UI.payOpen = false; UI.payAny = null; save(); toast(`Recorded ${money(amt)} ${String(fd.get('method')).toLowerCase()} from ${user(id).name}`); break; }
    case 'charge': { const m = f.dataset.month; let iv = invFor(id,m); if(!iv){ iv = {id:uid(),pid:id,month:m,lines:[]}; S.invoices.push(iv); }
      let amt = Math.round(Math.abs(Number(fd.get('amount')))*100)/100; if(!amt) return; if(fd.get('kind')==='credit') amt = -amt; iv.lines.push({id:uid(),label:str('label'),amount:amt,kind:'extra'}); save(); toast(amt<0?'Credit added':'Charge added'); break; }
    case 'rates': students().forEach(st=>{ const v = fd.get('rate-'+st.id); if(v!==null && v!=='') st.rate = Math.max(0,Number(v)); }); save(); toast('Tuition rates saved'); break;
    case 'draftLib': { const l = S.library.find(x=>x.id===fd.get('item')); if(!l||!UI.draft) return; UI.draft.items.push({cat:l.cat,title:l.title,goal:l.goal,notes:l.notes,keep:true,isNew:true}); break; }
    case 'draftNew': { if(!UI.draft) return; const it = {cat:fd.get('cat'),title:str('title'),goal:str('goal'),notes:'',keep:true,isNew:true,files:[...f.querySelector('[name=files]').files].map(x=>({name:x.name,type:x.type,url:URL.createObjectURL(x)}))}; UI.draft.items.push(it); UI.draft.add = null;
      if(fd.get('toLib')) S.library.unshift({id:uid(),book:user(UI.draft.sid).book,cat:it.cat,title:it.title,goal:it.goal,notes:it.notes,video:false}); save(); break; }
    case 'addChartItem': { const sec = S.charts.flatMap(c=>c.sections).find(x=>x.id===id); sec.items.push({id:uid(),title:str('title')}); save(); break; }
    case 'addSection': { const c = chartById(UI.editChart) || S.charts[0]; c.sections.push({id:uid(),title:str('title'),items:[]}); save(); break; }
    case 'newChart': { const c = {id:uid(),name:str('name'),book:fd.get('book'),src:'Your chart',sections:[{id:uid(),title:'Skills',items:[]}]}; S.charts.push(c); UI.editChart = c.id; save(); toast('Chart created'); break; }
    case 'newEvent': { const ev = {id:uid(),date:fd.get('date'),time:fd.get('time')||'',title:str('title')||EV_TYPES[fd.get('type')],type:fd.get('type'),audience:fd.get('audience'),fee:Math.max(0,Number(fd.get('fee'))||0),note:str('note'),applied:false};
      (S.events ||= []).push(ev); applyEventCharge(ev); UI.addEvent = null; UI.calSel = ev.date; save(); toast(ev.fee?`Added. ${money(ev.fee)} added to ${evStudents(ev).length} students’ ${monthName(ev.date.slice(0,7)).split(' ')[0]} bills.`:'Added to the calendar'); break; }
    case 'manual': return;
    case 'parentLog': { const st = user(fd.get('sid')); if(!st || u.role!=='parent' || !u.kids.includes(st.id)) return;
      const min = Math.max(1, Math.min(240, Number(fd.get('min'))||0)), d0 = fd.get('date')||TODAY, date = d0 > TODAY ? TODAY : d0, item = fd.get('item')||null;
      S.sessions.push({id:uid(),sid:st.id,date,min,item,by:u.id}); const gems = Math.max(1, Math.floor(min/S.settings.minPerGem)); st.gems += gems;
      if(item){ const a = S.assignments.find(x=>x.id===item); if(a && !a.done.includes(date)) a.done.push(date); }
      save(); toast(`Logged ${min} min for ${first(st.name)} (${relDay(date).toLowerCase()}). +${gems} gem${gems===1?'':'s'}`); break; }
    case 'comment': { const t = str('text'); if(!t) return; S.posts.find(p=>p.id===id).comments.push({by:u.id,text:t}); save(); break; }
    case 'upload': { const file = fd.get('file'); const title = str('title'); if(!file || !file.size) return;
      if(file.size>RECORDING_MAX){ toast('Recordings need to be 20 MB or smaller.'); return; }
      S.posts.push({id:uid(),sid:u.id,date:TODAY,title,dur:'new',likes:[],comments:[],blob:URL.createObjectURL(file),kind:file.type.startsWith('audio')?'audio':'video',mime:file.type,fileName:file.name});
      u.gems += 3; logGems(u.id, 3, 'Shared a recording', u.id); save(); toast('Recording shared. +3 gems'); break; }
    case 'msg': { const t = str('text'); if(!t) return; (S.threads[id] ||= []).push({by:u.id,text:t,at:new Date().toISOString()}); save(); break; }
    case 'assign': { const a = {id:uid(),sid:id,cat:fd.get('cat'),title:str('title'),goal:str('goal'),notes:str('notes'),done:[],lessonId:(lessonsOf(id)[0]||{}).id}; S.assignments.push(a);
      if(fd.get('toLib')) S.library.push({id:uid(),book:user(id).book,cat:a.cat,title:a.title,goal:a.goal,notes:a.notes,video:false});
      save(); toast('Assignment added'); break; }
    case 'fromLib': { const l = S.library.find(x=>x.id===fd.get('item')); if(!l) return; S.assignments.push({id:uid(),sid:id,cat:l.cat,title:l.title,goal:l.goal,notes:l.notes,done:[]}); save(); toast(`Added ${l.title}`); break; }
    case 'libAssign': { const ls = String(id).split(',').map(x=>S.library.find(y=>y.id===x)).filter(Boolean); const sids = fd.getAll('sid'); if(!sids.length){ toast('Choose at least one student'); return; }
      ls.forEach(l=>sids.forEach(sid=>S.assignments.push({id:uid(),sid,cat:l.cat,title:l.title,goal:(ls.length===1&&str('goal'))||l.goal,notes:l.notes,html:l.html||'',files:[...(l.files||[])],done:[],lessonId:(lessonsOf(sid)[0]||{}).id})));
      UI.assign = null; UI.libSel = null; save(); toast(`${ls.length>1?`${ls.length} items assigned`:'Assigned'} to ${sids.length} student${sids.length>1?'s':''}`); break; }
    case 'saveMedal': { const d = {name:str('name'),desc:str('desc'),ch:(str('ch')||str('name').slice(0,1)||'★').slice(0,3),color:fd.get('color'),rule:fd.get('rule'),n:Math.max(1,Number(fd.get('n'))||1)};
      const ex = (S.medals||[]).find(x=>x.id===fd.get('id')); if(ex) Object.assign(ex,d); else (S.medals ||= []).push({id:uid(),...d}); UI.modal = null; save(); toast(ex?'Medal saved':'Medal created'); break; }
    case 'awardMedal': { const want = new Set(fd.getAll('sid')); S.medalAwards ||= {}; let added = 0;
      students().forEach(st=>{ const list = (S.medalAwards[st.id] ||= []), has = list.some(x=>x.mid===id);
        if(want.has(st.id) && !has){ list.push({mid:id,date:TODAY}); added++; } if(!want.has(st.id) && has) S.medalAwards[st.id] = list.filter(x=>x.mid!==id); });
      UI.modal = null; save(); toast(added?`Medal awarded to ${added} student${added>1?'s':''}`:'Saved'); break; }
    case 'bulkLib': { const names = String(fd.get('names')||'').split(/\n+/).map(x=>x.replace(/^[\s\-•*\d.)]+/,'').trim()).filter(Boolean); if(!names.length){ toast('Paste at least one name'); return; }
      names.reverse().forEach(t=>S.library.unshift({id:uid(),book:fd.get('book'),cat:fd.get('cat'),title:t,goal:str('goal'),notes:'',html:'',files:[],video:false})); UI.modal = null; save(); toast(`Added ${names.length} item${names.length>1?'s':''} to your library`); break; }
    case 'newLib': { const v = fd.get('video'); S.library.unshift({id:uid(),book:fd.get('book'),cat:fd.get('cat'),title:str('title'),goal:str('goal'),notes:str('notes'),video:!!(v&&v.size)}); save(); toast('Saved to library'); break; }
    case 'stSettings': { const st = user(id); st.goal = Math.max(10, Number(fd.get('goal'))||st.goal); if(st.book!==fd.get('book')) st.chart = defaultChart(fd.get('book')); st.book = fd.get('book'); st.len = Number(fd.get('len'))||st.len||30; st.rate = Number(S.settings.rates[st.len])||0; save(); toast(`Settings saved · tuition ${money(st.rate)}/month`); break; }
    case 'newGroup': S.groups.push({id:uid(),name:str('name'),members:[]}); save(); toast('Group created'); break;
    case 'addMember': { const g = S.groups.find(x=>x.id===id); const sid = fd.get('sid'); if(sid && !g.members.includes(sid)) g.members.push(sid); save(); break; }
    case 'newReward': { const r = {id:uid(),name:str('name'),cost:Math.max(1,Number(fd.get('cost'))||1),desc:str('desc'),img:''}; S.rewards.push(r); const file = fd.get('img');
      if(file && file.size) imgToData(file, url=>{ r.img = url; save(); render(); }); save(); toast('Reward added'); break; }
    case 'newChal': { const start = fd.get('start'), end = fd.get('end'); if(end<start){ toast('The end date needs to be after the start date'); return; }
      S.challenges.push({id:uid(),title:str('title'),desc:str('desc')||`Reach ${fd.get('target')} ${CHAL_TYPES[fd.get('type')]}.`,type:fd.get('type'),target:Math.max(1,Number(fd.get('target'))||1),gems:Math.max(0,Number(fd.get('gems'))||0),start,end,audience:fd.get('audience'),claimed:[]}); save(); toast('Challenge created'); break; }
    case 'newAnn': S.announcements.push({id:uid(),title:str('title'),text:str('text'),audience:fd.get('audience'),pinned:!!fd.get('pinned'),at:new Date().toISOString(),reads:[]}); save(); toast('Announcement posted'); break;
    case 'newFamily': { const pid = 'p'+uid(); S.users.push({id:pid,role:'parent',name:str('parent'),kids:[],email:str('email')||'—',payCode:str('payCode'),status:'Invite sent'}); S.threads[pid] = [];
      if(str('name')){ const sid = 's'+uid(), L = Number(fd.get('len'))||30; S.users.push({id:sid,role:'student',name:str('name'),parent:pid,book:fd.get('book'),lessonDay:1,len:L,goal:Math.max(10,Number(fd.get('goal'))||S.settings.defaultGoal),gems:0,rate:Number(S.settings.rates[L])||0,pin:String(1000+Math.floor(Math.random()*9000)),ring:'ultramarine',owned:['ultramarine'],freezes:0,archived:false,chart:defaultChart(fd.get('book'))}); user(pid).kids.push(sid); ensureInvoices(); }
      UI.famView = pid; UI.famTab = 'info'; { const email = str('email'), parentName = str('parent'); save().then(()=>email?sendInvite(pid, email):null).then(r=>{ if(email) toast(r&&r.ok?`Invite sent to ${email}`:`${parentName} was added. The invite email did not send — use Resend invite.`); }); toast(`${parentName} added`); } break; }
    case 'editParent': { const p = user(id); p.name = str('name')||p.name; p.email = str('email')||'—'; p.payCode = str('payCode'); if(fd.get('status')) p.status = fd.get('status'); save(); toast('Saved'); break; }
    case 'newStudent': { let pid = fd.get('family');
      if(pid==='new'){ const pn = str('parent'); if(!pn){ toast('Add the parent’s name for a new family'); return; }
        pid = 'p'+uid(); S.users.push({id:pid,role:'parent',name:pn,kids:[],email:str('email')||'—',status:'Invite sent'}); S.threads[pid] = []; }
      const sid = 's'+uid();
      S.users.push({id:sid,role:'student',name:str('name'),parent:pid,book:fd.get('book'),lessonDay:1,len:Number(fd.get('len'))||30,goal:Math.max(10,Number(fd.get('goal'))||S.settings.defaultGoal),gems:0,rate:Number(S.settings.rates[Number(fd.get('len'))||30])||0,pin:String(1000+Math.floor(Math.random()*9000)),ring:'ultramarine',owned:['ultramarine'],freezes:0,archived:false});
      UI.addKid = false; user(pid).kids.push(sid); { const iv = invFor(pid,MONTH); const k = user(sid); if(iv) iv.lines.push({id:uid(),sid,label:`${first(k.name)} · monthly tuition`,amount:k.rate,kind:'tuition'}); else ensureInvoices(); } const newParentEmail = (fd.get('family')==='new') ? str('email') : ''; save().then(()=>newParentEmail?sendInvite(pid, newParentEmail):null).then(r=>{ if(newParentEmail) toast(r&&r.ok?`Invite sent to ${newParentEmail}`:'Student added. The invite email did not send — use Resend invite.'); }); toast(`${str('name')} added.`); break; }
    case 'settings': { const s = S.settings; s.studio = str('studio')||s.studio; s.defaultGoal = Math.max(10,Number(fd.get('defaultGoal'))||s.defaultGoal);
      s.ppm = Math.max(1,Number(fd.get('ppm'))||s.ppm); s.rates = {30:Math.max(0,Number(fd.get('rate30'))||0),45:Math.max(0,Number(fd.get('rate45'))||0),60:Math.max(0,Number(fd.get('rate60'))||0)}; ensureRates(); s.minPerGem = Math.max(1,Number(fd.get('minPerGem'))||s.minPerGem);
      s.leaderboard = !!fd.get('leaderboard'); s.signoff = !!fd.get('signoff'); s.recordings = !!fd.get('recordings'); save(); toast('Settings saved'); break; }
  }
  if(f.closest('[data-modal]')) UI.modal = null;
  render();
});
if(S.settings && (S.settings.studio==='Lancaster Violin Studio' || !S.settings.studio)) S.settings.studio = 'Cynthia’s Suzuki Studio';
if(!S.medals) S.medals = DEFAULT_MEDALS(); S.medalAwards ||= {};
ICON.medal = P('<circle cx="12" cy="15" r="6"/><path d="M8 3h3l1.5 5M16 3h-3l-1.5 5"/><path d="M12 12.3l.8 1.6 1.8.3-1.3 1.2.3 1.8-1.6-.8-1.6.8.3-1.8-1.3-1.2 1.8-.3z" fill="currentColor" stroke="none"/>');
function forceAudience(){ ['announcements','challenges','events'].forEach(k=>(S[k]||[]).forEach(x=>{ x.audience = 'all'; })); }
async function teacherMaintain(){
  if(!S.charts || !S.charts.length) S.charts = buildCharts();
  if(!S.medals || !S.medals.length) S.medals = DEFAULT_MEDALS();
  S.medalAwards ||= {};
  if(!S.expenses) S.expenses = [];
  if(!S.recurring) S.recurring = [];
  if(S.settings && (S.settings.studio==='Lancaster Violin Studio' || !S.settings.studio)) S.settings.studio = 'Cynthia’s Suzuki Studio';
  ensureRates();
  forceAudience();
  ensureInvoices();
  (S.events||[]).forEach(applyEventCharge);
  await save();
}
function restoreChild(){
  try {
    const child = sessionStorage.getItem('rosin-child');
    const account = user(UI.account);
    if (account && account.role==='parent' && child && (account.kids||[]).includes(child)) UI.user = child;
  } catch(e){}
}
async function enterSession(force){
  const sb = getSupabase();
  if(!sb){ UI.configError = true; UI.booting = false; render(); return; }
  const { data: { session } } = await sb.auth.getSession();
  if(!session){ UI.booting = false; UI.user = null; UI.account = null; render(); return; }
  if(!force && enteredFor===session.user.id && (UI.user || UI.needsConsent)) return;
  UI.booting = true; render();
  enteredFor = session.user.id;
  try {
    const { profile, S: loaded } = await loadStudio();
    if(!profile || !loaded){
      UI.authError = 'No studio profile is linked to this email yet. Ask your teacher to send an invite.';
      UI.booting = false; UI.user = null; enteredFor = null;
      await sb.auth.signOut();
      render();
      return;
    }
    S = loaded;
    UI.account = profile.id;
    UI.authRole = profile.role;
    if(profile.role==='parent' && !profile.consentAt){
      UI.needsConsent = true; UI.user = null; UI.booting = false; render(); return;
    }
    UI.needsConsent = false;
    UI.user = profile.id;
    UI.authError = '';
    restoreChild();
    if(profile.role==='teacher') await teacherMaintain();
    else { forceAudience(); markRead(); await save(); }
    UI.booting = false;
    render();
  } catch(err){
    console.error(err);
    UI.booting = false;
    UI.authError = 'Couldn’t load the studio. Check your connection and try again.';
    UI.user = null;
    render();
  }
}
async function refreshFromServer(){
  const focused = document.activeElement;
  if(!UI.user || UI.draft || UI.modal || UI.itemEdit || UI.ask || TIMER.running || studioBusy()) return;
  if(focused && focused.closest && focused.closest('input, textarea, select, [contenteditable="true"]')) return;
  const acting = user(UI.user);
  const keepChild = UI.authRole==='parent' && acting && acting.role==='student' ? UI.user : null;
  try {
    const { profile, S: loaded } = await loadStudio();
    if(!profile || !loaded || !UI.user) return;
    const tab = UI.tab, child = UI.child, view = UI.view, fam = UI.famView;
    S = loaded;
    if(UI.authRole!=='teacher') forceAudience();
    if(keepChild && user(UI.account) && (user(UI.account).kids||[]).includes(keepChild)) UI.user = keepChild;
    else if(UI.authRole==='parent') UI.user = UI.account;
    UI.tab = tab; UI.child = child; UI.view = view; UI.famView = fam;
    render();
  } catch(err){ console.error(err); }
}
async function startup(){
  if(!hasConfig()){ UI.booting = false; UI.configError = true; render(); return; }
  const sb = getSupabase();
  sb.auth.onAuthStateChange((event)=>{
    if(event==='SIGNED_OUT'){ enteredFor = null; if(UI.user || UI.needsConsent){ UI.user = null; UI.account = null; UI.needsConsent = false; S = blankState(); render(); } }
  });
  document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible') refreshFromServer(); });
  setInterval(()=>{ if(document.visibilityState==='visible' && UI.user) refreshFromServer(); }, 60000);
  await enterSession();
}
startup();
