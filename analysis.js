(() => {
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
    const ns='http://www.w3.org/2000/svg';
    function node(tag, attrs, content) {
      const el=document.createElementNS(ns,tag);
      Object.entries(attrs).forEach(([key,val])=>el.setAttribute(key,val));
      if(content!=null) el.textContent=content;
      return el;
    }
    const all=series.flatMap(s=>s.values.filter(Number.isFinite));
    const min=Math.min(...all), max=Math.max(...all);
    const padding=min===max ? Math.max(Math.abs(min)*0.01,1) : 0;
    const low=min-padding, high=max+padding;
    const chartWidth=window.matchMedia('(max-width:600px)').matches ? 372 : 508;
    const left=77, right=chartWidth-16;
    const x=i=>left+i*(right-left)/Math.max(1,periods.length-1);
    const y=v=>132-(v-low)*108/(high-low||1);
    const svg=node('svg',{viewBox:'0 0 '+chartWidth+' 162',role:'img','aria-label':root.parentElement.querySelector('h3').textContent+' · '+periods[0]+' – '+periods.at(-1)});
    for(let i=0;i<3;i++){
      const v=low+(high-low)*i/2;
      svg.append(node('line',{x1:left,x2:right,y1:y(v),y2:y(v),stroke:'#dadff0'}),node('text',{x:left-7,y:y(v)+4,'text-anchor':'end'},fmt(id==='forecast-chart'?Math.round(v):Math.round(v*10)/10)));
    }
    for(const i of [0,Math.floor(periods.length/2),periods.length-1]){
      svg.append(node('text',{x:x(i),y:154,'text-anchor':i===0?'start':i===periods.length-1?'end':'middle'},periods[i]));
    }
    const legend=document.createElement('div');
    legend.className='series-key';
    series.forEach((s,k)=>{
      let path='', start=true;
      s.values.forEach((v,i)=>{
        if(v==null){start=true; return;}
        path+=(start?'M':'L')+x(i)+' '+y(v)+' ';
        start=false;
      });
      svg.append(node('path',{d:path,fill:'none',stroke:s.forecast?colors[1]:colors[k],'stroke-width':2.4,'stroke-dasharray':k||s.forecast?'6 3':'none'}));
      const label=document.createElement('span');
      label.style.color=s.forecast?colors[1]:colors[k];
      if(s.forecast) label.classList.add('forecast-key');
      label.textContent=s.name;
      legend.append(label);
    });
    root.replaceChildren(svg,legend);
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
      series.push({name:'Proyeksi SARIMA',values:line,forecast:true});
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
    const maximum=Math.max(...a.cv);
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
        const intensity=a.cv[i]/maximum;
        td.style.backgroundColor='hsl('+(210+44*intensity)+' 62% '+(96-62*intensity)+'%)';
        td.style.color=intensity>.68?'white':'#0A1F44';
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
      names.textContent=g.provinces.map(name=>name.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()).replace('Dki ','DKI ')).join(', ');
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
  const switches=[...document.querySelectorAll('.view-switch button')];
  for(const button of switches) button.addEventListener('click',()=>{
    for(const item of switches){
      const active=item===button;
      item.setAttribute('aria-pressed',String(active));
      byId(item.getAttribute('aria-controls')).hidden=!active;
    }
  });
  const pageLinks = document.querySelectorAll('.site-nav a');
  const pages = [...document.querySelectorAll('[data-page]')];
  function showPage() {
    const requested = location.hash.slice(1);
    const page = pages.find(item=>item.dataset.page===requested) || pages[0];
    for(const item of pages) item.hidden=item!==page;
    for(const link of pageLinks){
      if(link.hash.slice(1)===page.dataset.page) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    window.scrollTo(0,0);
  }
  window.addEventListener('hashchange',showPage);
  showPage();
  select.value='Beras Medium';
  select.addEventListener('change',render);
  window.matchMedia('(max-width:600px)').addEventListener('change',render);
  render();
})();
