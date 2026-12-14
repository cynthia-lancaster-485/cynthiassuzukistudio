// Sample studio data, copied from the original demo's seed().
// Ids are assigned in order so the same day produces the same rows.
let _seq = 0;
function uid(){ _seq += 1; return 'k' + _seq.toString(36); }

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2,'0');
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y,m,d] = k.split('-').map(Number); return new Date(y, m-1, d, 12); };
const NOW = new Date(); const TODAY_D = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate(), 12);
const TODAY = dkey(TODAY_D);
const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const rel = n => dkey(addDays(TODAY_D,n));
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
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
export function buildCharts(){ return CHART_SRC.map(c=>({id:c.id,name:c.name,book:c.book,src:c.src,sections:c.sections.map(([t,items],si)=>({id:c.id+'-s'+si,title:t,items:items.map((x,i)=>({id:`${c.id}-${si}-${i}`,title:x}))}))})); }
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
export function seed(){
  _seq = 0;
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

export function prepareDemo(S){
  const codes = {p1:'1041',p2:'1042',p3:'1043',p4:'1044',p5:'1045'};
  S.users.forEach(u=>{ if(u.role==='parent' && (u.payCode===undefined || u.payCode===null)) u.payCode = codes[u.id]||''; });
  if(!S.expenses){
    const y = TODAY.slice(0,4);
    S.expenses = [
      {id:uid(),date:rel(-20),desc:'Suzuki Book 2 sheet music',cat:'Sheet music & books',amount:14.95},
      {id:uid(),date:rel(-45),desc:'Rosin and spare E strings',cat:'Supplies & accessories',amount:32.5},
    ];
    S.recurring = [{id:uid(),desc:'Practice Space subscription',cat:'Software & subscriptions',amount:23,freq:'monthly',start:`${y}-01-05`,end:null}];
  }
  if(!S.settings.rates){
    S.settings.rates = {30:100,45:140,60:160};
    S.users.filter(u=>u.role==='student').forEach(st=>{
      const sl = S.schedule.slots.find(x=>x.sid===st.id);
      if(!st.len) st.len = sl && [30,45,60].includes(sl.len) ? sl.len : 30;
      st.rate = Number(S.settings.rates[st.len])||0;
    });
    const month = TODAY.slice(0,7);
    S.invoices.filter(i=>i.month===month).forEach(iv=>iv.lines.forEach(l=>{
      if(l.kind==='tuition' && l.sid){ const k = S.users.find(u=>u.id===l.sid); if(k) l.amount = k.rate; }
    }));
  }
  S.users.forEach(u=>{ if(u.role==='student'){ if(!u.len) u.len = 30; u.rate = Number(S.settings.rates[u.len])||0; if(!u.ring) u.ring='ultramarine'; if(!u.owned) u.owned=['ultramarine']; if(u.freezes==null) u.freezes=0; if(u.archived==null) u.archived=false; } });
  if(!S.medals) S.medals = [
    {id:'m1',name:'First Note',desc:'Logged your first practice',ch:'1',color:'bronze',rule:'first',n:1},
    {id:'m2',name:'Seven Straight',desc:'Practiced 7 days in a row',ch:'7',color:'silver',rule:'streak',n:7},
    {id:'m3',name:'Goal Getter',desc:'Reached your weekly goal',ch:'G',color:'green',rule:'goal',n:1},
    {id:'m4',name:'On Stage',desc:'Shared a recording',ch:'R',color:'blue',rule:'recordings',n:1},
    {id:'m5',name:'500 Club',desc:'Practiced 500 minutes in all',ch:'500',color:'gold',rule:'minutes',n:500},
    {id:'m6',name:'Book Finisher',desc:'Completed a whole skills chart',ch:'★',color:'purple',rule:'chart',n:1},
  ];
  if(!S.medalAwards) S.medalAwards = {};
  ['announcements','challenges','events'].forEach(k=>(S[k]||[]).forEach(x=>{ x.audience = 'all'; }));
  const month = TODAY.slice(0,7);
  const activeKids = pid => S.users.filter(k=>k.parent===pid && !k.archived);
  S.users.filter(u=>u.role==='parent' && activeKids(u.id).length).forEach(p=>{
    if(!S.invoices.some(i=>i.pid===p.id && i.month===month)){
      S.invoices.push({id:uid(),pid:p.id,month,lines:activeKids(p.id).map(k=>({id:uid(),sid:k.id,label:`${k.name.split(' ')[0]} · monthly tuition`,amount:Number(k.rate)||0,kind:'tuition'}))});
    }
  });
  const students = () => S.users.filter(u=>u.role==='student' && !u.archived);
  (S.events||[]).forEach(ev=>{
    if(ev.applied || !(Number(ev.fee)>0)){ ev.applied = true; return; }
    const m = ev.date.slice(0,7);
    const who = ev.audience==='all' ? students() : students().filter(s=>((S.groups.find(g=>g.id===ev.audience)||{members:[]}).members||[]).includes(s.id));
    who.forEach(st=>{
      let iv = S.invoices.find(i=>i.pid===st.parent && i.month===m);
      if(!iv){
        iv = {id:uid(),pid:st.parent,month:m,lines:activeKids(st.parent).map(k=>({id:uid(),sid:k.id,label:`${k.name.split(' ')[0]} · monthly tuition`,amount:Number(k.rate)||0,kind:'tuition'}))};
        S.invoices.push(iv);
      }
      iv.lines.push({id:uid(),label:`${st.name.split(' ')[0]} · ${ev.title}`,amount:Number(ev.fee),kind:'extra',ev:ev.id});
    });
    ev.applied = true;
  });
  return S;
}
