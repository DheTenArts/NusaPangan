const $ = id => document.getElementById(id);
const source = $('source');
const commodity = $('commodity');
const province = $('province');
const monthSlider = $('month');
let dates = [];
let yearDates = [];
let activeMonth;
const priceIndex = new Map(prices.map(row => [row.slice(0, 3).join('|'), row]));
const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const monthFormat = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const amount = value => `Rp${number.format(value)}`;
const formatPrice = (value, unit) => value == null ? 'Tidak tercatat' : `${amount(value)}/${unit}`;
const formatMonth = value => monthFormat.format(new Date(`${value}-01T00:00:00Z`));
const points = [...mapPoints].sort((a, b) => a.name.localeCompare(b.name, 'id'));

function setOptions(select, values, preferred = select.value) {
  select.replaceChildren(...values.map(([key, label]) => new Option(label, key)));
  if (values.some(([key]) => key === preferred)) select.value = preferred;
}
function selectProvince(code) {
  province.value = code;
  refresh();
}
function products() {
  return mapCatalog[source.value];
}
function availablePoints() {
  const currentPapua = source.value === 'Bapanas' && activeMonth >= '2024-01';
  return points.filter(point => currentPapua ? !['91', '92'].includes(point.code) : !point.code.startsWith('B'));
}
function setCommodities() {
  const options = Object.keys(products()).sort((a, b) => a.localeCompare(b, 'id'))
    .map(key => [key, key.split('|')[0]]);
  setOptions(commodity, options, commodity.value || 'Beras Medium|kg');
}
function setMonths() {
  dates = Object.keys(products()[commodity.value]).sort();
  chooseMonth(dates.includes(activeMonth) ? activeMonth : dates[dates.length - 1]);
}
function chooseMonth(date) {
  activeMonth = date;
  const year = date.slice(0, 4);
  yearDates = dates.filter(key => key.startsWith(year));
  monthSlider.max = yearDates.length - 1;
  monthSlider.value = yearDates.indexOf(date);
  monthSlider.disabled = yearDates.length === 1;
  const label = formatMonth(date);
  monthSlider.setAttribute('aria-valuetext', label);
  $('period-label').textContent = label;
  $('year-prev').disabled = yearDates[0] === dates[0];
  $('year-next').disabled = yearDates.at(-1) === dates.at(-1);
}
function moveYear(direction) {
  const years = [...new Set(dates.map(key => key.slice(0, 4)))];
  const year = years[years.indexOf(activeMonth.slice(0, 4)) + direction];
  if (!year) return;
  const target = Number(activeMonth.slice(5));
  const distance = key => Math.abs(Number(key.slice(5)) - target);
  const candidates = dates.filter(key => key.startsWith(year));
  chooseMonth(candidates.reduce((best, key) => distance(key) < distance(best) ? key : best));
  setProvinces();
  refresh(true);
}
function setProvinces() {
  setOptions(province, [['', 'Semua provinsi'], ...availablePoints().map(point => [point.code, point.name])]);
}
function showWfpMonth(crop, month) {
  source.value = 'WFP';
  setCommodities();
  commodity.value = crop + '|kg';
  setMonths();
  chooseMonth(month);
  setProvinces();
  province.value = '';
  refresh();
}

for (const [name, productsByUnit] of Object.entries(mapCatalog)) {
  const months = new Set();
  let count = 0;
  for (const series of Object.values(productsByUnit)) {
    for (const [month, values] of Object.entries(series)) {
      months.add(month);
      count += Object.keys(values).length;
    }
  }
  const sorted = [...months].sort();
  const item = document.createElement('li');
  item.textContent = name + ' · ' + formatMonth(sorted[0]) + ' – ' + formatMonth(sorted.at(-1))
    + ' · ' + number.format(count) + ' nilai harga.';
  $('source-coverage').append(item);
}
function referencePrice(series, code) {
  const toIndex = value => Number(value.slice(0, 4)) * 12 + Number(value.slice(5));
  const target = toIndex(activeMonth);
  const found = Object.keys(series).filter(key => series[key][code] != null).sort((a, b) =>
    Math.abs(toIndex(a) - target) - Math.abs(toIndex(b) - target) || a.localeCompare(b)
  )[0];
  return found && { date: found, value: series[found][code] };
}

setOptions(source, Object.keys(mapCatalog).map(key => [key, key]));
setCommodities();
setMonths();
setProvinces();
const drawMap = createPriceMap($('map'), selectProvince, formatPrice);

function showRanking(leaders, unit, low, high) {
  const rows = leaders.map(({ point, value }, index) => {
    const row = document.createElement('li');
    const button = document.createElement('button');
    const name = document.createElement('span');
    const price = document.createElement('strong');
    const track = document.createElement('span');
    const bar = document.createElement('i');
    name.textContent = `${index + 1}. ${point.name}`;
    price.textContent = formatPrice(value, unit);
    track.className = 'bar-track';
    track.setAttribute('aria-hidden', 'true');
    bar.style.width = `${100 * value / leaders[0].value}%`;
    bar.style.background=priceTint(value,low,high);
    track.append(bar);
    button.type = 'button';
    button.setAttribute('aria-pressed', String(point.code === province.value));
    button.onclick = () => { selectProvince(point.code); $('ranking').children[index].firstChild.focus({preventScroll:true}); };
    button.append(name, price, track);
    row.append(button);
    return row;
  });
  $('ranking').replaceChildren(...rows);
}

