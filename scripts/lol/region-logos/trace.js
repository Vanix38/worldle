// Vectorise les symboles extraits par extract.py (npm i potrace@2).
const potrace=require('potrace');const fs=require('fs');
const colors={bandle:'#A9B51F',bilgewater:'#C4502A',demacia:'#2F5DA8',freljord:'#2E9BD0',ionia:'#D2527C',ixtal:'#1E8A5A',noxus:'#B3202A',piltover:'#D98A1E',"iles-obscures":'#109C8E',shurima:'#D1A10F',targon:'#5948D0',neant:'#8A2BBE',zaun:'#5FA12A'};
const [work,out]=process.argv.slice(2);
(async()=>{for(const [n,c] of Object.entries(colors)){
 await new Promise((res,rej)=>potrace.trace(`${work}/${n}-trace.png`,{threshold:128,turdSize:20,optTolerance:0.3,color:c,background:'transparent'},(e,svg)=>{if(e)return rej(e);
  svg=svg.replace(/<svg[^>]*>/,'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">').replace(/<rect[^>]*\/>/,'').replace(/\d+\.\d{3}/g,m=>String(Math.round(+m*10)/10)).replace(/\s+/g,' ').replace(/> </g,'><');
  fs.writeFileSync(`${out}/${n}.svg`,svg);res();}));
}})();
