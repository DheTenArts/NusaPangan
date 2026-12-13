(() => {
  Chart.defaults.font.family='Helvetica, Arial, sans-serif';
  const catalog = historicalAnalysis;
  const select = document.getElementById('analysis-crop');
  const byId = id => document.getElementById(id);
  const fmt = value => value.toLocaleString('id-ID', {maximumFractionDigits:2});
  const idMonth = key => new Date(key+'-01T00:00:00Z').toLocaleDateString('id-ID', {month:'short',year:'numeric',timeZone:'UTC'});
  const colors = ['#0D3E7C','#6C44D9','#1579E6'];

  function list(id, lines) {
    byId(id).replaceChildren(...lines.map(line => {
      const li=document.createElement('li');
      li.textContent=line;
      return li;
    }));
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
    const blue='#1579e6', purple='#6c44d9';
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
        gradient.addColorStop(0,s.forecast?'#9671f63d':'#5baff956');
        gradient.addColorStop(1,'#eaf6ff08');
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
      plugins:{legend:{display:false},tooltip:{filter:item=>realPoint(series[item.datasetIndex],item.dataIndex),backgroundColor:'#0a1f44',padding:12,cornerRadius:9,
        callbacks:{label:item=>item.dataset.label+' · '+price(item.parsed.y)}}},
      scales:{
        x:{grid:{display:false},border:{display:false},ticks:{maxRotation:0,maxTicksLimit:seasonal?6:5,color:'#455873'}},
        y:{beginAtZero:seasonal,grace:'5%',border:{display:false},grid:{color:ctx=>ctx.tick.value===0?'#829ac6':'#dfe7f2'},
          title:{display:true,text:unit,color:'#455873'},ticks:{maxTicksLimit:5,color:'#455873',callback:v=>fmt(v)}}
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
    const root=byId('future-values');
    root.replaceChildren();
    for(const start of [0,6]){
      const table=document.createElement('table');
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
    const tones=['#eaf6ff','#b9deff','#a69bea','#7153bd','#402478'];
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
        td.style.backgroundColor=tones[level];
        td.style.color=level>=3?'white':'#0a1f44';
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
    list('insights',[
      'Disparitas tertinggi terjadi pada '+periods[peak]+'. CV mencapai '+fmt(a.cv[peak])+'% dan harga termahal '+fmt(a.ratio[peak])+' kali harga termurah di antara '+a.coverage[peak]+' provinsi teramati.',
      'Pada '+periods[last]+', median '+crop+' mencapai Rp'+fmt(a.observed[last])+'/kg. Volatilitas bulanan sepanjang seri sebesar '+fmt(a.volatility)+'%.',
      'Dalam uji 12 bulan, '+(a.mape<a.baselineMape?'SARIMA menghasilkan galat lebih kecil daripada baseline.':a.mape>a.baselineMape?'baseline musiman menghasilkan galat lebih kecil daripada SARIMA.':'kedua metode memiliki MAPE yang sama setelah pembulatan.')
    ]);
    const peakMonth=a.months[peak];
    const peakPrices=mapCatalog.WFP[crop+'|kg'][peakMonth];
    const highest=Math.max(...Object.values(peakPrices));
    const leaders=mapPoints.filter(point=>peakPrices[point.code]===highest);
    const location=leaders[0].name+(leaders.length>1?' dan '+(leaders.length-1)+' provinsi lain':'');
    const peakLink=byId('peak-map');
    peakLink.textContent='Lihat peta '+periods[peak]+' →';
    peakLink.onclick=()=>showWfpMonth(crop,peakMonth);
    list('recommendations',[
      'Awali pemeriksaan di '+location+', dengan harga tertinggi Rp'+fmt(highest)+'/kg pada '+periods[peak]+'. Bandingkan catatan pasar setempat sebelum menyimpulkan penyebab selisih.',
      'Untuk perencanaan jangka pendek '+crop+', gunakan '+(a.mape<a.baselineMape?'SARIMA':'baseline musiman')+' sebagai pembanding awal, lalu evaluasi ulang saat data bulan berikutnya tersedia.'
    ]);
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
      const active = link.hash === '#'+key || (key === 'analysis-title' && link.hash === '#overview') || (key === 'tentang-data' && link.hash === '#cakupan');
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
        if(key === 'overview' || key === 'analysis-title' || key === 'cakupan' || key === 'tentang-data'){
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
