import {N,pos,random,type Tile} from './world.ts'
export const point=(x:number,y:number)=>[(N+x-y)*32,(x+y+1)*16] as const
export type Ctx=CanvasRenderingContext2D
export function diamond(c:Ctx,x:number,y:number,r:number,fill:string,border=''){
 const h=r/2
 for(let j=0;j<h;j++){
   const w=2*(j+1)
   for(const v of [y-h+j,y+h-j-1]){
     if(fill){c.fillStyle=fill;c.fillRect(x-w,v,w*2,1)}
     if(border){c.fillStyle=border;c.fillRect(x-w,v,2,1);c.fillRect(x+w-2,v,2,1)}
   }
 }
}
export function line(c:Ctx,x:number,y:number,u:number,v:number,color:string,w=1){
 c.fillStyle=color
 const n=Math.max(Math.abs(x-u),Math.abs(y-v),1)
 for(let i=0;i<=n;i++)c.fillRect(Math.round(x+(u-x)*i/n),Math.round(y+(v-y)*i/n),w,w)
}
function road(c:Ctx,t:Tile,tiles:Tile[],x:number,y:number){
 const roadAt=(i:number)=>['road','bridge'].includes(tiles[i]?.ground)
 const p=pos(t.x,t.y), a=roadAt(p-1)||roadAt(p+1), b=roadAt(p-N)||roadAt(p+N)
 const bridge=t.ground==='bridge'
 for(let i=-16;i<16;i++){
   for(let j=-32;j<32;j++){
     const dx=j+.5,dy=i+.5
     if(Math.abs(dx)+2*Math.abs(dy)>32) continue
     const d=Math.min(a?Math.abs(dy-dx*.5):20,b?Math.abs(dy+dx*.5):20)
     c.fillStyle=d<12?'#737982':d<13?'#505867':d<15?'#dad3b8':bridge?'#595368':'#afb18c'
     c.fillRect(x+j,y+i,1,1)
   }
 }
 if(!a||!b){
   const f=a?1:-1
   for(let u=-12;u<16;u+=16)line(c,x+u,y+u*f/2,x+u+7,y+(u+7)*f/2,'#ffde82')
   for(const off of [-10,10]){
     line(c,x-16-off*f,y-8*f+off/2,x+15-off*f,y+7.5*f+off/2,'#c9c6b8')
   }
 }else{
   for(const sign of [-1,1])for(let i=-6;i<=6;i+=3){
     const x1=x+(10+i)*sign,y1=y+(10-i)*.5*sign
     line(c,x1,y1,x1+3*sign,y1+1.5*sign,'#ebe5ce',2)
   }
 }
 if(bridge){
   for(const f of [-1,1]){
     for(let j=0;j<4;j++)line(c,x-16+14*f,y-9-7*f-j,x+16+14*f,y+7-7*f-j,j===3?'#ece0c0':'#66596a')
     for(let j=-16;j<=16;j+=8){
       c.fillStyle='#50495a'; c.fillRect(x+j+14*f,y+j/2-7*f-7,2,7)
       c.fillStyle='#fef4d4'; c.fillRect(x+j+14*f,y+j/2-7*f-7,2,2)
     }
     line(c,x-16+14*f,y-14-7*f,x+16+14*f,y+2-7*f,'#d2824a',2)
   }
 }
}
export function drawTerrain(tiles:Tile[]){
 const canvas=document.createElement('canvas')
 canvas.width=N*64
 canvas.height=N*32
 const c=canvas.getContext('2d')!
 const wet=(i:number)=>tiles[i]?.ground==='river'||tiles[i]?.ground==='bridge'
 for(const t of tiles){
   const [x,y]=point(t.x,t.y)
   const s=t.seed
   if(t.ground==='river'||t.ground==='bridge'){
     diamond(c,x,y,32,'#409ccd')
     continue
   }
   const field=t.ground==='field'
   const g=(Math.sin(t.x*.95+t.y*.35)+Math.sin(t.x*.2-t.y*1.25))*.5
   const color=['#8fc55e','#97c95f','#9aca60','#9dce64','#a2d168','#a6d268'][Math.max(0,Math.min(5,Math.round(2.6+g*1.6+random(s)*1.6-.8)))]
   diamond(c,x,y,32,field?'#c08c4b':color,field?'':'#648e4318')
   if(field){
     const colors=t.x<15||t.y<23?['#c5953f','#e9ba49','#ffe582']:['#ab7536','#e8a43d','#ffd366']
     for(let j=-16;j<16;j+=4){
       for(let h=0;h<4;h++)line(c,x+j-16,y+j/2+8-h,x+j+14,y+j/2-7-h,colors[h%3])
       for(let i=0;i<8;i++){
         c.fillStyle=colors[2]
         c.fillRect(x+j-16+i*4,y+j/2+6-i*2-(i%2),1,2)
       }
     }
   }else{
     for(let i=0;i<11;i++){
       const u=(random(s+i*3)-.5)*27,v=(random(s+i*3+1)-.5)*27
       const a=Math.round(x+u+v),b=Math.round(y+(u-v)/2)
       c.fillStyle=i%2?'#689e465f':'#e0ec816f'
       c.fillRect(a,b,1+Math.floor(random(i+s)*3),1)
       if(i===2&&s%3===0){
         c.fillStyle='#719f3d';c.fillRect(a,b-2,1,2);c.fillRect(a+2,b-1,2,1)
         c.fillStyle=s%4===0?'#fff5cd':'#ffdf57';c.fillRect(a,b-3,2,1);c.fillRect(a+3,b-2,1,1)
       }
     }
   }
 }
 // The shallows follow the river edge. Draw them before the bridge decks.
 for(const t of tiles){
   const [x,y]=point(t.x,t.y)
   if(t.ground!=='river')continue
   const p=pos(t.x,t.y)
   for(const [delta,dx,dy] of [[-1,-1,-1],[1,1,1],[-N,1,-1],[N,-1,1]]){
     if(wet(p+delta)) continue
     for(let i=-1;i<34;i++){
       const a=x+i*dx,b=y+Math.round((32-i)*dy/2)
       const f=random(i+t.seed)
       for(let j=10+Math.round(f*2);j>=0;j--){
         c.fillStyle=j>9?'#4aabd2':j>6?'#5abdd1':j>4?'#76d6d3':j===4?'#cef0c6':j>1?'#e4c57e':dy<0?'#a78350':'#aec762'
         c.fillRect(a,b-dy*j,2,1)
       }
       if(f<.18){
         c.fillStyle='#6d9b40';c.fillRect(a,b-2,2,4);c.fillStyle='#b9da63';c.fillRect(a,b-3,1,3)
       }
     }
   }
   for(let i=0;i<9;i++){
     c.fillStyle=i%2?'#6dc8da':'#348cc4'
     c.fillRect(x+Math.round(random(t.seed+i)*24-12),y+Math.floor(random(t.seed-i)*14-7),i%4+2,1)
   }
 }
 for(const t of tiles)if(t.ground==='bridge'||t.ground==='road')road(c,t,tiles,...point(t.x,t.y))
 return canvas
}
export function car(c:Ctx,x:number,y:number,d:number,hue:string,van:boolean){
 c.save();c.translate(x,y)
 if(d<0)c.scale(-1,1)
 const box=(a:number,b:number,w:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(a,b,w,h)}
 const ink='#303341'
 for(let i=-9;i<9;i++){
  const h=Math.floor(i*.5)
  box(i,h-3,2,7,'#31304360')
  box(i,h-6,1,8,ink)
  box(i,h-5,1,6,hue)
  box(i,h-6,1,1,'#ffefcc')
  if(i>=-7&&i<=3){
    const j=van&&i<=-1?6:3
    box(i,h-6-j,1,j+2,ink)
    box(i,h-5-j,1,j,van&&i<=-1?'#e9e9dc':'#83cbd5')
    box(i,h-6-j,2,2,van?'#fff8df':hue)
  }
 }
 for(const i of [-6,5]){
   const h=Math.round(i*.5)
   box(i,h-1,4,4,ink); box(i+1,h,2,2,'#a5abba')
 }
 box(8,-1,2,2,'#fff6b8');box(-9,-7,1,2,'#f54439')
 c.restore()
}
