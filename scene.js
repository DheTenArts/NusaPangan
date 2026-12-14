// Equal-width price bands within the active commodity, source and month.
const priceBands = ['#397e99','#55ad9a','#e7bb56','#e77b37','#b93435'];
function priceTint(value, low, high) {
  if (!Number.isFinite(value)) return '#929aa9';
  if (low === high) return priceBands[2];
  return priceBands[Math.min(4, Math.floor(5*(value-low)/(high-low)))];
}

function createPriceMap(canvas, onSelect, formatPrice) {
  const ctx = canvas.getContext('2d');
  const tooltip = document.getElementById('tooltip');
  const home = { yaw: -0.30, tilt: 0.83, zoom: 1, panX: 0, panY: 0 };
  const camera = { ...home };
  const terrain = LAND.filter(ring => ring.length >= 3).map(ring =>
    ring.map(([lon, lat]) => [lon - 117.6, 0, (-lat - 2.3) * 1.13])
  );
  // Limit path complexity during drags, especially on devices without WebGL.
  const previewTerrain = terrain.map(ring => {
    const step = Math.ceil(ring.length / 100);
    return step === 1 ? ring : ring.filter((_, index) => index % step === 0);
  });
  // Perspective extrema of the land plane lie on its convex hull.
  const sorted = terrain.flat().sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  function halfHull(points) {
    const hull = [];
    for (const point of points) {
      while (hull.length >= 2) {
        const a = hull[hull.length - 2], b = hull[hull.length - 1];
        if ((b[0] - a[0]) * (point[2] - a[2]) > (b[2] - a[2]) * (point[0] - a[0])) break;
        hull.pop();
      }
      hull.push(point);
    }
    return hull.slice(0, -1);
  }
  const outline = halfHull(sorted).concat(halfHull(sorted.reverse()));
  const relief = createIslandRelief();
  const renderTerrain = createTerrainRenderer(terrain, relief);
  const groundCache = new Map();
  function groundAt(x,z) {
    const key = x+','+z;
    if (groundCache.has(key)) return groundCache.get(key);
    let ground=.36;
    for (const {points:[a,b,c]} of relief) {
      if (x<Math.min(a[0],b[0],c[0]) || x>Math.max(a[0],b[0],c[0]) ||
          z<Math.min(a[2],b[2],c[2]) || z>Math.max(a[2],b[2],c[2])) continue;
      const dx=x-a[0], dz=z-a[2];
      const ux=b[0]-a[0], uz=b[2]-a[2], vx=c[0]-a[0], vz=c[2]-a[2];
      const det=ux*vz-uz*vx, u=(dx*vz-dz*vx)/det, v=(dz*ux-dx*uz)/det;
      if (u>=0 && v>=0 && u+v<=1) {
        ground += u*(b[1]-a[1])+v*(c[1]-a[1])+a[1]-.36;
        break;
      }
    }
    groundCache.set(key,ground);
    return ground;
  }
  const hills = relief.filter(({points}) => points.some(p => p[1]>.44));
  const pointers = new Map();
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  let manualView = false;
  let pendingDraw = 0;
  function scheduleDraw() {
    if (pendingDraw) return;
    pendingDraw = requestAnimationFrame(() => {
      pendingDraw = 0;
      draw();
    });
  }
  let columns = [];
  let pillarBuffer = new Float32Array();
  let transition;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function buildPillars(rows, progress = 1) {
    const values = rows.map(row=>row.value).filter(Number.isFinite);
    const lo = Math.min(...values), hi = Math.max(...values);
    const positions = rows.map(({point})=>[point.lon-117.6,(-point.lat-2.3)*1.13]);
    const mesh = [];
    columns = rows.map((entry,index)=>{
      const [x,z]=positions[index], ground=groundAt(x,z);
      const targetHeight=entry.value==null ? .22 : .35+4.8*entry.value/Math.max(hi,1);
      const from = transition?.from.get(entry.point.code);
      const mix = (start,end) => start+(end-start)*progress;
      const height = mix(from?.height ?? targetHeight, targetHeight);
      const top=ground+height;
      const spacing=Math.min(...positions.map(([px,pz],i)=>i===index ? Infinity : Math.max(Math.abs(px-x),Math.abs(pz-z))));
      const radius=Math.min(.32,spacing*.44);
      const body=[], shoulder=[], cap=[];
      const profile=[[-.75,-1],[.75,-1],[1,-.75],[1,.75],[.75,1],[-.75,1],[-1,.75],[-1,-.75]];
      for(const [dx,dz] of profile){
        const px=x+radius*dx,pz=z+radius*dz;
        body.push([px,Math.min(ground,groundAt(px,pz))-.035,pz]);
        shoulder.push([px,top-.075,pz]);
        cap.push([x+radius*.88*dx,top,z+radius*.88*dz]);
      }
      const faces=[];
      const color=priceTint(entry.value,lo,hi);
      const rgbBase=[1,3,5].map((start,index)=>{
        const channel=parseInt(color.slice(start,start+2),16)/255;
        return mix(from?.rgbBase[index] ?? channel,channel);
      });
      function face(points,light){
        const rgb=rgbBase.map(channel=>Math.min(1,channel*light));
        faces.push({points,color:'rgb('+rgb.map(v=>Math.round(v*255)).join(',')+')'});
        for(let i=1;i<points.length-1;i++){
          for(const p of [points[0],points[i],points[i+1]]) mesh.push(...p,...rgb);
        }
      }
      profile.forEach(([a,b],i)=>{
        const j=(i+1)%profile.length;
        const dx=profile[j][0]-a,dz=profile[j][1]-b;
        const light=.93+.09*(.5*dx-.86*dz)/Math.hypot(dx,dz);
        face([body[i],body[j],shoulder[j],shoulder[i]],light);
        face([shoulder[i],shoulder[j],cap[j],cap[i]],light+.12);
      });
      face(cap,1.14);
      return {entry,x,z,ground,top,faces,height,rgbBase};
    });
    pillarBuffer=new Float32Array(mesh);
  }
  let hasRenderedData = false;
  let entries = [];
  let selected = '';
  let hitAreas = [];
  let hovered;
  let gesture;
  let ratio = 1;
  let width = 0;
  let height = 0;

  let visible = true;
  let timer, frame, activeRank, tourStart, lastFrame, shownEntry;
  let leaderCount = 0;
  let touring = false;

  function idle(immediate = false) {
    if (transition && immediate !== true) {
      transition = undefined;
      buildPillars(entries);
      draw();
    }
    touring = false;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (activeRank) {
      activeRank = undefined;
      tooltip.hidden = true;
      draw();
    }
    if (visible && !document.hidden && !manualView && !gesture && !reducedMotion.matches) {
      timer = setTimeout(() => {
        if (gesture || manualView) return;
        hovered = undefined;
        tooltip.hidden = true;
        touring = true;
        tourStart = lastFrame = performance.now();
        frame = requestAnimationFrame(rotate);
      }, immediate === true ? 0 : 5000);
    }
  }
  function rotate(now) {
    const elapsed = now - lastFrame;
    if (elapsed >= (renderTerrain ? 32 : 65)) {
      // Sweep across the archipelago while keeping its long axis in view.
      const target = home.yaw + .39 * Math.sin((now - tourStart) / 7800);
      const delta = target - camera.yaw;
      camera.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) *
        (1 - Math.exp(-Math.min(elapsed, 150) / 950));
      lastFrame = now;
      activeRank = leaderCount ? 1 + Math.floor((now - tourStart) / 4000) % leaderCount : undefined;
      draw();
    }
    frame = requestAnimationFrame(rotate);
  }
  reducedMotion.addEventListener('change', idle);
  new IntersectionObserver(([entry]) => {
    if (visible === entry.isIntersecting) return;
    visible = entry.isIntersecting;
    idle();
    if (visible) scheduleDraw();
  }).observe(canvas);
  document.addEventListener('visibilitychange', () => {
    idle();
    if (!document.hidden) scheduleDraw();
  });

  function draw() {
    if (!width || !height || !visible || document.hidden) return;
    if (transition) {
      const t = Math.min(1, (performance.now()-transition.start)/300);
      buildPillars(entries, t*t*(3-2*t));
      if (t===1) transition=undefined;
      else if (!touring) scheduleDraw();
    }
    const cosYaw = Math.cos(camera.yaw);
    const sinYaw = Math.sin(camera.yaw);
    const cosTilt = Math.cos(camera.tilt);
    const sinTilt = Math.sin(camera.tilt);
    function view([x, elevation, z]) {
      const across = x * cosYaw - z * sinYaw;
      const worldDepth = x * sinYaw + z * cosYaw;
      const depth = worldDepth * cosTilt + elevation * sinTilt;
      const perspective = 91 / (91 - depth);
      return {
        x: across * perspective,
        y: (worldDepth * sinTilt - elevation * cosTilt) * perspective,
        depth
      };
    }
    const landBounds = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    for (const point of outline) {
      const { x, y } = view(point);
      landBounds.left = Math.min(landBounds.left, x);
      landBounds.right = Math.max(landBounds.right, x);
      landBounds.top = Math.min(landBounds.top, y);
      landBounds.bottom = Math.max(landBounds.bottom, y);
    }
    const centerX = (landBounds.left + landBounds.right) / 2;
    const centerY = (landBounds.top + landBounds.bottom - 4) / 2;
    const padding = width < 500 ? 10 : 12;
    const scale = Math.min(
      (width - 2 * padding) / (landBounds.right - landBounds.left + 1),
      (height - 2 * padding) / (landBounds.bottom - landBounds.top + 7)
    ) * camera.zoom;
    function project(point) {
      const { x, y, depth } = view(point);
      return { x: width / 2 + camera.panX + (x - centerX) * scale, y: height / 2 + camera.panY + (y - centerY) * scale, depth };
    }
    function path(points) {
      const shape = new Path2D();
      shape.moveTo(points[0].x, points[0].y);
      for (const point of points.slice(1)) shape.lineTo(point.x, point.y);
      shape.closePath();
      return shape;
    }
    function fill(shape, color) {
      ctx.fillStyle = color;
      ctx.fill(shape);
    }

    const sea = ctx.createRadialGradient(width * .48, height * .46, 5, width * .48, height * .46, width * .63);
    sea.addColorStop(0, '#36503f');
    sea.addColorStop(.58, '#283d31');
    sea.addColorStop(1, '#1b2b22');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#d3d9c51c';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let grid = -45; grid <= 45; grid += 5) {
      const segments = [
        [[grid, -0.3, -45], [grid, -0.3, 45]],
        [[-45, -0.3, grid], [45, -0.3, grid]]
      ];
      for (const [start, end] of segments) {
        const a = project(start);
        const b = project(end);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
    }
    ctx.stroke();

    // Broken wave marks follow the water plane as the map rotates.
    ctx.beginPath();
    for (let row = -4; row <= 4; row++) {
      for (let col = -5; col <= 5; col++) {
        const x = col*5.3 + 1.8*Math.sin(row*8 + col);
        const z = row*3.4 + Math.sin(col*4.2 + row);
        const a = project([x,-1.1,z]);
        const b = project([x+.32,-1.1,z-.09]);
        const c = project([x+.66,-1.1,z]);
        ctx.moveTo(a.x,a.y);
        ctx.quadraticCurveTo(b.x,b.y,c.x,c.y);
      }
    }
    ctx.strokeStyle = 'rgba(192,201,181,.18)';
    ctx.stroke();

    // Labels use sea coordinates so they follow the camera with the islands.
    ctx.font = 'italic 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#c9dccd';
    for (const [name, lon, lat] of [['Samudra Hindia', 104, -9], ['Laut Banda', 129, -5.5]]) {
      const pos = project([lon - 117.6, -.3, (-lat - 2.3) * 1.13]);
      const margin = ctx.measureText(name).width / 2 + 6;
      if (pos.x > margin && pos.x < width - margin) ctx.fillText(name, pos.x, pos.y);
    }

    // Concentric shoreline strokes evoke the engraved coasts of printed atlases.
    const moving = gesture?.moved;
    const rings = moving ? previewTerrain : terrain;
    const coast = new Path2D();
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const [x,,z] = ring[i];
        const point = project([x, -.56, z]);
        if (i === 0) coast.moveTo(point.x, point.y);
        else coast.lineTo(point.x, point.y);
      }
      coast.closePath();
    }
    ctx.save();
    ctx.lineJoin='round';
    const strokes = moving ? [[4,'#bdd9cc']] :
      [[12,'#416b6618'],[9,'#b7d4c8'],[6,'#416b6633'],[3,'#bdd9cc']];
    for (const [width, ink] of strokes) {
      ctx.lineWidth=width; ctx.strokeStyle=ink; ctx.stroke(coast);
    }
    ctx.restore();

    const surface = .36;
    const accelerated = renderTerrain?.(ctx,width,height,ratio,[cosYaw,sinYaw,cosTilt,sinTilt],
      centerX-camera.panX/scale,centerY-camera.panY/scale,scale,pillarBuffer);
    if (!accelerated) {
      const shore = -.57;
      const rim = new Path2D();
      const facesInSun = new Path2D();
      const landTops = [];
      for (const ring of rings) {
        const tops = ring.map(([x, , z]) => project([x, surface, z]));
        const bottoms = ring.map(([x, , z]) => project([x, shore, z]));
        const winding = tops.reduce((area, point, i) => {
          const next = tops[(i + 1) % tops.length];
          return area + point.x * next.y - next.x * point.y;
        }, 0);
        landTops.push(path(tops));
        for (let index = 0; index < tops.length; index++) {
          const next = (index + 1) % tops.length;
          const a = tops[index];
          const b = tops[next];
          const foot = bottoms[index];
          const facing = (b.x - a.x) * (foot.y - a.y) - (b.y - a.y) * (foot.x - a.x);
          if (facing * winding >= 0) continue;
          const face = b.y > a.y ? facesInSun : rim;
          face.moveTo(a.x, a.y);
          face.lineTo(b.x, b.y);
          face.lineTo(bottoms[next].x, bottoms[next].y);
          face.lineTo(foot.x, foot.y);
          face.closePath();
        }
      }
      fill(rim, '#586652');
      fill(facesInSun, '#939775');
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#f4dfac';
      ctx.lineWidth = .7;
      const grass = ctx.createLinearGradient(0, height * .25, width, height * .7);
      grass.addColorStop(0, '#e5d9aa');
      grass.addColorStop(1, '#c9bb8b');
      for (const shape of landTops) {
        fill(shape, grass);
        ctx.stroke(shape);
      }

      const slopes = moving ? [] : hills.map(({points,css}) => {
        const projected = points.map(project);
        return {projected,css,depth:projected.reduce((sum,p)=>sum+p.depth,0)};
      });
      slopes.sort((a,b)=>a.depth-b.depth);
      for (const slope of slopes) fill(path(slope.projected),slope.css);
    }
    const polygons = [];
    const labels = [];
    for (const {entry,x,z,ground,top,faces} of columns) {
      const active = entry.point.code === selected || entry.point.code === hovered || (activeRank && entry.rank === activeRank);
      if (active) {
        const ring = [];
        const pulse = activeRank && activeRank === entry.rank ? (Math.sin((lastFrame-tourStart)/450)+1)*.14 : 0;
        for (let i=0;i<32;i++) {
          const angle=i*Math.PI/16;
          ring.push(project([x+Math.cos(angle)*(1+pulse),ground,z+Math.sin(angle)*(1+pulse)]));
        }
        const halo=path(ring);
        fill(halo,'rgba(245,221,166,.24)');
        ctx.strokeStyle='#f4dfac';
        ctx.lineWidth=1.5;
        ctx.stroke(halo);
      }
      if (entry.rank) labels.push({...project([x,top,z]),entry});
      if (accelerated && (gesture?.moved || activeRank)) continue;
      for (const face of faces) {
        const points=face.points.map(project);
        const depth=points.reduce((sum,p)=>sum+p.depth,0)/points.length;
        polygons.push({shape:path(points),depth,entry,color:face.color});
      }
    }
    polygons.sort((first,second)=>first.depth-second.depth);
    if (!accelerated) {
      for (const face of polygons) fill(face.shape,face.color);
    }
    let tourAnchor;
    const labelHits = [];
    const placed = [];
    ctx.font = 'bold 12px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    labels.forEach(({x, y, entry}) => {
      let top = y - 14;
      while (placed.some(p => Math.abs(p.x - x) < 24 && Math.abs(p.y - top) < 23)) top -= 23;
      placed.push({x, y:top});
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, top);
      ctx.strokeStyle = '#b9deff';
      ctx.stroke();
      const badge = new Path2D();
      badge.arc(x, top, 10, 0, Math.PI * 2);
      fill(badge, activeRank === entry.rank ? '#bca6ff' : '#eaf6ff');
      ctx.fillStyle = '#163b40';
      ctx.fillText(String(entry.rank), x, top);
      labelHits.push({shape:badge, entry});
      if (activeRank === entry.rank) tourAnchor = { entry, x, top };
    });
    if (tourAnchor) showTourBubble(tourAnchor.entry, tourAnchor.x, tourAnchor.top);
    // Paint the opaque instrument above every map layer.
    const bearing = Math.atan2(sinYaw, cosYaw * sinTilt);
    ctx.save();
    ctx.translate(32, height - 32);
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#163b40';
    ctx.fill();
    ctx.strokeStyle = '#b9deff';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.save();
    ctx.rotate(bearing);
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(4, 7);
    ctx.lineTo(0, 4);
    ctx.lineTo(-4, 7);
    ctx.closePath();
    ctx.fillStyle = '#f4dfac';
    ctx.fill();
    ctx.restore();
    ctx.font = 'bold 9px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText('U', 17 * Math.sin(bearing), -17 * Math.cos(bearing));
    ctx.restore();
    hitAreas = labelHits.concat(polygons.reverse());
  }

  function setTooltipContent(entry) {
    if (shownEntry !== entry) {
      const title = document.createElement('strong');
      const price = document.createElement('b');
      const meta = document.createElement('small');
      title.textContent = (entry.rank ? '#' + entry.rank + ' · ' : '') + entry.point.name;
      price.textContent = formatPrice(entry.value, entry.unit);
      meta.textContent = document.getElementById('commodity').selectedOptions[0].text + ' · ' + entry.caption;
      tooltip.replaceChildren(title, price, meta);
      shownEntry = entry;
    }
    tooltip.hidden = false;
  }
  function showTooltip(entry, x, y) {
    setTooltipContent(entry);
    tooltip.style.left = `${canvas.offsetLeft + Math.max(8, Math.min(x + 12, width - tooltip.offsetWidth - 8))}px`;
    tooltip.style.top = `${Math.max(8, y - tooltip.offsetHeight - 10)}px`;
  }
  function showTourBubble(entry, x, y) {
    setTooltipContent(entry);
    const w = tooltip.offsetWidth, h = tooltip.offsetHeight;
    const gap = 28;
    const roomRight = width - x > w + gap + 8;
    const roomLeft = x > w + gap + 8;
    let left, top, baseX, baseY, tipX = x, tipY = y;
    const side = roomRight || roomLeft;
    if (side) {
      left = roomRight ? x + gap : x - gap - w;
      top = clamp(y - h * .6, 8, height - h - 8);
      baseX = roomRight ? left : left + w;
      baseY = clamp(y, top + 14, top + h - 14);
      tipX += roomRight ? 10 : -10;
    } else {
      const above = y > h + gap + 8;
      left = clamp(x - w / 2, 8, width - w - 8);
      top = clamp(above ? y - h - gap : y + gap, 8, height - h - 8);
      baseX = clamp(x, left + 14, left + w - 14);
      baseY = above ? top + h : top;
      tipY += above ? -10 : 10;
    }
    tooltip.style.left = (canvas.offsetLeft + left) + 'px';
    tooltip.style.top = top + 'px';
    ctx.beginPath();
    ctx.moveTo(baseX - (side ? 0 : 7), baseY - (side ? 7 : 0));
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(baseX + (side ? 0 : 7), baseY + (side ? 7 : 0));
    ctx.fillStyle = '#193d3c';
    ctx.fill();
    ctx.strokeStyle = '#bca6ff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  function hideTooltip() {
    tooltip.hidden = true;
    if (hovered) {
      hovered = undefined;
      draw();
    }
  }
  function hit(event) {
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    if (Math.hypot(x - 32, y - (height - 32)) <= 24) return { x, y };
    const face = hitAreas.find(item => ctx.isPointInPath(item.shape, x * ratio, y * ratio));
    return { x, y, entry: face?.entry };
  }
  function panTo(x, y) {
    camera.panX = clamp(x, -width * .4, width * .4);
    camera.panY = clamp(y, -height * .4, height * .4);
  }
  function zoomBy(factor) {
    const previous = camera.zoom;
    camera.zoom = clamp(previous * factor, .75, 2.6);
    return camera.zoom / previous;
  }
  function adjustZoom(factor) {
    manualView = true;
    idle();
    zoomBy(factor);
    hideTooltip();
    scheduleDraw();
  }
  function reset() {
    manualView = false;
    idle();
    Object.assign(camera, home);
    hideTooltip();
    draw();
  }

  new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    panTo(camera.panX, camera.panY);
    // Cap the backing store on large, high-density displays.
    ratio = Math.min(window.devicePixelRatio || 1, renderTerrain ? 2 : 1.5, Math.sqrt(1800000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }).observe(canvas);

  function pointerPosition(event) {
    return { x: event.clientX, y: event.clientY };
  }

  function pinch(a, b) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (a.x + b.x) / 2 - bounds.left - width / 2,
      y: (a.y + b.y) / 2 - bounds.top - height / 2,
      distance: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y))
    };
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    idle();
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, pointerPosition(event));
    if (pointers.size === 1) {
      gesture = { orbit: event.pointerType !== 'mouse' || event.shiftKey, moved: false };
      hideTooltip();
    } else {
      gesture.moved = true;
      gesture.pinch = pinch(...pointers.values());
    }
  });

  canvas.addEventListener('pointermove', event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) {
      if (!gesture && event.pointerType === 'mouse') hover(event);
      return;
    }

    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    if (!gesture.moved && Math.hypot(dx, dy) < (event.pointerType === 'touch' ? 5 : 2)) return;
    gesture.moved = true;
    manualView = true;
    pointers.set(event.pointerId, pointerPosition(event));

    if (pointers.size === 2) {
      // Keep the same map point under the moving midpoint of both fingers.
      const start = gesture.pinch;
      const end = pinch(...pointers.values());
      const scale = zoomBy(end.distance / start.distance);
      panTo(end.x + (camera.panX - start.x) * scale, end.y + (camera.panY - start.y) * scale);
      gesture.pinch = end;
    } else if (gesture.orbit) {
      camera.yaw += dx * Math.PI / Math.max(width * .75, 300);
      camera.tilt = clamp(camera.tilt + dy / Math.max(220, height * .7), .38, 1.17);
    } else {
      panTo(camera.panX + dx, camera.panY + dy);
    }
    scheduleDraw();
  });

  function hover(event) {
    idle();
    const { x, y, entry } = hit(event);
    if (!entry) return hideTooltip();
    if (hovered !== entry.point.code) {
      hovered = entry.point.code;
      scheduleDraw();
    }
    showTooltip(entry, x, y);
  }

  function endPointer(event) {
    if (!pointers.delete(event.pointerId) || pointers.size) return;
    const { moved } = gesture;
    gesture = undefined;
    idle();
    if (moved) return scheduleDraw();
    if (event.type !== 'pointerup') return;
    const { entry, x, y } = hit(event);
    if (entry) {
      onSelect(entry.point.code);
      showTooltip(entry, x, y);
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, endPointer);
  }
  canvas.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'touch') hideTooltip();
  });
  canvas.addEventListener('keydown', event => {
    switch (event.key) {
      case 'ArrowLeft': camera.yaw -= .15; break;
      case 'ArrowRight': camera.yaw += .15; break;
      case 'ArrowUp': camera.tilt = Math.min(1.17, camera.tilt + .10); break;
      case 'ArrowDown': camera.tilt = Math.max(.38, camera.tilt - .10); break;
      default: return;
    }
    event.preventDefault();
    manualView = true;
    idle();
    hideTooltip();
    scheduleDraw();
  });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1);
    adjustZoom(Math.exp(-Math.max(-200, Math.min(200, pixels)) * .0018));
  }, { passive: false });
  document.getElementById('zoom-in').onclick = () => adjustZoom(1.2);
  document.getElementById('zoom-out').onclick = () => adjustZoom(1 / 1.2);
  document.getElementById('home-view').onclick = reset;
  document.getElementById('reset-view').onclick = reset;

  return (nextEntries, nextSelected, periodChanged = false) => {
    if (!periodChanged) idle(!hasRenderedData);
    else if (!touring && !gesture) idle(true);
    hasRenderedData = true;
    transition = periodChanged && !gesture && !reducedMotion.matches && visible && !document.hidden
      ? {start:performance.now(), from:new Map(columns.map(c=>[c.entry.point.code,c]))}
      : undefined;
    entries = nextEntries;
    if (!transition) buildPillars(entries);
    leaderCount = entries.filter(entry => entry.rank).length;
    selected = nextSelected;
    hovered = undefined;
    tooltip.hidden = true;
    draw();
  };
}
