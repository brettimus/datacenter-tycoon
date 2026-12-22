export const N=54
export const pos=(x:number,y:number)=>y*N+x
export type Terrain='meadow'|'road'|'bridge'|'river'|'field'|'lot'|'trees'
export type Tile={x:number,y:number,ground:Terrain,kind:string,size:number,seed:number}
export function random(i:number){
 i=Math.imul(i^(i>>>16),0x7feb352d)
 i=Math.imul(i^(i>>>15),0x846ca68b)
 return ((i^(i>>>16))>>>0)/4294967296
}

export function makeWorld(seed=0){
 const tiles:Tile[]=[]
 const rand=(n:number)=>random(n+seed*9787+7)
 const road=(x:number,y:number)=>y===29 || x===31 || x===14 || y===12 || (x>=31 && (y===23||y===35)) || (x===36 && y>=23 && y<=35)
 function water(x:number,y:number){
   const bank=17+Math.round(Math.sin(y*.34+1.5)+.6*Math.cos(y*.55))
   return x>=bank && x<=bank+1+(y%9<3?1:0)
 }
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=pos(x,y),v=rand(i)
  const ground:Terrain=road(x,y)?(water(x,y)?'bridge':'road'):water(x,y)?'river':
    ((x>20&&x<30&&y>=6&&y<11)||(x>=22&&x<30&&y>=32&&y<=36)||(x>=7&&x<=12&&y>=22&&y<=27)||(x>=33&&x<=39&&y>=15&&y<=20))?'field':'meadow'
  tiles.push({x,y,ground,kind:'',size:1,seed:Math.floor(v*65536)})
 }
 const put=(x:number,y:number,kind:string,size=1,ground:Terrain='lot')=>{
   if(x<0||y<0||x+size>N||y+size>N)return
   for(let j=0;j<size;j++)for(let i=0;i<size;i++) if(tiles[pos(x+i,y+j)].ground!=='meadow')return
   for(let j=0;j<size;j++)for(let i=0;i<size;i++) tiles[pos(x+i,y+j)].ground=ground
   Object.assign(tiles[pos(x,y)],{kind,size})
 }
 put(32,26,'townhall',2)
 put(32,24,'watertower')
 put(34,28,'shop')
 put(32,30,'church')
 put(27,30,'barn',2)
 put(28,15,'barn',2)
 put(11,26,'barn',2)
 put(15,28,'watertower')
 put(13,23,'church')
 put(30,21,'watertower')
 for(const t of tiles){
   const {x,y}=t,i=pos(x,y)
   if(t.ground==='field' && rand(i+45)>.979)t.kind='tractor'
   const inTown=(x>=32&&x<=42&&y>=21&&y<=39)||(x<=15 && x>7 && y>=21&&y<=34)||(y===11 && x>=22) || (y===30&&x>=29&&x<=37)
   if(inTown && rand(i+534)>.18&& (road(x+1,y)||road(x-1,y)||road(x,y-1)||road(x,y+1)))put(x,y,rand(i+467)>.78?'shop':'house')
 }
 for(const t of tiles){
   const {x,y}=t,i=pos(x,y)
   if(t.ground!=='meadow'||(x>=21&&x<=28&&y>=20&&y<=28)||(x>=23&&x<=25&&y>=16&&y<=20)) continue
   const near=water(x-1,y)||water(x+1,y)
   const woods=(Math.cos(x*.7+y*.34)+Math.sin(y*.63+seed)+Math.cos(x*.52-y*.55))*.14
   if(rand(i+251)<(near?.58:x>=30&&x<=37&&y>=21&&y<=35?.22:.32+woods)){
     const v=rand(i+3344)
     put(x,y,near&&v<.35?'willow':v<.07?'rock':v<.16?'shrubs':v<.55?'pine':'oak',1,'trees')
   }
 }
 return tiles
}
