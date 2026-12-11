const canvas=document.querySelector('#globe');
function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const d=Math.min(devicePixelRatio||1,2);canvas.width=w*d;canvas.height=h*d;
  const ctx=canvas.getContext('2d');ctx.scale(d,d);
  const r=Math.min(w*.43,h*.84),cx=w*.57,cy=h*.61,rad=Math.PI/180;
  function project(lon,lat){
    const l=(lon-25)*rad,b=lat*rad,tilt=25*rad;
    const x=Math.cos(b)*Math.sin(l),y=Math.sin(b)*Math.cos(tilt)-Math.cos(b)*Math.cos(l)*Math.sin(tilt),z=Math.sin(b)*Math.sin(tilt)+Math.cos(b)*Math.cos(l)*Math.cos(tilt);
    return [cx+r*(x*.96-y*.28),cy-r*(y*.96+x*.28),z];
  }
  function line(points,color,width=1){ctx.beginPath();let pen=false;for(const [lon,lat] of points){const [x,y,z]=project(lon,lat);if(z<0){pen=false;continue;}if(pen)ctx.lineTo(x,y);else ctx.moveTo(x,y);pen=true;}ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
  const range=(a,b,step)=>Array.from({length:Math.floor((b-a)/step)+1},(_,i)=>a+i*step);
  ctx.beginPath();ctx.arc(cx,cy,r,0,2*Math.PI);const g=ctx.createRadialGradient(cx-r*.4,cy-r*.6,0,cx,cy,r);g.addColorStop(0,'#f9f5ff');g.addColorStop(1,'#c4addc');ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='#a38ab9';ctx.stroke();
  for(const lat of range(-75,75,15))line(range(-180,180,3).map(l=>[l,lat]),'#9076a988',.7);
  for(const lon of range(-180,165,15))line(range(-90,90,2).map(b=>[lon,b]),'#9076a988',.7);
  const routes=[[[-50,23],[-8,54],[20,50]],[[20,50],[43,61],[67,24]],[[67,24],[78,6],[104,1]],[[20,50],[0,19],[22,-24]]];
  for(const [a,b,c] of routes){
    const points=range(0,100,2).map(v=>{let t=v/100;return [0,1].map(i=>(1-t)**2*a[i]+2*(1-t)*t*b[i]+t*t*c[i]);});
    line(points,'#79549a',1.6);
    for(const p of [a,c]){const [x,y,z]=project(...p);if(z<0)continue;ctx.beginPath();ctx.arc(x,y,4.6,0,2*Math.PI);ctx.strokeStyle='#75508e';ctx.stroke();ctx.beginPath();ctx.arc(x,y,2,0,2*Math.PI);ctx.fillStyle='#694181';ctx.fill();}
  }
}
new ResizeObserver(draw).observe(canvas);draw();
