"use strict";
/* Airbnb Insights — sample-data analytics dashboard.
   Dataset is generated deterministically in-browser (seeded RNG).
   It is NOT real Airbnb data. Measures mirror the DAX formulas shown on the page. */

// ---------- Seeded RNG (stable sample data on every load) ----------
function mulberry32(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const rand = mulberry32(20261222);
const pick = arr => arr[Math.floor(rand()*arr.length)];
const between = (a,b) => a + rand()*(b-a);

// ---------- Sample data model ----------
const CITIES = [
  {name:"Goa",        base:5200, occ:74, peak:11, areas:["Baga","Anjuna","Candolim","Palolem","Assagao"]},        // Dec peak
  {name:"Mumbai",     base:6800, occ:71, peak:11, areas:["Bandra West","Andheri West","Powai","Colaba","Juhu"]},
  {name:"Bengaluru",  base:3900, occ:68, peak:9,  areas:["Koramangala","Indiranagar","HSR Layout","Whitefield","MG Road"]},
  {name:"Delhi",      base:4300, occ:64, peak:10, areas:["Hauz Khas","Connaught Place","Karol Bagh","Saket","Lajpat Nagar"]},
  {name:"Jaipur",     base:3100, occ:62, peak:10, areas:["C-Scheme","Malviya Nagar","Bani Park","Vaishali Nagar","Old City"]},
  {name:"Manali",     base:3600, occ:66, peak:5,  areas:["Old Manali","Mall Road","Vashisht","Log Huts","Naggar Road"]}, // Jun peak
  {name:"Bali",       base:7400, occ:78, peak:6,  areas:["Canggu","Ubud","Seminyak","Uluwatu","Sanur"]},               // Jul peak
  {name:"Dubai",      base:11500,occ:73, peak:0,  areas:["Marina","Downtown","JLT","Palm Jumeirah","Deira"]}          // Jan peak
];
const ROOM_TYPES = ["Entire home","Private room","Shared room"];
const ROOM_MULT = {"Entire home":1.45,"Private room":0.72,"Shared room":0.38};
const AMENITIES = ["Pool","Wi-Fi","Kitchen","AC","Parking","Gym","Workspace","Breakfast","Sea view","Pet friendly","Washer","Hot tub"];
const NAME_A = ["Sunrise","Palm","Heritage","Skyline","Cozy","Azure","Lotus","Marina","Garden","Hillcrest","Urban","Serene","Golden","Coral","Willow"];
const NAME_B = ["Residency","Stay","Suites","Nest","Retreat","Loft","Villa","Homestay","Studio","Escape"];

const LISTINGS = [];
CITIES.forEach(city => {
  for(let i=0;i<30;i++){
    const room = rand()<0.58 ? "Entire home" : (rand()<0.82 ? "Private room" : "Shared room");
    const price = Math.round((city.base * ROOM_MULT[room] * between(0.55,1.9)) / 50) * 50;
    const rating = Math.min(5, Math.max(3.6, between(4.05,5.0) + (room==="Entire home"?0.05:-0.04)));
    const occupancy = Math.min(96, Math.max(28, city.occ + between(-22,20) + (rating-4.5)*14));
    const availability = Math.round(between(120,355));
    const amenities = [...AMENITIES].sort(()=>rand()-0.5).slice(0, 3+Math.floor(rand()*5));
    LISTINGS.push({
      id: LISTINGS.length+1,
      name: pick(NAME_A)+" "+pick(NAME_B),
      city: city.name, area: pick(city.areas), room,
      price, rating: Math.round(rating*100)/100,
      reviews: Math.round(between(4,420)),
      occupancy: Math.round(occupancy),
      availability, amenities,
      peak: city.peak
    });
  }
});
LISTINGS.forEach(l => { l.revenue = Math.round(l.price * 365 * l.occupancy/100); });

// Seasonal factor: cosine around each city's peak month (0=Jan)
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function seasonalFactor(peak, month, strength){
  const d = Math.cos((month-peak)/12 * 2*Math.PI); // 1 at peak, -1 opposite
  return 1 + strength*d;
}

// ---------- State ----------
const $ = id => document.getElementById(id);
const state = {city:"All", rooms:new Set(ROOM_TYPES), maxPrice:35000, minRating:0, search:"", sort:"revenue"};
try{
  const saved = JSON.parse(localStorage.getItem("airbnb-insights-filters")||"null");
  if(saved){ state.city=saved.city||"All"; state.rooms=new Set(saved.rooms&&saved.rooms.length?saved.rooms:ROOM_TYPES);
    state.maxPrice=saved.maxPrice||35000; state.minRating=saved.minRating||0; }
}catch(e){/* fresh start */}
function persist(){ try{ localStorage.setItem("airbnb-insights-filters", JSON.stringify({city:state.city,rooms:[...state.rooms],maxPrice:state.maxPrice,minRating:state.minRating})); }catch(e){} }

// ---------- Formatting ----------
const inr = n => "₹"+Math.round(n).toLocaleString("en-IN");
const inrShort = n => n>=1e7 ? "₹"+(n/1e7).toFixed(2)+" Cr" : n>=1e5 ? "₹"+(n/1e5).toFixed(1)+" L" : inr(n);
const avg = (rows,f) => rows.length ? rows.reduce((s,r)=>s+f(r),0)/rows.length : 0;

function filtered(){
  return LISTINGS.filter(l =>
    (state.city==="All" || l.city===state.city) &&
    state.rooms.has(l.room) &&
    l.price<=state.maxPrice &&
    l.rating>=state.minRating
  );
}

// ---------- Count-up ----------
function countUp(el, value, format){
  const from = el._val||0, start = performance.now(), dur = 650;
  function tick(t){
    const p = Math.min(1,(t-start)/dur), e = 1-Math.pow(1-p,3);
    el.textContent = format(from+(value-from)*e);
    if(p<1) requestAnimationFrame(tick); else el._val = value;
  }
  requestAnimationFrame(tick);
}

// ---------- KPI cards (DAX-style measures) ----------
const KPI_DEFS = [
  {key:"count", label:"Total listings", accent:"var(--coral)", fmt:v=>Math.round(v).toLocaleString("en-IN"), sub:()=>"of 240 in sample set"},
  {key:"avgPrice", label:"Average price", accent:"var(--teal)", fmt:v=>inr(v), sub:()=>"per night"},
  {key:"avgOcc", label:"Avg occupancy", accent:"var(--amber)", fmt:v=>v.toFixed(1)+"%", sub:()=>"booked nights share"},
  {key:"revenue", label:"Est. revenue / yr", accent:"var(--coral-deep)", fmt:v=>inrShort(v), sub:()=>"price × 365 × occupancy"},
  {key:"avgRating", label:"Avg rating", accent:"var(--teal)", fmt:v=>v.toFixed(2)+" ★", sub:()=>"customer preference"},
  {key:"avgAvail", label:"Avg availability", accent:"var(--amber)", fmt:v=>Math.round(v)+" days", sub:()=>"open per year"}
];
const kpiEls = {};
function buildKpis(){
  $("kpis").innerHTML = KPI_DEFS.map((d,i)=>
    `<div class="kpi" style="--accent:${d.accent};animation-delay:${i*70}ms">
       <div class="k-label">${d.label}</div>
       <div class="k-value" id="kpi-${d.key}">—</div>
       <div class="k-sub">${d.sub()} · <span class="k-delta" id="kpi-${d.key}-delta"></span></div>
     </div>`).join("");
  KPI_DEFS.forEach(d=>{ kpiEls[d.key]=$("kpi-"+d.key); });
}
function measures(rows){
  return {
    count: rows.length,
    avgPrice: avg(rows,l=>l.price),
    avgOcc: avg(rows,l=>l.occupancy),
    revenue: rows.reduce((s,l)=>s+l.revenue,0),
    avgRating: avg(rows,l=>l.rating),
    avgAvail: avg(rows,l=>l.availability)
  };
}
const BASE = measures(LISTINGS);
function renderKpis(rows){
  const m = measures(rows);
  KPI_DEFS.forEach(d=>{
    countUp(kpiEls[d.key], m[d.key], d.fmt);
    const deltaEl = $("kpi-"+d.key+"-delta");
    if(d.key==="count" || !BASE[d.key]){ deltaEl.textContent=""; return; }
    const pct = (m[d.key]-BASE[d.key])/BASE[d.key]*100;
    deltaEl.textContent = (pct>=0?"▲ ":"▼ ")+Math.abs(pct).toFixed(1)+"% vs all";
    deltaEl.className = "k-delta "+(pct>=0?"up":"down");
  });
}

// ---------- Charts (hand-rolled SVG) ----------
function lineChart(rows){
  const pts = MONTHS.map((m,i)=>({m, v: avg(rows,l=>l.price*seasonalFactor(l.peak,i,0.22))}));
  const w=520,h=230,pad={l:52,r:14,t:16,b:30};
  const max = Math.max(...pts.map(p=>p.v))*1.12, min = Math.min(...pts.map(p=>p.v))*0.82;
  const X=i=>pad.l+i*(w-pad.l-pad.r)/11, Y=v=>pad.t+(max-v)/(max-min)*(h-pad.t-pad.b);
  const line = pts.map((p,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(p.v).toFixed(1)).join(" ");
  const area = line+` L${X(11)} ${h-pad.b} L${X(0)} ${h-pad.b} Z`;
  const peak = pts.reduce((a,b)=>b.v>a.v?b:a), low = pts.reduce((a,b)=>b.v<a.v?b:a);
  $("trendChart").innerHTML =
   `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">
      <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#FF385C" stop-opacity=".32"/><stop offset="1" stop-color="#FF385C" stop-opacity="0"/>
      </linearGradient></defs>
      ${[0,.5,1].map(f=>{const v=min+(max-min)*f;return `<line x1="${pad.l}" x2="${w-pad.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text class="axis-label" x="${pad.l-7}" y="${Y(v)+4}" text-anchor="end">${inrShort(v)}</text>`;}).join("")}
      <path d="${area}" fill="url(#ag)"/>
      <path d="${line}" fill="none" stroke="#FF385C" stroke-width="3" stroke-linecap="round">
        <animate attributeName="stroke-dasharray" from="0 1400" to="1400 0" dur="1s" fill="freeze"/></path>
      ${pts.map((p,i)=>`<circle cx="${X(i)}" cy="${Y(p.v)}" r="${p===peak?5.5:3.2}" fill="${p===peak?"#D90B3E":"#FF385C"}"><title>${p.m}: ${inr(p.v)}/night</title></circle>
        <text class="axis-label" x="${X(i)}" y="${h-8}" text-anchor="middle">${p.m}</text>`).join("")}
      <text x="${X(pts.indexOf(peak))}" y="${Y(peak.v)-12}" text-anchor="middle" font-size="12" font-weight="800" fill="#D90B3E">peak ${peak.m}</text>
    </svg>`;
  $("trendNote").textContent = rows.length
    ? `Seasonality: prices peak in ${peak.m} (${inr(peak.v)}/night) and soften in ${low.m} (${inr(low.v)}/night) for the current selection.`
    : "No listings in selection.";
}

function cityBars(rows){
  const byCity = CITIES.map(c=>({name:c.name, occ:avg(rows.filter(l=>l.city===c.name),l=>l.occupancy), n:rows.filter(l=>l.city===c.name).length}))
                       .filter(c=>c.n>0).sort((a,b)=>b.occ-a.occ);
  const w=520,rowH=34,h=Math.max(80,byCity.length*rowH+14),labelW=92;
  $("cityChart").innerHTML = byCity.length ?
   `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${byCity.map((c,i)=>{
      const bw=(w-labelW-64)*(c.occ/100);
      return `<text class="axis-label" x="${labelW-9}" y="${i*rowH+22}" text-anchor="end" font-size="12.5">${c.name}</text>
        <rect x="${labelW}" y="${i*rowH+8}" width="${w-labelW-64}" height="17" rx="8.5" fill="var(--line)" opacity=".55"/>
        <rect class="bar-rect" x="${labelW}" y="${i*rowH+8}" width="${bw.toFixed(1)}" height="17" rx="8.5" fill="${i===0?"#FF385C":"#008489"}"><title>${c.name}: ${c.occ.toFixed(1)}% occupancy, ${c.n} listings</title></rect>
        <text x="${labelW+bw+8}" y="${i*rowH+22}" font-size="12.5" font-weight="800" fill="var(--ink)">${c.occ.toFixed(0)}%</text>`;
    }).join("")}</svg>`
    : `<p class="chart-note">No cities in selection.</p>`;
}

function donut(rows){
  const colors = {"Entire home":"#FF385C","Private room":"#008489","Shared room":"#E8A33D"};
  const counts = ROOM_TYPES.map(r=>({r,n:rows.filter(l=>l.room===r).length})).filter(c=>c.n>0);
  const total = rows.length||1, R=74, C=2*Math.PI*R;
  let off=0;
  const segs = counts.map(c=>{
    const frac=c.n/total, seg=`<circle cx="95" cy="95" r="${R}" fill="none" stroke="${colors[c.r]}" stroke-width="27"
      stroke-dasharray="${(frac*C-3).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-off*C).toFixed(1)}"
      transform="rotate(-90 95 95)"><title>${c.r}: ${c.n}</title></circle>`;
    off+=frac; return seg;
  }).join("");
  $("donutChart").innerHTML =
   `<svg viewBox="0 0 190 190" aria-hidden="true">${segs}
      <text x="95" y="90" text-anchor="middle" font-size="27" font-weight="800" fill="var(--ink)">${rows.length}</text>
      <text x="95" y="112" text-anchor="middle" font-size="12" fill="var(--muted)">listings</text></svg>
    <ul class="legend">${counts.map(c=>`<li><span class="dot" style="background:${colors[c.r]}"></span>${c.r} — <b>${c.n}</b> (${(c.n/total*100).toFixed(0)}%)</li>`).join("")||"<li>No listings</li>"}</ul>`;
}

function scatter(rows){
  const pts = rows.slice(0,160), w=520,h=240,pad={l:52,r:16,t:14,b:34};
  const maxP = Math.max(1000,...pts.map(p=>p.price))*1.05;
  const X=v=>pad.l+v/maxP*(w-pad.l-pad.r), Y=v=>pad.t+(5-v)/(5-3.5)*(h-pad.t-pad.b);
  $("scatterChart").innerHTML = pts.length ?
   `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">
      ${[3.5,4,4.5,5].map(v=>`<line x1="${pad.l}" x2="${w-pad.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text class="axis-label" x="${pad.l-7}" y="${Y(v)+4}" text-anchor="end">${v.toFixed(1)}★</text>`).join("")}
      ${[0,.5,1].map(f=>`<text class="axis-label" x="${X(maxP*f)}" y="${h-10}" text-anchor="middle">${inrShort(maxP*f)}</text>`).join("")}
      ${pts.map(p=>`<circle cx="${X(p.price).toFixed(1)}" cy="${Y(p.rating).toFixed(1)}" r="4" fill="#008489" opacity=".55"><title>${p.name}, ${p.city} — ${inr(p.price)}, ${p.rating}★</title></circle>`).join("")}
    </svg>` : `<p class="chart-note">No listings to plot.</p>`;
  if(rows.length){
    const hi = rows.filter(l=>l.rating>=4.8), lo = rows.filter(l=>l.rating<4.4);
    $("scatterNote").textContent = hi.length&&lo.length
      ? `Top-rated (4.8★+) listings average ${inr(avg(hi,l=>l.price))}/night vs ${inr(avg(lo,l=>l.price))} for under-4.4★ — quality carries a price premium.`
      : "Ratings cluster tightly — small rating gains matter for visibility.";
  } else $("scatterNote").textContent="";
}

// ---------- Leaderboard + insights ----------
function leaderboard(rows){
  const map = {};
  rows.forEach(l=>{ const k=l.city+" · "+l.area; (map[k]=map[k]||{k,city:l.city,n:0,rev:0,occ:0}); map[k].n++; map[k].rev+=l.revenue; map[k].occ+=l.occupancy; });
  const top = Object.values(map).sort((a,b)=>b.rev-a.rev).slice(0,5);
  $("leaderboard").innerHTML = top.length ? top.map((t,i)=>
    `<li style="animation-delay:${i*70}ms"><span class="rank">${i+1}</span>
       <div class="lb-main"><b>${t.k}</b><span>${t.n} listings · ${(t.occ/t.n).toFixed(0)}% avg occupancy</span></div>
       <div class="lb-rev">${inrShort(t.rev)}<span>est. / year</span></div></li>`).join("")
    : `<li>No locations in selection.</li>`;
}

function insights(rows){
  const out = [];
  if(!rows.length){ $("insights").innerHTML = `<li>No insights — widen the slicers to bring listings back.</li>`; return; }
  const byCity = CITIES.map(c=>({name:c.name, rows:rows.filter(l=>l.city===c.name), peak:c.peak}))
                       .filter(c=>c.rows.length);
  const bestOcc = [...byCity].sort((a,b)=>avg(b.rows,l=>l.occupancy)-avg(a.rows,l=>l.occupancy))[0];
  const bestPrice = [...byCity].sort((a,b)=>avg(b.rows,l=>l.price)-avg(a.rows,l=>l.price))[0];
  out.push(`<b>${bestOcc.name}</b> leads occupancy at <b>${avg(bestOcc.rows,l=>l.occupancy).toFixed(0)}%</b> — demand is strongest there in this selection.`);
  out.push(`<b>${bestPrice.name}</b> commands the highest average price, <b>${inr(avg(bestPrice.rows,l=>l.price))}/night</b>.`);
  const peakMonth = MONTHS[bestOcc.peak];
  out.push(`Seasonal trend: <b>${bestOcc.name} peaks in ${peakMonth}</b> — pricing and availability planning should tighten before ${peakMonth}.`);
  const entire = rows.filter(l=>l.room==="Entire home");
  if(entire.length && entire.length<rows.length)
    out.push(`Customer preference: <b>Entire homes</b> are ${(entire.length/rows.length*100).toFixed(0)}% of the selection and earn <b>${inrShort(avg(entire,l=>l.revenue))}</b> avg revenue vs ${inrShort(avg(rows.filter(l=>l.room!=="Entire home"),l=>l.revenue))} for rooms.`);
  const amenityCount = {};
  rows.forEach(l=>l.amenities.forEach(a=>amenityCount[a]=(amenityCount[a]||0)+1));
  const topAmenity = Object.entries(amenityCount).sort((a,b)=>b[1]-a[1])[0];
  if(topAmenity) out.push(`Most common amenity: <b>${topAmenity[0]}</b> (in ${topAmenity[1]} of ${rows.length} listings) — table stakes for competing hosts.`);
  $("insights").innerHTML = out.map((t,i)=>`<li style="animation-delay:${i*70}ms">${t}</li>`).join("");
}

// ---------- Table ----------
function renderTable(rows){
  const q = state.search.trim().toLowerCase();
  let view = rows.filter(l=>!q || (l.name+" "+l.city+" "+l.area+" "+l.room+" "+l.amenities.join(" ")).toLowerCase().includes(q));
  view = [...view].sort((a,b)=>b[state.sort]-a[state.sort]).slice(0,20);
  $("tableBody").innerHTML = view.map(l=>
    `<tr><td><b>${l.name}</b><br><small style="color:var(--muted)">${l.amenities.slice(0,3).join(" · ")}</small></td>
     <td>${l.city}<br><small style="color:var(--muted)">${l.area}</small></td>
     <td>${l.room}</td>
     <td class="num">${inr(l.price)}</td>
     <td class="num">${l.rating.toFixed(2)} ★<br><small style="color:var(--muted)">${l.reviews} reviews</small></td>
     <td><span class="occ-bar"><i style="width:${l.occupancy}%"></i></span>${l.occupancy}%</td>
     <td class="num">${l.availability}</td>
     <td class="num"><b>${inrShort(l.revenue)}</b></td></tr>`).join("");
  $("emptyState").hidden = view.length>0;
  $("tableNote").textContent = `Showing top ${view.length} of ${rows.length} filtered listings. Revenue is an estimate (price × 365 × occupancy) on sample data.`;
}

// ---------- DAX + Power Query panels ----------
const DAX = [
  ["Total Listings","Total Listings =\nCOUNTROWS ( Listings )","Counts listings in the current filter context — every slicer click re-evaluates it."],
  ["Average Price","Avg Price =\nAVERAGE ( Listings[price] )","Mean nightly price; the pricing-trend visual plots this by month."],
  ["Avg Occupancy","Avg Occupancy =\nAVERAGE ( Listings[occupancy] )","Share of nights booked — the occupancy-rate headline measure."],
  ["Estimated Revenue","Est. Revenue =\nSUMX ( Listings,\n  Listings[price] * 365\n  * Listings[occupancy] )","Row-by-row revenue estimate summed over the selection."],
  ["Avg Rating","Avg Rating =\nAVERAGE ( Listings[rating] )","Customer-preference signal; pairs with review counts."],
  ["Availability","Avg Availability =\nAVERAGE ( Listings[availability] )","Open days per year — supply-side planning measure."]
];
$("daxGrid").innerHTML = DAX.map(([t,f,d])=>
  `<div class="dax-card"><h3>${t}</h3><code>${f}</code><p>${d}</p></div>`).join("");

const PIPELINE = [
  ["Step 1","Import raw data","Listing exports loaded into Power Query; column types profiled."],
  ["Step 2","Remove duplicates","Duplicate listing IDs dropped so KPIs never double-count."],
  ["Step 3","Fix price formats","Currency symbols and commas stripped; price converted to a clean number."],
  ["Step 4","Handle nulls","Missing ratings/reviews flagged and filled or excluded per measure."],
  ["Step 5","Standardise names","City and room-type spellings unified (e.g. “Bengaluru” variants merged)."],
  ["Step 6","Load & model","Clean table loaded; DAX measures built on top for the report."]
];
$("pipeline").innerHTML = PIPELINE.map(([s,t,d],i)=>
  `<li style="animation-delay:${i*70}ms"><span class="step">${s}</span><h3>${t}</h3><p>${d}</p></li>`).join("");

// ---------- CSV export ----------
function exportCsv(){
  const rows = filtered();
  const head = "id,name,city,area,room_type,price_inr,rating,reviews,occupancy_pct,availability_days,est_revenue_inr,amenities";
  const esc = v => `"${String(v).replace(/"/g,'""')}"`;
  const lines = rows.map(l=>[l.id,esc(l.name),l.city,esc(l.area),esc(l.room),l.price,l.rating,l.reviews,l.occupancy,l.availability,l.revenue,esc(l.amenities.join("; "))].join(","));
  const blob = new Blob([[head,...lines].join("\n")],{type:"text/csv"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "airbnb-insights-filtered.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

// ---------- Controls ----------
function buildControls(){
  $("citySel").innerHTML = `<option value="All">All cities (8)</option>` +
    CITIES.map(c=>`<option value="${c.name}">${c.name}</option>`).join("");
  $("citySel").value = state.city;
  $("roomChips").innerHTML = ROOM_TYPES.map(r=>
    `<button type="button" class="room-chip" data-room="${r}" aria-pressed="${state.rooms.has(r)}">${r}</button>`).join("");
  $("priceRange").value = state.maxPrice;
  $("ratingRange").value = state.minRating;
  syncOutputs();

  $("citySel").addEventListener("change", e=>{ state.city=e.target.value; update(); });
  $("roomChips").addEventListener("click", e=>{
    const btn = e.target.closest(".room-chip"); if(!btn) return;
    const room = btn.dataset.room;
    if(state.rooms.has(room)){ if(state.rooms.size===1) return; state.rooms.delete(room); }
    else state.rooms.add(room);
    btn.setAttribute("aria-pressed", state.rooms.has(room));
    update();
  });
  $("priceRange").addEventListener("input", e=>{ state.maxPrice=+e.target.value; syncOutputs(); update(); });
  $("ratingRange").addEventListener("input", e=>{ state.minRating=+e.target.value; syncOutputs(); update(); });
  $("searchInput").addEventListener("input", e=>{ state.search=e.target.value; renderTable(filtered()); });
  $("sortSel").addEventListener("change", e=>{ state.sort=e.target.value; renderTable(filtered()); });
  $("csvBtn").addEventListener("click", exportCsv);
  $("csvBtnTop").addEventListener("click", exportCsv);
  const reset = ()=>{ state.city="All"; state.rooms=new Set(ROOM_TYPES); state.maxPrice=35000; state.minRating=0; state.search="";
    $("searchInput").value=""; buildControls(); update(); };
  $("resetBtn").addEventListener("click", reset);
  $("emptyReset").addEventListener("click", reset);
}
function syncOutputs(){
  $("priceOut").textContent = inr(state.maxPrice);
  $("ratingOut").textContent = state.minRating>0 ? state.minRating.toFixed(1)+" ★ & up" : "Any";
}

// ---------- Theme ----------
function initTheme(){
  let theme = "light";
  try{ theme = localStorage.getItem("airbnb-insights-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); }catch(e){}
  const apply = t => { document.documentElement.dataset.theme=t; $("themeBtn").textContent = t==="dark" ? "☀️" : "🌙"; };
  apply(theme);
  $("themeBtn").addEventListener("click", ()=>{
    theme = document.documentElement.dataset.theme==="dark" ? "light" : "dark";
    apply(theme);
    try{ localStorage.setItem("airbnb-insights-theme", theme); }catch(e){}
  });
}

// ---------- Reveal on scroll ----------
function initReveal(){
  const io = new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); } }),{threshold:.08});
  document.querySelectorAll(".reveal").forEach(el=>io.observe(el));
}

// ---------- Main update ----------
function update(){
  const rows = filtered();
  persist();
  $("filterStatus").innerHTML = `Showing <strong>${rows.length}</strong> of 240 sample listings` +
    (state.city!=="All" ? ` in <strong>${state.city}</strong>` : " across 8 cities") +
    ` · max ${inr(state.maxPrice)}/night` +
    (state.minRating>0 ? ` · ${state.minRating.toFixed(1)}★ & up` : "");
  renderKpis(rows);
  lineChart(rows); cityBars(rows); donut(rows); scatter(rows);
  leaderboard(rows); insights(rows); renderTable(rows);
}

buildKpis();
buildControls();
initTheme();
initReveal();
update();
