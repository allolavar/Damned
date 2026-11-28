/* Composable illustrations and cosmetic loadouts, independent of level and class. */
(() => {
  const assets = new URL("assets/equipment/",document.currentScript.src);
  const slots = [
    ["back","Cape"],["legs","Pantalon"],["feet","Chaussures"],
    ["chest","Plastron"],["shoulder","Épaulière"],["neck","Collier"],
    ["hands","Gants"],["ring","Bague"],["head","Casque"]
  ];
  const ids = new Set(["slenth","piz","shalan","leonen","jokash","ritchard"]);
  const foot = (x,y,w,h) => [[x-w*.65,y,w,h],[x+w*.65,y,w,h,0,true]];
  const presets = {
    slenth:{head:[.524,.079,.306,.11],neck:[.523,.191,.167,.074],chest:[.525,.302,.42,.176],shoulder:[.715,.23,.18,.104,-9],legs:[.509,.615,.43,.426],feet:foot(.514,.897,.202,.119),hands:[[.740,.511,.084,.082,-12],[.405,.221,.073,.059,-132,true]],ring:[.743,.541,.029,.014,-15],back:[.523,.48,.86,.61]},
    piz:{head:[.513,.112,.245,.12],neck:[.521,.234,.144,.081],chest:[.526,.324,.36,.187],shoulder:[.626,.281,.129,.104,6],legs:[.484,.661,.31,.282,6],feet:[[.353,.875,.153,.17],[.581,.865,.163,.156,0,true]],hands:[[.787,.488,.073,.088,-29],[.453,.401,.071,.088,-78,true]],ring:[.799,.513,.027,.018,-27],back:[.517,.48,.77,.575]},
    shalan:{head:[.5,.10,.25,.12],neck:[.51,.209,.135,.075],chest:[.51,.30,.36,.18],shoulder:[.69,.223,.147,.106],legs:[.50,.68,.35,.32],feet:foot(.5,.889,.166,.122),hands:[[.282,.502,.073,.079],[.725,.502,.073,.079,0,true]],ring:[.731,.527,.028,.014],back:[.5,.47,.85,.596]},
    leonen:{head:[.5,.102,.27,.115],neck:[.51,.215,.165,.078],chest:[.505,.306,.43,.183],shoulder:[.699,.228,.182,.107],legs:[.5,.662,.38,.346],feet:foot(.5,.879,.18,.134),hands:[[.269,.512,.084,.088],[.731,.512,.084,.088,0,true]],ring:[.735,.54,.028,.014],back:[.50,.478,.876,.617]},
    jokash:{head:[.5,.104,.28,.108],neck:[.51,.218,.176,.084],chest:[.507,.311,.49,.189],shoulder:[.739,.231,.174,.112],legs:[.51,.658,.44,.337],feet:foot(.51,.877,.198,.132),hands:[[.23,.505,.091,.087],[.769,.505,.091,.087,0,true]],ring:[.775,.533,.029,.014],back:[.50,.474,.89,.615]},
    ritchard:{head:[.5,.099,.261,.112],neck:[.51,.21,.16,.075],chest:[.506,.307,.43,.18],shoulder:[.712,.224,.168,.106],legs:[.5,.664,.37,.337],feet:foot(.50,.888,.174,.129),hands:[[.264,.509,.082,.087],[.74,.509,.082,.087,0,true]],ring:[.746,.536,.027,.014],back:[.50,.477,.86,.61]}
  };
  const portrait={
    head:[.51,.205,.53,.34],neck:[.51,.793,.253,.188],chest:[.51,.977,.72,.304],
    shoulder:[.799,.85,.288,.222],back:[.51,.89,.96,.42]
  };
  const images=new Map();
  function read(raw) {
    const output={};
    for(const id of ids){
      if(!raw?.[id]||typeof raw[id]!=="object")continue;
      const names=slots.filter(([key])=>raw[id][key]===true).map(([key])=>key);
      if(names.length)output[id]=Object.fromEntries(names.map(key=>[key,true]));
    }
    return output;
  }
  function layers(id,gear,view) {
    if(!gear||!ids.has(id))return [];
    const specs=view==="portrait"?portrait:presets[id];
    return slots.flatMap(([key])=>{
      const spec=specs[key];
      if(!spec||!gear[key])return [];
      return (Array.isArray(spec[0])?spec:[spec]).map(([x,y,w,h,angle=0,flip=false])=>({
        key,x,y,w,h,angle,flip,src:new URL(key+".webp",assets).href
      }));
    });
  }
  function markup(id,gear,view) {
    return layers(id,gear,view).map(o=>`<img alt="" draggable="false" class="equipment-layer" data-layer="${o.key}" src="${o.src}" style="left:${o.x*100}%;top:${o.y*100}%;width:${o.w*100}%;height:${o.h*100}%;transform:translate(-50%,-50%) rotate(${o.angle}deg) scaleX(${o.flip?-1:1})">`).join("");
  }
  function image(src) {
    if(!images.has(src))images.set(src,new Promise(resolve=>{
      const img=new Image();
      img.onload=()=>resolve(img);
      img.onerror=()=>resolve(null);
      img.src=src;
    }));
    return images.get(src);
  }
  async function load(id,gear) {
    return Promise.all(layers(id,gear,"portrait").map(async o=>({...o,image:await image(o.src)})));
  }
  function paint(ctx,layers,offset,size) {
    for(const {image:img,x,y,w,h,angle,flip} of layers){
      if(!img)continue;
      ctx.save();
      ctx.translate(offset+x*size,offset+y*size);
      ctx.rotate(angle*Math.PI/180);
      if(flip)ctx.scale(-1,1);
      ctx.drawImage(img,-w*size/2,-h*size/2,w*size,h*size);
      ctx.restore();
    }
  }
  window.DBCEquipment={slots,supports:id=>ids.has(id),read,markup,image,load,paint};
})();
