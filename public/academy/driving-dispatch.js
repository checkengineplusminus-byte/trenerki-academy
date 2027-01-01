/* Local jobs use the same road graph, timetabled platforms and addresses as the town. */
var drivingDispatch = (function () {
  "use strict";
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const axis = (r,dir,u) => dir===1 ? u : r.len-u;
  const at = (E,t) => ({r:E.roads[t.road],u:t.u,dir:t.dir});
  const byDistance = p => (a,b) => distance(p,a)-distance(p,b);
  const near = (a,b) => Math.abs(a-b)<.01;
  const pickups = ["centre","retail","market","mall","village"];
  const publicSites = [...pickups,"estate","school","clinic","warehouse","church","community","playground","dealer","salvage","beach","airport"];
  const neighbourhoodSites = [...publicSites,"fuel","restaurant","kiosk","shop","icecream","frog"];
  function stop(E,r,u,dir,kind,site,label,details={}) {
    return {road:r.id,u,dir,...E.lane(r,dir,axis(r,dir,u)),kind,site,label,side:dir,...details};
  }
  function bus(E,s,line) {
    const r=E.roads[s.road];
    // Stop just past the pole, with the centre doors beside the platform.
    const u=axis(r,s.dir,s.d+1);
    const street=r.name.replace(/^ul\. /,"").split(" · ")[0];
    return stop(E,r,u,s.dir,"bus",null,street+" · "+String(s.id+1).padStart(2,"0"),{busId:s.id,line});
  }
  function address(E,h) {
    const r=E.roads[h.road],u=h.entryU;
    if(!r||r.motorway||r.expressway||r.ramp||r.feature.homeDrive||r.feature.closed||Math.min(u,r.len-u)<12)return null;
    const side=Math.sign(E.projection(r,h.points[1].x,h.points[1].y).side);
    if(!side)return null;
    const street=r.name.split(" · ")[0];
    return stop(E,r,u,side,"home",h.site,street+(/\d$/.test(street)?" · nr ":" ")+(h.address||h.number),{homeId:h.id});
  }
  function business(E,s,index,dir,food,depot=false) {
    const t=E.gpsSiteTarget(s.id,index);
    if(!t)return null;
    const r=E.roads[t.road];
    if(!r||r.len<24||r.feature.homeDrive)return null;
    // Use an end of the aisle, outside the occupied bays. Keep the public
    // entrance and exit clear, including space to line up for the next turn.
    let u=Math.max(11,Math.min(r.len-11,t.u));
    if(r.feature.siteAisle&&s.spaces.length&&r.len>80) {
      const ends=[17,r.len-17].sort((a,b)=>Math.abs(a-t.u)-Math.abs(b-t.u));
      const free=ends.find(d=>!s.spaces.some(p=>Math.abs(E.projection(r,p.x+p.w/2,p.y+p.h/2).u-d)<4));
      if(free!==undefined)u=free;
    }
    const name=s.label.replace(/^Galeria (.+) · \1$/,"Galeria $1");
    const label=(food?"Piec 7 · ":depot?"Magazyn · ":"")+name;
    return stop(E,r,u,dir,s.kind,s.id,label,food?{food:true}:depot?{depot:true}:{});
  }
  function valid(E,t,index) {
    if(!t||!Number.isInteger(index)||!E.R.vehicles[index]||!Number.isInteger(t.road)||
       ![1,-1].includes(t.dir)||!Number.isInteger(t.meters)||t.meters<0||t.meters>90000||
       ![t.x,t.y,t.u].every(Number.isFinite)||!E.gpsAllowed(E.roads[t.road],t.dir,index))return false;
    let ref=null;
    if(t.kind==="street") {
      ref=street(E,E.roads[t.road],t.u,t.dir);
    } else if(t.kind==="bus") {
      const s=Number.isInteger(t.busId)&&E.busStops[t.busId];
      if(!s||!s.routes.some(i=>E.busRoutes[i].name===t.line))return false;
      ref=bus(E,s,t.line);
    } else if(t.kind==="home") {
      const h=Number.isInteger(t.homeId)&&E.homeAccesses[t.homeId];
      if(h)ref=address(E,h);
    } else {
      const s=Number.isInteger(t.site)&&E.urbanSites[t.site];
      if(t.depot&&(!s||!["retail","mall","market"].includes(s.kind)))return false;
      if(s&&(t.food?pickups:neighbourhoodSites).includes(s.kind))ref=business(E,s,index,t.dir,!!t.food,!!t.depot);
    }
    return !!ref&&near(ref.x,t.x)&&near(ref.y,t.y)&&near(ref.u,t.u)&&
      ["kind","site","label","road","dir","side","food","depot","busId","homeId","line"].every(k=>ref[k]===t[k]);
  }
  // Try compact trips first. Retain the arrival direction for the next GPS
  // leg so a drop never obliges the driver to reverse in the same road.
  function connect(E,index,loc,t,bound,freeDir=false) {
    if(!t)return null;
    const path=E.gpsPlan(loc,freeDir?{...t,dir:null}:t,index,bound);
    if(!path)return null;
    const dir=path.legs.at(-1).dir,r=E.roads[t.road],from=E.direct(r,dir);
    if(!from.to.edges.some(next=>{
      const to=E.direct(next,next.A===from.to?1:-1);
      return E.gpsAllowed(next,to.dir,index)&&E.gpsTransitionAllowed(from,to);
    }))return null;
    return {...t,dir,side:dir,...E.lane(r,dir,axis(r,dir,t.u)),meters:Math.round(path.meters)};
  }
  function lineRun(E,g,loc,seed,count) {
    const nearStops=E.busStops.slice().sort(byDistance(g)).slice(0,18);
    const approach=distance(g,nearStops[0]),tried=new Set();
    for(const bound of [Math.max(1300,approach*1.6),Math.max(4400,approach*3),90000]){
      const choices=[];
      for(const s of nearStops) {
        if(distance(g,s)>bound+10)break;
        if(tried.has(s.id))continue;
        const first=connect(E,g.index,loc,bus(E,s,""),bound);
        if(first){choices.push(first);tried.add(s.id);}
        if(choices.length>=6||approach>2200&&choices.length>=2)break;
      }
      // An outbound village stop may connect only to a distant city.
      // Expand the search if that platform cannot serve the entire run.
      // After adding roadside exits a regional return can be a few metres
      // nearer. Keep a driver starting at the village on its own local loop.
      const local=approach<80&&nearStops[0].routes.map(i=>E.busRoutes[i].name).find(n=>/^W\d+$/.test(n));
      const preferred=local&&choices.filter(t=>E.busStops[t.busId].routes.some(i=>E.busRoutes[i].name===local));
      const stops=(preferred?.length&&selectLine(E,g.index,preferred,seed,count))||selectLine(E,g.index,choices,seed,count);
      if(stops)return stops;
    }
    return null;
  }
  function selectLine(E,index,choices,seed,count) {
    choices.sort((a,b)=>a.meters-b.meters);
    if(!choices.length)return null;
    const k=seed%Math.min(3,choices.length);
    for(const start of [...choices.slice(k),...choices.slice(0,k)]) {
      const s=E.busStops[start.busId];
      for(const route of s.routes.map(i=>E.busRoutes[i])) {
        const cycle=route.legs.filter(l=>l.stop!==undefined).map(l=>l.stop);
        const i=cycle.indexOf(s.id);
        if(cycle.length<count-1)continue;
        const stops=[{...start,line:route.name}];
        for(let j=1;j<count;j++) {
          const next=bus(E,E.busStops[cycle[(i+j)%cycle.length]],route.name);
          const target=connect(E,index,at(E,stops.at(-1)),next,2400);
          if(!target||target.meters<45)break;
          stops.push(target);
        }
        if(stops.length===count)return stops;
      }
    }
    return null;
  }
  function customer(E,index,loc,p,used,seed) {
    const addresses=[];
    for(const h of E.homeAccesses) {
      const q=h.points[0];
      if(Math.abs(p.x-q.x)>1700||Math.abs(p.y-q.y)>1700)continue;
      const t=address(E,h);
      if(!t||!E.gpsAllowed(E.roads[t.road],t.dir,index)||used.some(v=>distance(t,v)<85||v.site===t.site&&v.kind==="home"))continue;
      addresses.push(t);
    }
    const choices=[],local=addresses.sort(byDistance(p)).slice(0,18);
    for(const limit of [1300,3200]){
      for(const t of local) {
        const q=connect(E,index,loc,t,limit);
        if(q&&q.meters>=95)choices.push(q);
        if(choices.length>=5)break;
      }
      if(choices.length)break;
    }
    choices.sort((a,b)=>a.meters-b.meters);
    return choices.length?choices[seed%Math.min(3,choices.length)]:null;
  }
  function localSite(E,index,loc,p,used,seed,preferred,food) {
    const options=[];
    for(const s of E.urbanSites) {
      if(!(food?pickups:publicSites).includes(s.kind)||used.some(t=>t.site===s.id))continue;
      const t=business(E,s,index,1,food);
      if(!t||used.some(v=>distance(v,t)<85)||preferred&&distance(t,p)<55)continue;
      options.push(t);
    }
    if(!options.length)return null;
    options.sort(byDistance(p));
    const closest=distance(p,options[0]);
    let priority=options.filter(t=>t.kind===preferred&&distance(p,t)<Math.max(4500,closest*1.4));
    // Only four towns have a wholesale depot. In the others use a shop's
    // stockroom, leaving the market free for the subsequent radio rendezvous.
    if(preferred==="warehouse"&&!priority.length){
      const s=options.find(t=>t.kind==="retail"||t.kind==="mall"&&used.some(q=>q.kind==="retail"));
      if(s)priority=[business(E,E.urbanSites[s.site],index,1,false,true)];
    }else if(preferred&&!priority.length){
      priority=options.filter(t=>t.kind===preferred).slice(0,1);
    }
    for(const pool of [priority,options.slice(0,9)]) {
      if(!pool.length)continue;
      const d=distance(p,pool[0]),choices=[];
      for(const bound of [Math.max(1850,d*1.45+900),Math.max(5800,d*3),90000]) {
        for(const t of pool) {
          if(distance(p,t)>bound+15)break;
          const q=connect(E,index,loc,t,bound,true);
          if(q&&(!used.length||q.meters>=85))choices.push(q);
          if(choices.length>=4||d>2200&&choices.length)break;
        }
        if(choices.length)break;
      }
      if(choices.length) {
        choices.sort((a,b)=>a.meters-b.meters);
        return choices[seed%Math.min(3,choices.length)];
      }
    }
    return null;
  }
  function plan(E,g,kind,seed=0,count=kind==="bus"?5:4,preferences=[]) {
    if(!["bus","pizza","story"].includes(kind)||!Number.isInteger(count)||count<1||count>12||
       !Number.isInteger(g.index)||!E.R.vehicles[g.index]||![g.x,g.y,g.a].every(Number.isFinite))return null;
    let loc=E.locate(g.x,g.y,g.a);
    if(!loc||!E.gpsAllowed(loc.r,loc.dir,g.index))return null;
    seed=Number.isSafeInteger(seed)?Math.abs(seed):0;
    if(kind==="bus")return lineRun(E,g,loc,seed,count);
    const stops=[];
    for(let i=0;i<count;i++){
      const p=stops.at(-1)||g,food=kind==="pizza"&&i===0;
      const pref=kind==="story"?preferences[i]:null;
      const residential=kind==="pizza"&&i>0||pref==="home";
      const t=residential?customer(E,g.index,loc,p,stops,seed):localSite(E,g.index,loc,p,stops,seed,pref,food);
      if(!t)return null;
      loc=at(E,t);
      stops.push(t);
      seed=Math.floor(seed/3)+seed%3;
    }
    return stops;
  }
  // These are preferences, not invented venues. A mobile library, for
  // example, can visit a school or a village where no library exists.
  const themes = {
    meet:[], home:["home","estate"], park:["playground","community","beach","estate"],
    market:["market","shop","frog","retail","mall","village","kiosk"],
    school:["school","community","playground"], clinic:["clinic","retail"],
    cafe:["restaurant","mall","retail","icecream","centre"],
    lake:["beach","playground","community"], library:["community","school","centre"],
    garden:["playground","estate","village","home"], station:["fuel","kiosk","centre","retail"],
    workshop:["salvage","dealer","warehouse","fuel","retail","mall"],
    stage:["community","centre","school","playground","village","mall"],
    shelter:["community","estate","village","home"], sports:["school","playground","community"],
    picnic:["beach","playground","community","village","icecream"]
  };
  const hazards=new WeakMap();
  function clearCurb(E,r,u) {
    if(!hazards.has(E)){
      const map=new Map();
      function mark(id,d){
        if(!map.has(id))map.set(id,[]);
        map.get(id).push(d);
      }
      for(const c of E.crossings)mark(c.r.id,c.d);
      for(const s of E.busStops)mark(s.road,axis(E.roads[s.road],s.dir,s.d));
      hazards.set(E,map);
    }
    return !(hazards.get(E).get(r.id)||[]).some(d=>Math.abs(d-u)<18);
  }
  function street(E,r,u,dir) {
    const f=r.feature;
    if(Math.min(u,r.len-u)<16||r.motorway||r.expressway||r.ramp||f.homeDrive||f.roundabout||
       f.raceTrack||f.pedestrian||f.works||f.closed||f.airport||Number.isInteger(f.practicePad)||
       r.waterCrossings?.length||!clearCurb(E,r,u))return null;
    const ch=!r.urban&&!f.parking&&E.roadChainage(r,u);
    const label=ch?.ref?r.name+" · km "+ch.km+","+ch.hm:r.name;
    const t=stop(E,r,u,dir,"street",f.siteId??null,label);
    return E.railCorridor(t.x,t.y)?null:t;
  }
  function walkable(E,t,g) {
    const r=E.roads[t.road],a=E.direct(r,t.dir).a,loc=E.locate(t.x,t.y,a);
    if(loc?.r!==r||loc.dir!==t.dir||Math.abs(loc.u-t.u)>.01||!clearCurb(E,r,t.u))return false;
    const p=globalThis.DrivingStreetVisuals?.point(E,t)??E.lane(r,1,t.u,t.side*(r.width/2+1.25));
    if(E.railCorridor(p.x,p.y)||["water","boundary","airport"].includes(E.landAt(p.x,p.y))||
       !E.propertySegmentClear(t,p,null,.4,false)||g.playerAvatar?.outside&&distance(g.playerAvatar,p)<.85)return false;
    // Check both the car footprint and a clear path to the same person
    // shown by the renderer. Include saved parked cars and local actors,
    // but do not project moving traffic into a distant future stop.
    const car={x:t.x,y:t.y,a,index:g.index};
    // The character exits on the driver's side and must be able to walk
    // around the nose of the vehicle before approaching the contact.
    const clearance=E.playerBodies(car).map(b=>({...b,length:b.length+2.3,width:b.width+2}));
    const path={x:(t.x+p.x)/2,y:(t.y+p.y)/2,a:Math.atan2(p.y-t.y,p.x-t.x),
      length:distance(t,p)+1.1,width:1.1};
    const bodies=distance(g,t)<=26&&g.traffic?E.walkingBodies(g,t.x,t.y,23):
      E.pedestrianSceneBodies(g,t.x,t.y,23,[],car,true);
    for(const b of bodies.slice(clearance.length)){
      if(clearance.some(c=>E.npcContact(c,b))||E.npcContact(path,b))return false;
    }
    return true;
  }
  function neighbourhood(E,g,prefs,seed=0) {
    if(!Array.isArray(prefs)||!prefs.length||prefs.length>12||
       prefs.some(k=>typeof k!=="string"||!Object.hasOwn(themes,k))||!Number.isInteger(g.index)||
       !E.R.vehicles[g.index]||![g.x,g.y,g.a].every(Number.isFinite))return null;
    const index=g.index,stops=[];
    let loc=E.locate(g.x,g.y,g.a);
    if(!loc||!E.gpsAllowed(loc.r,loc.dir,index))return null;
    seed=Number.isSafeInteger(seed)?Math.abs(seed):0;
    for(const pref of prefs) {
      const origin=stops.at(-1)||g,first=!stops.length&&pref==="meet";
      const distinct=t=>t&&(first||distance(origin,t)>=75)&&stops.every(q=>distance(t,q)>=75&&q.label!==t.label);
      function tryStop(t,free=false,bound=2001){
        if(!distinct(t))return null;
        const q=connect(E,index,loc,t,bound,free);
        if(!q||q.meters>2000||!first&&q.meters<85||!walkable(E,q,g))return null;
        return q;
      }
      let next=null;
      // At spawn the driver is beside a bus stop and a zebra crossing.
      // Move just past them. A driver already in a safe place stays put.
      if(first)for(let d=0;d<=90&&!next;d+=3)
        next=tryStop(street(E,loc.r,loc.u+loc.dir*d,loc.dir),false,95);
      if(!next){
        const choices=[],preferred=themes[pref],spread=first?0:500,other=first?0:1050;
        const penalty=t=>{
          const rank=preferred.indexOf(t.kind);
          if(first)return 0;
          if(rank<0)return other;
          // A pharmacy in the retail arcade is a secondary rendezvous
          // for medical staff. Give the actual clinic first refusal.
          return pref==="clinic"&&rank===1?850:Math.min(rank,3)*115;
        };
        const score=t=>t.meters+penalty(t);
        const candidates=[];
        for(const s of E.urbanSites){
          if(!neighbourhoodSites.includes(s.kind)||s.kind==="airport"||
             Math.hypot(s.targetX-origin.x,s.targetY-origin.y)>2040)continue;
          const t=business(E,s,index,s.kind==="frog"?-1:1,false);
          if(distinct(t))candidates.push(t);
        }
        const homes=[];
        for(const h of E.homeAccesses){
          const p=h.points[0];
          if(Math.abs(origin.x-p.x)>1250||Math.abs(origin.y-p.y)>1250)continue;
          const t=address(E,h);
          if(distinct(t))homes.push(t);
        }
        candidates.push(...homes.sort(byDistance(origin)).slice(0,10));
        // Road length is bounded below by straight-line distance, with
        // a small allowance for lane offsets. Prune expensive GPS searches
        // for places that cannot make the shortlist, especially on phones.
        const estimate=t=>distance(origin,t)+penalty(t);
        let cutoff=Infinity;
        for(const t of candidates.sort((a,b)=>estimate(a)-estimate(b))){
          if(estimate(t)>cutoff+25)break;
          const q=tryStop(t,t.kind!=="home"&&t.kind!=="frog",Math.min(2001,cutoff+1-penalty(t)));
          if(q){choices.push(q);cutoff=Math.min(cutoff,score(q)+spread);}
        }
        // A short meeting on a named road keeps outlying settlements
        // playable without sending the driver to the next town.
        if(first||!choices.some(t=>t.meters<1150)){
          const roads=E.roadsNear(origin.x,origin.y,950).map(r=>({r,d:E.projection(r,origin.x,origin.y).dist}));
          let found=0;
          for(const {r,d} of roads.sort((a,b)=>a.d-b.d)){
            if(d>cutoff+25-other)break;
            if(r.feature.parking||r.motorway||r.expressway||r.ramp||r.feature.homeDrive||r.len<36)continue;
            const u=r===loc.r?loc.u+loc.dir*(first?24:160):r.len/2;
            const t=street(E,r,u,r===loc.r?loc.dir:1);
            const q=tryStop(t,true,Math.min(1201,cutoff+1-other));
            if(q){choices.push(q);cutoff=Math.min(cutoff,score(q)+spread);if(++found===5)break;}
          }
        }
        if(!choices.length)return null;
        choices.sort((a,b)=>score(a)-score(b));
        const local=choices.filter(t=>score(t)<=score(choices[0])+spread);
        const themed=local.filter(t=>preferred.includes(t.kind));
        const pool=(themed.length?themed:local).slice(0,3);
        next=first?choices[0]:pool[seed%pool.length];
      }
      if(!first)seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      stops.push(next);
      // Use the same projected pose as navigation after parking. Curved
      // roads may project a few millimetres away from their design axis.
      loc=E.locate(next.x,next.y,E.direct(E.roads[next.road],next.dir).a);
    }
    return stops;
  }
  // Surveyed on foot. Each point lies outside traffic and can be reached
  // from the indicated street. Array indices are persistent discovery IDs.
  // Append new stashes rather than reordering previously discovered ones.
  const hidingPlaces=[
    [14009.1,22445.48,234,"Owidz · Pierwszy kurs","Na starcie zajrzyj za boczną szybę wiaty przy Drodze Regionalnej 1."],
    [13961.52,22414.48,484,"Owidz · Poranna dostawa","Pod ścianą marketu od strony ulicy kurier zostawił resztę."],
    [13851.95,22331.2,3372,"Owidz · Nocna zmiana","Zajrzyj pod ścianę restauracji hotelowej od strony parkingu."],
    [13729.6,22273.8,2692,"Owidz · Krótka przerwa","Pomiędzy galerią a parkingiem pachnie kawą. Szukaj przy kawiarni."],
    [13431.48,22179.2,472,"Owidz · Po ostatnim dzwonku","Zajrzyj za narożnik sali gimnastycznej obok szkoły."],
    [14813.57,21991.4,44,"Owidz · Nieodebrane połączenie","Sprawdź budkę telefoniczną w pobliżu ulicy Sportowej."],
    [14326.78,22185.2,476,"Owidz · Pod Lipami","Przy jednym ze skrajnych bloków ktoś zgubił czynsz."],
    [13546.8,21391.2,442,"Owidz · Druga brama","Magazynier z Hurtowni Zachód zostawił kopertę przy stróżówce."],
    [12242.04,23365.95,20037,"Owidz · Ostatnia część","Na złomowisku zajrzyj przy ścianie warsztatu."],
    [13839.8,22273.63,3371,"Owidz · Polecony","Listonosz nigdy nie oddala się od poczty w centrum."],
    [36195.73,25394.8,2736,"Nowe Łąki · Witraż","Odszukaj rozetę na kościele. Sprawdź, co leży tuż przy murze."],
    [36578.65,26084.2,657,"Nowe Łąki · Na receptę","Przy pasażu zajrzyj za róg apteki."],
    [64493,19473.81,297,"Wierzbica · Drobne za gazetę","Za starym kioskiem kończy się szlak zaginionych monet."],
    [64401.03,18513.8,786,"Wierzbica · Pięć po dwunastej","Poszukaj pod wieżą kościelną z zegarem."],
    [82642.26,24092.42,7617,"Sosnowe Pole · Złoty rój","Przy Drodze Leśnej znajdź samotny ul. Podejdź ostrożnie."],
    [83836.3,23426.2,14422,"Sosnowe Pole · Druga zmiana","Przeszukaj obrzeże hali Hurtowni Północ."],
    [13842.8,50449.4,2847,"Różanów · Ciepły chleb","Szukaj przy piekarni obok marketu, zaraz po pierwszym wypieku."],
    [13840.8,50260.13,3387,"Różanów · Po godzinach","W centrum, przy ścianie ratusza, nocą ktoś liczy drobne."],
    [37280.43,49819.8,1266,"Zielone Wzgórza · Numer w kolejce","Sprawdź okolice przychodni. Nie musisz wchodzić do środka."],
    [38220.8,50532.05,4392,"Zielone Wzgórza · Paragon","Na tyłach sklepów w pasażu ostatnia kawa jest na koszt firmy."],
    [64386.73,53105.2,2936,"Dębowy Las · Dębowa rama","Przy kościele z drewnianą ramą przyjrzyj się podstawie muru."],
    [64261.2,53513.53,2931,"Dębowy Las · Wielka wyprzedaż","Przeszukaj obrzeża głównego budynku galerii."],
    [84193,47450.23,337,"Jasny Brzeg · Stary trakt","Przy Drodze Regionalnej 4 wypatruj starego kamienia drogowego."],
    [84139.7,46917.8,1601,"Jasny Brzeg · Pokój z widokiem","Pomiędzy biurami a ulicą policz okna w centrum."],
    [16501.03,79913.8,1752,"Kalinów · Nad kopułą","Kościelna kopuła jest widoczna z daleka. Zajrzyj pod wieżę."],
    [16146.8,79491.2,1730,"Kalinów · Przepustka","Zerknij przy bramie Hurtowni Południe."],
    [35798.98,74586.2,159,"Zacisze · Zaczytani","Przy domu kultury znajdź bibliotekę. Ktoś zostawił tam zakładkę."],
    [35539.8,74910.45,3051,"Zacisze · Na wynos","Szukaj drobnych przy kawiarni obok galerii."],
    [59717.55,81194.2,3096,"Kamienne Łąki · Ślad świetlicy","Świetlica przy domu kultury skrywa niespodziankę."],
    [59361.2,81442.05,3107,"Kamienne Łąki · Klasówka","Sprawdź ścianę szkoły od strony drogi."],
    [87450.18,75607.8,180,"Borki · Punkt orientacyjny","Odszukaj mapę szlaków przy Drodze Wzgórz."],
    [87655.7,74926.2,14425,"Borki · Przesyłka zwrotna","Na wschodnim składzie sprawdź ścianę hali magazynowej."],
    [14337.88,36131.2,3419,"Lipniki · Zapas na zimę","Szukaj przy sklepie na ulicy Wiejskiej."],
    [86179.8,36307.18,3437,"Wólka · Zapach siana","Pętlą autobusu dojedź do wsi. Potem idź pieszo do starej stodoły."],
    [86113.8,63546.68,3457,"Wierzbowa · Na podwórzu","Rozejrzyj się przy pierwszym gospodarstwie."],
    [86337.88,91868.8,3474,"Brzozówka · Przed zamknięciem","Sprawdź, co leży obok wiejskiego sklepu."],
    [665.8,22149.55,3485,"Plaża Zachodnia 1 · Sól i pieprz","Poszukaj na zewnątrz baru plażowego."],
    [520.8,78193.33,3672,"Plaża Zachodnia 3 · Czerwona flaga","Idź od parkingu w kierunku siedziby ratowników."],
    [99440.8,22193.33,3500,"Plaża Wschodnia 1 · Ostatni dyżur","Obejdź budynek ratowników i spójrz pod nogi."],
    [99334.2,78149.55,3510,"Plaża Wschodnia 3 · Po sezonie","Bar już zamknięty, ale przy ścianie została sakiewka."]
  ];
  const byWorld=new WeakMap();
  function caches(E) {
    if(!byWorld.has(E))byWorld.set(E,Object.freeze(hidingPlaces.map(([x,y,road,label,clue],id)=>{
      const u=E.projection(E.roads[road],x,y).u;
      return Object.freeze({id,x,y,road,u,label,clue});
    })));
    return byWorld.get(E);
  }
  return {plan,valid,caches,neighbourhood};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=drivingDispatch;
