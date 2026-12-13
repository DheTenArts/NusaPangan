function createIslandRelief() {
  function bytes(encoded) {
    return Uint8Array.from(atob(encoded), char => char.charCodeAt(0)).buffer;
  }
  const packed = new Int16Array(bytes(RELIEF_VERTICES));
  const indices = new Uint16Array(bytes(RELIEF_INDICES));
  const vertices = [];
  for (let n=0; n<packed.length; n+=3) {
    vertices.push([packed[n]/1000, .36+packed[n+1]*.00055, packed[n+2]/1000]);
  }
  const normals = vertices.map(()=>[0,0,0]);
  const triangles = [];
  for (let n=0; n<indices.length; n+=3) {
    const a=vertices[indices[n]], b=vertices[indices[n+1]], c=vertices[indices[n+2]];
    const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
    const vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
    if (Math.abs(ny)<1e-9) continue;
    for (let k=0; k<3; k++) {
      const normal=normals[indices[n+k]];
      normal[0]+=nx*Math.sign(ny);
      normal[1]+=Math.abs(ny);
      normal[2]+=nz*Math.sign(ny);
    }
    triangles.push({points:[a,b,c]});
  }
  // Shared vertex lighting blends across mesh edges, even at close zoom.
  const colors=new Map();
  vertices.forEach((point,i)=>{
    const [x,y,z]=normals[i];
    const light=(.80*y-.48*x-.36*z)/(Math.hypot(x,y,z)||1);
    const high=Math.min(1,(point[1]-.36)/1.7);
    const shade=.77+.29*light;
    colors.set(point,[(.78+.16*high)*shade,(.74+.15*high)*shade,(.64+.18*high)*shade]);
  });
  for (const tri of triangles) {
    tri.colors=tri.points.map(p=>colors.get(p));
    const rgb=tri.colors[0].map((_,i)=>Math.round(85*(tri.colors[0][i]+tri.colors[1][i]+tri.colors[2][i])));
    tri.css='rgb('+rgb.join(',')+')';
  }
  return triangles;
}

// Immutable coastline mesh; the camera is the only per-frame geometry input.
function createTerrainRenderer(rings, relief) {
  const layer = document.createElement('canvas');
  const gl = layer.getContext('webgl', {alpha:true, depth:true, antialias:true});
  if (!gl) return;
  const program = gl.createProgram();
  function shader(type, source) {
    const part = gl.createShader(type);
    gl.shaderSource(part, source);
    gl.compileShader(part);
    gl.attachShader(program, part);
  }
  shader(gl.VERTEX_SHADER, `
    attribute vec3 pos, tint;
    uniform vec4 rotation, fit;
    uniform vec2 viewport;
    varying vec3 color;
    varying vec3 world;
    void main(){
      float x=pos.x*rotation.x-pos.z*rotation.y;
      float z=pos.x*rotation.y+pos.z*rotation.x;
      float depth=z*rotation.z+pos.y*rotation.w;
      float y=z*rotation.w-pos.y*rotation.z;
      float w=1.0-depth/91.0;
      vec2 screen=(vec2(x,y)-fit.xy*w)*fit.z/viewport*2.0;
      gl_Position=vec4(screen.x,-screen.y,-depth/70.0,w);
      color=tint;
      world=pos;
    }`);
  shader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec3 color;
    varying vec3 world;
    void main(){
      vec3 material=color;
      if (world.y < .35) {
        float seam=smoothstep(.05,.0+0.065,abs(world.y+.26));
        material*=mix(.8,1.,seam);
      }
      gl_FragColor=vec4(material,1.0);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const data=[];
  function vertex(p,y,c){ data.push(p[0],y,p[2],...c); }
  for (const {points, colors} of relief) {
    points.forEach((point,i)=>vertex(point,point[1],colors[i]));
  }
  rings.forEach(ring=>{
    const winding=Math.sign(ring.reduce((a,p,j)=>{
      const q=ring[(j+1)%ring.length];
      return a+p[0]*q[2]-q[0]*p[2];
    },0));
    ring.forEach((p,j)=>{
      const q=ring[(j+1)%ring.length], dx=q[0]-p[0], dz=q[2]-p[2];
      const light=.55+.38*winding*(dx*.8-dz*.6)/(Math.hypot(dx,dz)||1);
      for(const [a,y] of [[p,.36],[q,.36],[q,-.57],[p,.36],[q,-.57],[p,-.57]]){
        const t=light*(y>0?1:.62);
        vertex(a,y,[.32+.27*t,.34+.23*t,.24+.19*t]);
      }
    });
  });
  const count=data.length/6;
  // Trace the upper shoreline in the same depth buffer as the terrain.
  for (const ring of rings) {
    ring.forEach((point, index) => {
      vertex(point,.38,[.94,.88,.67]);
      vertex(ring[(index+1)%ring.length],.38,[.94,.88,.67]);
    });
  }
  const coastCount=data.length/6-count;
  const terrainBuffer=gl.createBuffer();
  const pillarBuffer=gl.createBuffer();
  let uploadedPillars;
  gl.bindBuffer(gl.ARRAY_BUFFER,terrainBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  const position=gl.getAttribLocation(program,'pos');
  const tint=gl.getAttribLocation(program,'tint');
  gl.enableVertexAttribArray(position);
  gl.enableVertexAttribArray(tint);
  function useBuffer(buffer) {
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.vertexAttribPointer(position,3,gl.FLOAT,false,24,0);
    gl.vertexAttribPointer(tint,3,gl.FLOAT,false,24,12);
  }
  const uniform=name=>gl.getUniformLocation(program,name);
  const rotation=uniform('rotation'), fit=uniform('fit'), viewport=uniform('viewport');
  gl.enable(gl.DEPTH_TEST);
  return function render(ctx,w,h,ratio,angles,cx,cy,scale,pillars){
    if(gl.isContextLost()) return false;
    if(layer.width!==Math.round(w*ratio)||layer.height!==Math.round(h*ratio)){
      layer.width=Math.round(w*ratio); layer.height=Math.round(h*ratio);
    }
    gl.viewport(0,0,layer.width,layer.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4fv(rotation,angles);
    gl.uniform4f(fit,cx,cy,scale,0);
    gl.uniform2f(viewport,w,h);
    useBuffer(terrainBuffer);
    gl.drawArrays(gl.TRIANGLES,0,count);
    gl.drawArrays(gl.LINES,count,coastCount);
    useBuffer(pillarBuffer);
    if (uploadedPillars !== pillars) {
      gl.bufferData(gl.ARRAY_BUFFER,pillars,gl.DYNAMIC_DRAW);
      uploadedPillars=pillars;
    }
    gl.drawArrays(gl.TRIANGLES,0,pillars.length/6);
    ctx.drawImage(layer,0,0,w,h);
    return true;
  };
}