function refresh(periodChanged = false) {
  const [crop, unit] = commodity.value.split('|');
  const series = products()[commodity.value];
  const current = series[activeMonth];
  const pointsForMonth = availablePoints();
  const entries = pointsForMonth.map(point => ({
    point, unit, caption: `${source.value} · ${formatMonth(activeMonth)}`, value: current[point.code] ?? null
  }));
  const values = entries.flatMap(entry => entry.value == null ? [] : [entry.value]);
  const leaders = entries.filter(entry => Number.isFinite(entry.value))
    .sort((a, b) => b.value - a.value || a.point.name.localeCompare(b.point.name, 'id')).slice(0, 5);
  const peak=leaders[0];
  $('atlas-price').textContent=peak ? formatPrice(peak.value,unit) : '—';
  const tied=peak ? entries.filter(entry=>entry.value===peak.value).length : 0;
  const place=peak ? peak.point.name+(tied>1?' dan '+(tied-1)+' provinsi lain':'') : 'Belum ada pengamatan';
  $('atlas-location').textContent=place+' · '+crop+' · '+formatMonth(activeMonth)+' · '+source.value;
  $('ranking-period').textContent = `${crop} · ${formatMonth(activeMonth)} · ${source.value}`;
  $('scale-min').textContent = values.length ? amount(Math.min(...values)) : '—';
  $('scale-max').textContent = values.length ? amount(Math.max(...values)) : '—';
  const scale=$('price-bands');
  const low=Math.min(...values), high=Math.max(...values);
  const equal=values.length>0 && low===high;
  $('price-low-label').textContent=equal?'Semua provinsi': 'Rendah';
  $('price-high-label').hidden=equal;
  $('scale-max').hidden=equal;
  scale.style.background=equal ? priceTint(low,low,high) : 'linear-gradient(90deg,'+priceBands.map((c,i)=>c+' '+i*20+'% '+(i+1)*20+'%').join(',')+')';
  scale.hidden=!values.length;
  $('map-scale-label').textContent = `${source.value} · Rp/${unit}`;
  $('detail-caption').textContent = `${crop} · ${formatMonth(activeMonth)}`;
  const selected = entries.find(entry => entry.point.code === province.value);
  const ordered = [...values].sort((a,b)=>a-b);
  const middle = Math.floor(ordered.length/2);
  const median = ordered.length % 2 ? ordered[middle] : (ordered[middle-1]+ordered[middle])/2;
  $('hud-median').textContent = ordered.length ? formatPrice(median,unit) : '—';
  $('hud-context').textContent = source.value+' · '+formatMonth(activeMonth);
  $('hud-date').textContent = formatMonth(activeMonth);
  $('hud-high').textContent = peak ? formatPrice(peak.value,unit) : '—';
  $('hud-low').textContent = ordered.length ? formatPrice(ordered[0],unit) : '—';
  $('hud-coverage').textContent = values.length+' / '+entries.length;
  $('hud-source').textContent = source.value;
  $('hud-status').textContent = (entries.length-values.length)+' provinsi';
  $('hud-meter').hidden = selected?.value == null || !peak?.value;
  if (!$('hud-meter').hidden) $('hud-meter').value = selected.value/peak.value;
  if (selected) {
    const reference = selected.value == null ? referencePrice(series, selected.point.code) : null;
    const comparison = source.value === 'WFP' && unit === 'kg'
      ? priceIndex.get([activeMonth, selected.point.code, crop].join('|'))?.[4] : null;
    $('detail-name').textContent = selected.point.name;
    $('detail-price').textContent = formatPrice(selected.value ?? reference?.value, unit);
    $('detail-price').classList.toggle('empty', selected.value == null && !reference);
    if (reference) {
      $('detail-note').textContent = `${source.value} · ${formatMonth(reference.date)} · bulan aktif tidak tercatat`;
    } else if (selected.value == null) {
      $('detail-note').textContent = 'Seri ini belum punya observasi di provinsi tersebut.';
    } else {
      $('detail-note').textContent = comparison == null
        ? `Harga ${source.value} pada bulan aktif`
        : `WFP · Bapanas ${formatPrice(comparison, unit)}`;
    }
  } else {
    $('detail-name').textContent = `Cakupan ${source.value}`;
    $('detail-price').textContent = `${values.length} dari ${entries.length} provinsi`;
    $('detail-price').classList.remove('empty');
    $('detail-note').textContent = 'Pilih provinsi atau klik pilar untuk melihat detail harga.';
  }
  showRanking(leaders, unit, Math.min(...values), Math.max(...values));
  leaders.forEach((entry, index) => { entry.rank = index + 1; });
  drawMap(entries, province.value, periodChanged === true);
}
source.addEventListener('change', () => { setCommodities(); setMonths(); setProvinces(); refresh(); });
commodity.addEventListener('change', () => { setMonths(); setProvinces(); refresh(); });
monthSlider.addEventListener('input', () => {
  chooseMonth(yearDates[monthSlider.valueAsNumber]);
  setProvinces();
  refresh(true);
});
$('year-prev').onclick = () => moveYear(-1);
$('year-next').onclick = () => moveYear(1);
province.addEventListener('change', refresh);
$('pairs').textContent = number.format(summary.pairs);
$('mean-difference').textContent = formatPrice(summary.mean_difference, 'kg');
$('absolute-difference').textContent = formatPrice(summary.mean_absolute_difference, 'kg');
refresh();

const commandDock = document.querySelector('.workspace .filters');
if (commandDock) {
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--dock-height', `${commandDock.offsetHeight + 16}px`);
  }).observe(commandDock);
}
