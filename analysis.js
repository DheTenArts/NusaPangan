(() => {
  Chart.defaults.font.family='Helvetica, Arial, sans-serif';
  const catalog = historicalAnalysis;
  const select = document.getElementById('analysis-crop');
  const byId = id => document.getElementById(id);
  const fmt = value => value.toLocaleString('id-ID', {maximumFractionDigits:2});
  const idMonth = key => new Date(key+'-01T00:00:00Z').toLocaleDateString('id-ID', {month:'short',year:'numeric',timeZone:'UTC'});
  const colors = ['#1F5F74','#B93435','#3F8FA8'];
  const rp = value => 'Rp'+Math.round(value).toLocaleString('id-ID');
  const MONTHS = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const STORABLE = new Set(['Beras Medium','Gula Pasir Lokal/Curah']);
  const median = values => {
    const s=[...values].sort((x,y)=>x-y), m=s.length>>1;
    return s.length%2 ? s[m] : (s[m-1]+s[m])/2;
  };
  const names = codes => codes.map(c=>mapPoints.find(p=>p.code===c).name);
  const joinId = items => items.length<2 ? items.join('') : items.slice(0,-1).join(', ')+' dan '+items.at(-1);

  // Each item is [lead, body]: the lead is the plain-language answer, the body the evidence.
  function list(id, lines) {
    byId(id).replaceChildren(...lines.map(([lead, body]) => {
      const li=document.createElement('li'), strong=document.createElement('strong');
      strong.textContent=lead;
      li.append(strong,' '+body);
      return li;
    }));
  }

  // Province-level evidence from the same WFP monthly panel shown on the map.
  function provinceStats(crop, a) {
    const table=mapCatalog.WFP[crop+'|kg'];
    const months=a.months.filter(m=>table[m] && Object.keys(table[m]).length>=5);
    const stats={};
    for(const m of months){
      const row=table[m], mid=median(Object.values(row));
      const ranked=Object.entries(row).sort((x,y)=>y[1]-x[1]);
      ranked.forEach(([code,price],i)=>{
        const s=stats[code] ??= {code,n:0,top5:0,rel:0};
        s.n++; s.rel+=price/mid; if(i<5) s.top5++;
      });
    }
    const all=Object.values(stats).filter(s=>s.n>=24).map(s=>({...s,rel:s.rel/s.n}));
    return {
      months:months.length,
      frequent:[...all].sort((x,y)=>y.top5-x.top5).slice(0,3),
      cheapest:[...all].sort((x,y)=>x.rel-y.rel).slice(0,3)
    };
  }

  function seasonality(a) {
    const byMonth=Array.from({length:12},(_,i)=>{
      const v=a.seasonal.filter((_,j)=>Number(a.months[j].slice(5))===i+1);
      return v.reduce((x,y)=>x+y,0)/v.length;
    });
    const peak=byMonth.indexOf(Math.max(...byMonth)), low=byMonth.indexOf(Math.min(...byMonth));
    const mean=a.observed.reduce((x,y)=>x+y,0)/a.observed.length;
    return {peak,low,swing:byMonth[peak]-byMonth[low],pct:100*(byMonth[peak]-byMonth[low])/mean};
  }

  function story(crop, a, periods) {
    const last=periods.length-1;
    // Compare 12-month averages so one spike month at either end cannot drive the headline.
    const avg=v=>v.reduce((x,y)=>x+y,0)/v.length;
    const head=avg(a.observed.slice(0,12)), tail=avg(a.observed.slice(-12));
    const change=100*(tail/head-1);
    const p=provinceStats(crop,a), s=seasonality(a);
    const rank=Object.values(catalog).filter(x=>x.volatility>a.volatility).length+1;
    const peakCv=a.cv.indexOf(Math.max(...a.cv));
    const top=p.frequent[0], topNames=names(p.frequent.map(x=>x.code)), cheapNames=names(p.cheapest.map(x=>x.code));
    const cheapPct=Math.round(100*(1-p.cheapest.reduce((x,y)=>x+y.rel,0)/p.cheapest.length));
    const seasonal=s.pct>=5;
    const before=MONTHS[(s.peak+11)%12];
    const insights=[
      [(change>=0?'Naik ':'Turun ')+Math.abs(Math.round(change))+'% dibanding rata-rata 2020.',
        'Rata-rata median '+crop+' antarprovinsi 12 bulan pertama ('+periods[0]+'–'+periods[11]+') '+rp(head)+'/kg, sedangkan 12 bulan terakhir ('+periods[last-11]+'–'+periods[last]+') '+rp(tail)+'/kg.'],
      [top.top5/p.months>=0.6?'Ada provinsi yang berulang kali masuk lima termahal.':'Provinsi termahal berganti-ganti.',
        topNames[0]+' masuk 5 provinsi termahal pada '+top.top5+' dari '+p.months+' bulan, disusul '+joinId(topNames.slice(1))+'. Pada '+periods[peakCv]+', harga di provinsi termahal mencapai '+fmt(Math.round(a.ratio[peakCv]*10)/10)+'× provinsi termurah.'],
      seasonal
        ? ['Harga biasanya memuncak di '+MONTHS[s.peak]+'.',
          'Rata-rata pola musimannya: tertinggi '+MONTHS[s.peak]+', terendah '+MONTHS[s.low]+', dengan selisih sekitar '+rp(s.swing)+'/kg (±'+Math.round(s.pct)+'% harga rata-rata). Gejolak bulanan '+crop+' terbesar ke-'+rank+' dari 6 komoditas.']
        : ['Selisih musiman relatif kecil.',
          'Selisih musiman hanya sekitar '+rp(s.swing)+'/kg (±'+fmt(Math.round(s.pct*10)/10)+'% harga rata-rata). Kenaikan '+crop+' lebih banyak datang dari tren jangka panjang. Gejolak bulanannya terbesar ke-'+rank+' dari 6 komoditas.']
    ];
    const household = !seasonal
      ? ['Periksa harga setempat.', 'Pola musiman yang kecil memberi sedikit petunjuk untuk memilih bulan belanja. Bandingkan harga pasar terdekat.']
      : ['Belanja di bulan yang tepat.', STORABLE.has(crop)
      ? 'Untuk rumah tangga: '+crop.toLowerCase()+' tahan disimpan, jadi stok secukupnya bisa dibeli sekitar '+MONTHS[s.low]+' saat harga biasanya paling rendah.'
      : crop.startsWith('Cabai')
        ? 'Untuk rumah tangga dan warung: saat harga rendah ('+MONTHS[s.low]+'), cabai bisa dibekukan atau dikeringkan untuk dipakai ketika harga naik di '+MONTHS[s.peak]+'.'
        : 'Untuk rumah tangga: siapkan sumber protein pengganti di bulan '+MONTHS[s.peak]+', saat harga biasanya paling tinggi.'];
    const recs=[
      seasonal
        ? ['Periksa pasokan mulai '+before+'.', 'Pemda dan Bapanas dapat mengecek stok '+crop+' sebulan sebelum puncak '+MONTHS[s.peak]+', dengan prioritas '+joinId(topNames)+'.']
        : ['Awasi harga sepanjang tahun di '+joinId(topNames)+'.', 'Selisih musiman kecil. Periksa biaya distribusi dan jumlah pemasok di provinsi tersebut.'],
      ['Pelajari kenapa '+joinId(cheapNames)+' lebih murah.', 'Rata-rata harganya '+cheapPct+'% di bawah median provinsi teramati. Penyebabnya bisa kedekatan dengan sentra produksi, jalur impor, atau ongkos kirim yang rendah. Daerah yang surplus dapat dijajaki sebagai mitra kerja sama antardaerah bagi provinsi yang langganan mahal.'],
      household
    ];
    return {insights,recs};
  }

  function chart(id, periods, series) {
    const root=byId(id);
    const previous=root.querySelector('canvas');
    if(previous) Chart.getChart(previous)?.destroy();
    const seasonal=id==='season-chart', percent=id==='cv-chart';
    const unit=percent?'%':'Rp/kg';
    const surface=document.createElement('div'), canvas=document.createElement('canvas');
    surface.className='chart-surface';
    surface.append(canvas);
    canvas.tabIndex=0;
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',root.parentElement.querySelector('h3').textContent+' · '+unit+'. Gunakan panah kiri dan kanan untuk membaca nilai bulanan.');
    const legend=document.createElement('div'), reading=document.createElement('output');
    legend.className='chart-legend';
    reading.className='chart-reading';
    root.replaceChildren(surface,legend,reading);
    const blue='#2E7D92', purple='#C8662F';
    const ink=(s,i)=>s.forecast||i?purple:blue;
    function key(name,color,dashed=false){
      const label=document.createElement('span');
      label.style.setProperty('--series',color);
      if(dashed) label.className='dashed';
      label.textContent=name;
      legend.append(label);
    }
    if(seasonal){key('Di atas tren',blue);key('Di bawah tren',purple);}
    else series.forEach((s,i)=>key(percent?'Koefisien variasi':s.name,ink(s,i),s.forecast||i>0));
    const price=v=>percent?fmt(v)+'%':'Rp'+fmt(Math.round(v))+'/kg';
    function realPoint(s,i){
      return Number.isFinite(s.values[i]) && i!==s.joinIndex;
    }
    function read(i){
      if(id==='forecast-chart'){
        const point=series.find(s=>realPoint(s,i));
        reading.dataset.kind=point ? (point.forecast?'forecast':'observed') : 'missing';
        const month=document.createElement('span'), status=document.createElement('span'), amount=document.createElement('strong');
        month.textContent=periods[i];
        status.className='point-status';
        status.textContent=point ? (point.forecast?'Proyeksi SARIMA':'Harga teramati') : 'Belum ada pengamatan';
        amount.textContent=point ? price(point.values[i]) : '—';
        reading.replaceChildren(month,' ',status,' ',amount);
        return;
      }
      reading.textContent=periods[i]+' · '+series.flatMap(s=>Number.isFinite(s.values[i])?[((series.length>1||s.forecast)?s.name+' ':'')+price(s.values[i])]:[]).join('  /  ');
      if(series.every(s=>!Number.isFinite(s.values[i]))) reading.textContent=periods[i]+' · Data belum tersedia';
    }
    const data=series.map((s,i)=>({
      label:percent?'Koefisien variasi':s.name,data:s.values,
      borderColor:ink(s,i),borderWidth:seasonal?0:2.6,
      borderDash:s.forecast||i?[6,5]:[],borderRadius:seasonal?5:0,
      backgroundColor:seasonal?s.values.map(v=>v>=0?blue:purple):context=>{
        const {ctx,chartArea}=context.chart;
        if(!chartArea) return 'transparent';
        const gradient=ctx.createLinearGradient(0,chartArea.top,0,chartArea.bottom);
        gradient.addColorStop(0,s.forecast?'#b934352e':'#2e7d9240');
        gradient.addColorStop(1,'#ffffff00');
        return gradient;
      },
      fill:!seasonal&&(i===0||s.forecast),pointRadius:id==='forecast-chart'?2.5:0,
      pointHoverRadius:5,pointBackgroundColor:ink(s,i),pointBorderColor:'#fff',
      cubicInterpolationMode:'monotone',spanGaps:false,maxBarThickness:30
    }));
    const graph=new Chart(canvas,{type:seasonal?'bar':'line',data:{labels:periods,datasets:data},options:{
      responsive:true,maintainAspectRatio:false,animation:false,locale:'id-ID',
      interaction:{mode:'index',intersect:false},
      layout:{padding:{top:8,right:8}},
      plugins:{legend:{display:false},tooltip:{filter:item=>realPoint(series[item.datasetIndex],item.dataIndex),backgroundColor:'#1d2b24',padding:12,cornerRadius:9,
        callbacks:{label:item=>item.dataset.label+' · '+price(item.parsed.y)}}},
      scales:{
        x:{grid:{display:false},border:{display:false},ticks:{maxRotation:0,maxTicksLimit:seasonal?6:5,color:'#4a5751'}},
        y:{beginAtZero:seasonal,grace:'5%',border:{display:false},grid:{color:ctx=>ctx.tick.value===0?'#7d8b84':'#e3e6e1'},
          title:{display:true,text:unit,color:'#4a5751'},ticks:{maxTicksLimit:5,color:'#4a5751',callback:v=>fmt(v)}}
      },
      onHover:(event,items)=>{if(items.length) read(items[0].index);}
    }});
    let cursor=periods.length-1;
    read(cursor);
    canvas.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      event.preventDefault();
      if(event.key==='Home') cursor=0;
      else if(event.key==='End') cursor=periods.length-1;
      else cursor=Math.max(0,Math.min(periods.length-1,cursor+(event.key==='ArrowLeft'?-1:1)));
      const active=series.flatMap((s,i)=>Number.isFinite(s.values[cursor])?[{datasetIndex:i,index:cursor}]:[]);
      graph.setActiveElements(active);
      graph.update('none');
      read(cursor);
    });
  }

  function renderOutlook(crop, a) {
    const now=new Date(), year=now.getFullYear();
    const monthKey=(y,m)=>y+'-'+String(m).padStart(2,'0');
    const current=monthKey(year,now.getMonth()+1);
    const actual={...Object.fromEntries(a.months.map((m,i)=>[m,a.observed[i]])),...a.recentObserved};
    const estimates=Object.fromEntries(a.futureMonths.map((m,i)=>[m,a.future[i]]));
    const months=Array.from({length:24},(_,i)=>monthKey(year+Math.floor(i/12),i%12+1));
    const observed=months.map(m=>actual[m]??null);
    const projected=months.map(m=>m>=current && actual[m]==null ? estimates[m]??null : null);
    byId('forecast-title').textContent=crop+' · Harga dan proyeksi '+year+'–'+(year+1);
    byId('forecast-context').textContent='Median harga WFP antarprovinsi (Rp/kg). Harga terakhir tercatat pada '+idMonth(a.outlookLast)+'.';
    const series=[];
    if(observed.some(Number.isFinite)) series.push({name:'Harga teramati',values:observed});
    const first=projected.findIndex(Number.isFinite);
    if(first>=0){
      const line=projected.slice();
      if(first>0) line[first-1]=observed[first-1];
      series.push({name:'Proyeksi SARIMA',values:line,forecast:true,joinIndex:first>0?first-1:-1});
    }
    if(series.length) chart('forecast-chart',months.map(idMonth),series);
    else byId('forecast-chart').textContent='Belum ada data pada periode ini.';
    byId('monthly-title').textContent='Harga bulanan '+crop+' (Rp/kg)';
    const root=byId('future-values');
    root.replaceChildren();
    for(const start of [0,6]){
      const table=document.createElement('table');
      table.createCaption().textContent=start===0?'Januari – Juni':'Juli – Desember';
      const head=table.createTHead().insertRow();
      for(const title of ['Bulan',year,year+1]){
        const th=document.createElement('th');th.scope='col';th.textContent=title;head.append(th);
      }
      const body=table.createTBody();
      for(let i=start;i<start+6;i++){
        const tr=body.insertRow(), th=document.createElement('th');
        th.scope='row';th.textContent=idMonth(months[i]).split(' ')[0];tr.append(th);
        for(const index of [i,i+12]){
          const td=tr.insertCell(), value=observed[index]??projected[index];
          const status=observed[index]!=null?'Teramati':projected[index]!=null?'Proyeksi':'Belum ada data';
          td.dataset.status=status;
          td.textContent=value==null?'—':fmt(Math.round(value));
          td.title=idMonth(months[index])+' · '+status;
          td.setAttribute('aria-label',td.title+(value==null?'':' · '+td.textContent+' rupiah per kg'));
        }
      }
      root.append(table);
    }
  }

  function render() {
    const crop=select.value, a=catalog[crop];
    const periods=a.months.map(idMonth), last=periods.length-1;
    const peak=a.cv.indexOf(Math.max(...a.cv));
    byId('analysis-scope').textContent=periods[0]+' – '+periods[last]+' · '+Math.min(...a.coverage)+'–'+Math.max(...a.coverage)+' provinsi teramati per bulan';
    const unit=document.createElement('small');
    unit.textContent='/kg';
    byId('last-price').replaceChildren('Rp'+fmt(a.observed[last]),unit);
    const change=a.observed[last]-a.observed[last-1];
    byId('price-change').textContent=change===0 ? 'Sama dengan bulan sebelumnya' :
      (change>0?'Naik ':'Turun ')+'Rp'+fmt(Math.abs(change))+'/kg dari '+periods[last-1];
    byId('last-period').textContent=periods[last]+' · bobot provinsi setara';
    byId('peak-cv').textContent=fmt(a.cv[peak])+'%';
    byId('peak-period').textContent='Koefisien variasi · '+periods[peak];
    byId('crop-vol').textContent=fmt(a.volatility)+'%';
    chart('trend-chart',periods,[{name:'Harga teramati',values:a.observed},{name:'Tren STL',values:a.trend}]);
    chart('cv-chart',periods,[{name:'Simpangan baku ÷ rata-rata × 100',values:a.cv}]);
    const heat=byId('heatmap');
    const years=[...new Set(a.months.map(m=>m.slice(0,4)))];
    const maximum=Math.max(...a.cv), minimum=Math.min(...a.cv);
    const tones=['#f3efe2','#f0d58f','#e7a35a','#c45a35','#8e2626'];
    byId('heat-range').textContent='Terendah '+fmt(minimum)+'% ('+periods[a.cv.indexOf(minimum)]+') · Tertinggi '+fmt(maximum)+'% ('+periods[peak]+'). Semakin gelap, semakin besar kesenjangan.';
    const matrix=document.createElement('table');
    matrix.setAttribute('aria-label','Koefisien variasi harga per tahun dan bulan, dalam persen');
    const header=matrix.createTHead().insertRow();
    for(const title of ['Tahun','Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']){
      const th=document.createElement('th');th.textContent=title;header.append(th);
    }
    const bodyRows=matrix.createTBody();
    years.forEach(year=>{
      const tr=bodyRows.insertRow(), heading=document.createElement('th');
      heading.scope='row';heading.textContent=year;tr.append(heading);
      for(let m=1;m<=12;m++){
        const i=a.months.indexOf(year+'-'+String(m).padStart(2,'0')),td=tr.insertCell();
        td.textContent=i<0?'—':fmt(a.cv[i]);
        if(i<0) continue;
        const level=maximum===minimum?2:Math.min(4,Math.floor(5*(a.cv[i]-minimum)/(maximum-minimum)));
        td.style.backgroundColor=tones[level]; td.style.color=level>=3?'#fff':'#1d2b24';
        td.style.color=level>=3?'white':'#1d2b24';
        td.title=periods[i]+' · CV '+fmt(a.cv[i])+'% · rasio maks/min '+fmt(a.ratio[i])+'×';
      }
    });
    heat.replaceChildren(matrix);
    const monthly=Array.from({length:12},(_,i)=>a.seasonal.filter((_,j)=>Number(a.months[j].slice(5))===i+1));
    chart('season-chart',Array.from({length:12},(_,i)=>idMonth('2020-'+String(i+1).padStart(2,'0')).split(' ')[0]),
      [{name:'Komponen musiman STL, periode 12 bulan',values:monthly.map(values=>values.reduce((x,y)=>x+y)/values.length)}]);
    renderOutlook(crop,a);
    byId('test-score-values').textContent='Galat SARIMA '+fmt(a.mape)+'% · Galat pembanding musiman '+fmt(a.baselineMape)+'%';
    byId('forecast-score').textContent='Model SARIMA (0,1,0)(1,0,0)₁₂ pada log harga dilatih hingga '+periods[last-12]+'. MAPE selama 12 bulan berikutnya sebesar '+fmt(a.mape)+'%, dibanding '+fmt(a.baselineMape)+'% bila memakai harga bulan yang sama tahun sebelumnya.';
    const {insights,recs}=story(crop,a,periods);
    list('insights',insights);
    list('recommendations',recs);
    byId('story-crop').textContent=crop;
    const peakLink=byId('peak-map');
    peakLink.textContent='Lihat bulan paling timpang di peta ('+periods[peak]+') →';
    peakLink.onclick=()=>showWfpMonth(crop,a.months[peak]);
    byId('clusters').replaceChildren(...a.groups.map((g,i)=>{
      const box=document.createElement('section'), title=document.createElement('h4'), names=document.createElement('p');
      title.textContent='Kelompok '+(i+1)+' · '+g.provinces.length+' provinsi · '+fmt(g.relative)+'× median';
      const provinces=g.provinces.map(name=>name.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()).replace('Dki ','DKI '));
      for(const name of provinces){const member=document.createElement('span');member.textContent=name;names.append(member);}
      box.append(title,names);
      return box;
    }));
    const table=document.createElement('table');
    const headers=table.createTHead().insertRow();
    ['Jumlah kelompok','Inersia','Silhouette'].forEach(title=>{const th=document.createElement('th');th.textContent=title;headers.append(th);});
    const body=table.createTBody();
    a.scores.forEach(s=>{const row=body.insertRow();[s.k,fmt(s.inertia),s.silhouette.toLocaleString('id-ID',{maximumFractionDigits:4})].forEach(v=>row.insertCell().textContent=v);});
    byId('cluster-scores').replaceChildren(table);
  }

  const sorted=Object.entries(catalog).sort(([,a],[,b])=>b.volatility-a.volatility);
  const bars=byId('vol-chart');
  for(const [name,a] of sorted){
    const row=document.createElement('div'), label=document.createElement('span'), bar=document.createElement('i');
    const value=document.createElement('strong');
    label.textContent=name; value.textContent=fmt(a.volatility)+'%';
    row.title=idMonth(a.months[0])+' – '+idMonth(a.months.at(-1));
    bar.style.width=100*a.volatility/sorted[0][1].volatility+'%';
    row.append(label,value,bar);bars.append(row);
    select.add(new Option(name,name));
  }
  select.value='Beras Medium';
  select.addEventListener('change',render);
  window.matchMedia('(max-width:600px)').addEventListener('change',render);
  const desktop = matchMedia('(min-width:1024px)');
  const main = document.querySelector("main");
  const header = document.querySelector(".page-header");
  function syncHeader(){
    header.classList.toggle("is-scrolled", !desktop.matches && main.scrollTop > 0);
  }
  main.addEventListener("scroll",syncHeader,{passive:true});
  const links = [...document.querySelectorAll('.rail a')];
  const analysisPanel = document.querySelector('.analysis-panel');
  const dataPanel = byId('tentang-data');
  const sections = links.map(link => document.querySelector(link.hash));
  function markActive(key){
    links.forEach(link=>{
      const active = link.hash === '#'+key || (key === 'analysis-title' && link.hash === '#ringkasan') || (key === 'tentang-data' && link.hash === '#cakupan');
      if(active){
        link.setAttribute('aria-current','location');
        const group = link.closest('details');
        if(group) group.open = true;
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }
  function syncScrolledSection(){
    if(!desktop.matches) return;
    const panel = [analysisPanel,dataPanel].find(item=>!item.hidden);
    if(desktop.matches && !panel) return;
    const candidates = panel ? sections.filter(section=>panel.contains(section)) : sections;
    const boundary = panel ? panel.getBoundingClientRect().top + 32 : 42;
    const scroller = panel || document.scrollingElement;
    const atEnd = scroller.scrollTop > 0 && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
    const current = atEnd ? candidates.at(-1) : candidates.filter(section=>section.getBoundingClientRect().top <= boundary).at(-1) || candidates[0];
    markActive(current.id);
    if(location.hash !== '#'+current.id) history.replaceState(history.state,'','#'+current.id);
  }
  let scrollFrame = 0;
  function onScroll(){
    if(scrollFrame) return;
    scrollFrame = requestAnimationFrame(()=>{ scrollFrame=0; syncScrolledSection(); });
  }
  for(const container of [analysisPanel,dataPanel,window]) container.addEventListener('scroll',onScroll,{passive:true});
  function navigate(){
    const key = location.hash.slice(1) || 'map-title';
    const target = document.getElementById(key);
    const panel = target?.closest('.analysis-panel,#tentang-data');
    for(const section of document.querySelectorAll('.analysis-panel,#tentang-data')){
      section.hidden = section !== panel;
    }
    const mobile = !desktop.matches;
    document.querySelector('.workspace').hidden = mobile && !!panel;
    markActive(panel ? key : 'map-title');
    const active = links.find(link=>link.hasAttribute('aria-current'));
    for(const section of document.querySelectorAll('.analysis-view,#cakupan,#metode')){
      section.hidden = mobile && active && section !== document.querySelector(active.hash);
    }
    if(mobile){
      main.scrollTop = 0;
      active?.scrollIntoView({block:'nearest',inline:'center'});
    }
    syncHeader();
    if(panel && desktop.matches){
      requestAnimationFrame(()=>{
        if(key === 'ringkasan' || key === 'analysis-title' || key === 'cakupan' || key === 'tentang-data'){
          panel.scrollTop = 0;
        } else {
          target?.scrollIntoView({block:'start'});
        }
      });
    }
  }
  window.addEventListener('hashchange',navigate);
  desktop.addEventListener('change',navigate);
  render();
  navigate();
})();
