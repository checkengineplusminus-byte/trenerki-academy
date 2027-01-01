/* © 2026 TRENERKI. Player movement uses the same metre-based world as driving. */
(function (root) {
  "use strict";
  const VERSION = 1, RADIUS = .34, SPEED = 1.5, TURN_SPEED = 2.3, MAX_DT = .1, WALK_RADIUS = 200;
  const finitePose = p => !!p && [p.x, p.y, p.a].every(Number.isFinite);
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
  const fail = (code, reason) => ({ok:false, code, reason});

  function create(E, options = {}) {
    if (!E || typeof E.pedestrianSceneBodies !== "function" || typeof E.pedestrianClearance !== "function") throw new TypeError("Driving world collision helpers are required");
    const playerId = typeof options.playerId === "string" && /^[\w-]{1,80}$/.test(options.playerId) ? options.playerId : "player-avatar";
    const active = g => g?.playerAvatar?.version === VERSION && g.playerAvatar.outside === true;
    const point = (p, forward, side) => E.orientedPoint ? E.orientedPoint(p.x,p.y,p.a,forward,side) : ({x:p.x+forward*Math.cos(p.a)-side*Math.sin(p.a),y:p.y+forward*Math.sin(p.a)+side*Math.cos(p.a)});
    const inWorld = p => finitePose({...p,a:p.a??0}) && p.x >= RADIUS && p.y >= RADIUS && p.x <= E.SIZE-RADIUS && p.y <= E.SIZE-RADIUS;
    const landSafe = p => {
      if(!inWorld(p)||E.railCorridor?.(p.x,p.y))return false;
      const land=E.landAt(p.x,p.y);
      // The public terminal bays are on the airport parcel, but the runway
      // and apron remain outside the public road network.
      if(land==="airport")return !!E.locate?.(p.x,p.y,0,.65)?.r?.feature?.airport;
      return land!=="water"&&land!=="boundary";
    };
    const withinWalkRadius = (p, parked) => Math.hypot(p.x-parked.x,p.y-parked.y)<=WALK_RADIUS;
    const bodiesAt = (g,p,radius=12) => (E.walkingBodies||E.pedestrianSceneBodies)(g,p.x,p.y,radius);
    const clear = (p,bodies) => landSafe(p) && bodies.every(b => E.pedestrianClearance(p,b) >= RADIUS-.00001);
    const carUnchanged = g => {
      const p=g.playerAvatar?.parked;
      return !!p && p.index===g.index && Math.hypot(p.x-g.x,p.y-g.y)<.05 && Math.abs(angle(p.a-g.a))<.005;
    };
    const doors = g => {
      const v=E.vehicle(g.index),tow=E.playerBodies?.(g)?.[0] || g;
      const width=Number.isFinite(tow.width)?tow.width:v.width,length=Number.isFinite(tow.length)?tow.length:v.length;
      // The driver's left door is preferred; the passenger side is available
      // when a wall, a parked vehicle or moving traffic blocks that door.
      // Try normal spacing on both sides before a closer stance in a narrow bay.
      return [.16,.035].flatMap(gap => [-1,1].flatMap(side => [length*.12,0,-length*.18].map(forward =>
        ({...point(tow,forward,side*(width/2+RADIUS+gap)),a:g.a,side}))));
    };
    const soonOccupied = (p,bodies) => bodies.some(b => {
      if (!(Math.abs(b.v||0)>.5)) return false;
      // Sweep the whole next 600 ms. A passing motorcycle can cross the
      // door between samples even if neither endpoint touches the avatar.
      const dx=p.x-b.x,dy=p.y-b.y,c=Math.cos(b.a),s=Math.sin(b.a);
      const forward=(dx*c+dy*s)*Math.sign(b.v);
      return forward>=0 && forward<=Math.abs(b.v)*.6+b.length/2+RADIUS+.2 &&
        Math.abs(-dx*s+dy*c)<b.width/2+RADIUS+.2;
    });
    function blocked(g) {
      if (!finitePose(g) || !E.R?.vehicles?.[g.index]) return fail("vehicle","Nie można teraz wysiąść z pojazdu.");
      if (Math.abs(g.v||0)>.05) return fail("moving","Zatrzymaj pojazd, aby wysiąść.");
      if (g.done || g.tow || E.accidentActive?.(g) || E.policeHold?.(g) || g.practiceExam || g.practicalExam || g.practicalExamActive || g.fuelQuiz || g.roadQuiz || g.mission?.phase==="quiz") return fail("activity","Dokończ bieżącą czynność przed wyjściem z pojazdu.");
      return null;
    }
    function exit(g) {
      if(active(g))return fail("outside","Jesteś już poza pojazdem.");
      const why=blocked(g);if(why)return why;
      const bodies=bodiesAt(g,g,40),candidates=doors(g);
      // Never move the avatar through a vehicle or building to find an exit.
      const at=candidates.find(p=>clear(p,bodies)&&!soonOccupied(p,bodies)&&E.propertySegmentClear?.(p,p,null,RADIUS,false)!==false);
      if(!at)return fail("blocked","Brak wolnego miejsca przy drzwiach. Zaparkuj w bezpiecznym miejscu.");
      g.playerAvatar={version:VERSION,outside:true,id:playerId,x:at.x,y:at.y,a:g.a,walkDistance:0,stepPhase:.53,walking:false,v:0,parked:{index:g.index,x:g.x,y:g.y,a:g.a}};
      g.v=0;g.handbrake=true;g.braking=true;
      return {ok:true,code:"outside",reason:"Jesteś na zewnątrz. Podejdź do pojazdu, żeby ponownie wsiąść."};
    }
    function segmentClear(g,a,b,bodies) {
      if(E.propertySegmentClear && !E.propertySegmentClear(a,b,null,RADIUS,false))return false;
      const length=Math.hypot(b.x-a.x,b.y-a.y),steps=Math.max(1,Math.ceil(length/.10));
      for(let i=1;i<=steps;i++)if(!clear({x:a.x+(b.x-a.x)*i/steps,y:a.y+(b.y-a.y)*i/steps},bodies))return false;
      return true;
    }
    // Resolve the actual driver's door in the current simulation, not the
    // last painted frame. Never transfer control of an online peer or a wreck.
    function seatTarget(g) {
      if(g.kidsMode||!active(g)||!carUnchanged(g)||!E.streetIndex||!E.parkedNear||blocked(g))return null;
      const p=g.playerAvatar,candidates=[];
      const consider=(n,at,source)=>{
        if(!n||!finitePose(at)||n.crashed||n.riderDetached||n.load||n.kind==="cycle"||n.kind==="tram"||n.kind==="trailer"||
          Math.abs(p.x-at.x)>15||Math.abs(p.y-at.y)>15||E.recoveryControls?.(g,n.id)||g.accident?.wreck?.id===n.id)return;
        const index=E.streetIndex(n),v=E.R.vehicles[index];if(!v)return;
        const cab=v.trailer?E.combinationBodies(at,v,n.trailerState)[0]:{...at,length:E.actorLength(n),width:E.actorWidth(n)};
        const dx=p.x-cab.x,dy=p.y-cab.y,c=Math.cos(cab.a),s=Math.sin(cab.a);
        const u=dx*c+dy*s,side=-dx*s+dy*c,l=cab.length,w=cab.width;
        // Traffic can pass in a fraction of a second. Permit reaching a
        // front door just as it draws level, including when it yields.
        const theft=source==="traffic",lead=theft?Math.min(2.4,Math.abs(n.v||0)*.20):0;
        const front=v.type==="hgv"||v.type==="bus"?l*.38:l*.16;
        const door=point(cab,clamp(u,-l*.18,front),Math.sign(side||1)*(w/2+RADIUS+.035));
        const gap=Math.hypot(door.x-p.x,door.y-p.y);
        if(gap>1.85+lead||Math.abs(side)>w/2+RADIUS+(theft?2.2:1.85))return;
        // A player in the aisle between two cars can turn to choose either
        // door. A departing car no longer gets an extended reach behind it.
        if(theft&&u< -l*.18&&gap>1.85)return;
        const bearing=Math.atan2(cab.y-p.y,cab.x-p.x);
        candidates.push({n,at,index,door,gap,source,theft,rank:gap+.65*(1-Math.cos(bearing-p.a))});
      };
      for(const n of E.parkedNear(p.x,p.y,15,g))consider(n,n,"parking");
      for(const n of g.traffic||[])consider(n,{...E.npcPoint(n),a:E.npcHeading(n)},"traffic");
      for(const n of E.farmMachinesNear?.(g,p.x,p.y,90)||[])if(!(g.traffic||[]).some(o=>o.id===n.id))consider(n,n,"traffic");
      for(const {n,p:at} of E.yardVehicles?.(g)||[]){
        const row=g.yardStock.find(item=>"yard-"+item.wreck.id===n.id);
        if(row?.age>=32)consider(n,at,row.age>=42&&row.age<74?"yard":"traffic");
      }
      for(const site of E.enforcementNear?.(g,22,p)||[])if(site.kind==="laser")consider({id:"laser-"+site.id,kind:"emergency",service:0,color:"#3777b6"},site,"traffic");
      const patrol=E.pursuitActor?.(g);if(patrol)consider(patrol,patrol,"traffic");
      if(!candidates.length)return null;
      let bodies;
      const nearDoors=doors(g).filter(d=>Math.hypot(d.x-p.x,d.y-p.y)<=1.8);
      let ownRank=Infinity;
      if(nearDoors.length){
        bodies=bodiesAt(g,p,16);
        const cab=E.playerBodies?.(g)?.[0]||g;
        const own=Math.min(...nearDoors.filter(d=>segmentClear(g,p,d,bodies)).map(d=>Math.hypot(d.x-p.x,d.y-p.y)));
        ownRank=own+.65*(1-Math.cos(Math.atan2(cab.y-p.y,cab.x-p.x)-p.a));
      }
      for(const target of candidates.sort((a,b)=>a.rank-b.rank)){
        if(ownRank<=target.rank)continue;
        bodies??=bodiesAt(g,p,16);
        if(segmentClear(g,p,target.door,bodies))return target;
      }
      return null;
    }
    function enter(g,beforeTransfer) {
      if(!active(g))return fail("inside","Jesteś już w pojeździe.");
      if(!carUnchanged(g))return fail("vehicle-moved","Pojazd zmienił pozycję. Podejdź do jego aktualnego miejsca postoju.");
      const why=blocked(g);if(why)return why;
      const target=seatTarget(g);
      if(target){
        const {n,at,index,source,theft}=target;
        beforeTransfer?.();
        E.takeStreetVehicle(g,n,at,source);
        const label=E.vehicle(index).label;
        return {ok:true,speed:theft?clamp(n.v||0,0,25):0,code:theft?"stolen":"switched",reason:theft?"Kradzież · "+label+". Policja rusza w pościg!":"Wsiadasz do pojazdu · "+label+"."};
      }
      const p=g.playerAvatar,bodies=bodiesAt(g,p,12);
      const candidates=doors(g),distance=d=>Math.hypot(d.x-p.x,d.y-p.y);
      const door=candidates.find(d=>distance(d)<=1.8&&segmentClear(g,p,d,bodies));
      if(!door){
        const nearest=Math.min(...candidates.map(distance));
        return fail("far",nearest>1.8?"Podejdź bliżej pojazdu. Do miejsca wsiadania zostało "+Math.ceil(nearest)+" m.":"Przejście jest zajęte. Spróbuj podejść z drugiej strony.");
      }
      // g.x/y/a, the trailer, mission, scores and fuel have never left the car.
      g.playerAvatar=null;g.v=0;g.handbrake=false;g.braking=false;
      return {ok:true,code:"inside",reason:"Jesteś w pojeździe. Możesz kontynuować jazdę."};
    }
    function step(g,input={},dt=0) {
      if(!active(g))return false;
      const p=g.playerAvatar;
      p.walking=false;p.v=0;p.notice="";
      if(!carUnchanged(g))return false;
      const seconds=Number.isFinite(dt)?clamp(dt,0,MAX_DT):0;
      if(!seconds)return false;
      const side=(input.right?1:0)-(input.left?1:0);
      let dx,dy;
      if(Number.isFinite(input.viewYaw)){
        // The camera defines the movement axes. Turning the model must never
        // rotate those axes underneath a held key or a stationary thumb.
        const c=Math.cos(input.viewYaw),s=Math.sin(input.viewYaw);
        const right=input.stickX??side,forward=input.stickY??((input.forward||input.gas?1:0)-(input.backward||input.reverse?1:0));
        dx=forward*c-right*s;dy=forward*s+right*c;
        if((dx||dy)&&!input.brake&&!input.handbrake){
          const yaw=angle(Math.atan2(dy,dx)-p.a);
          p.a=angle(p.a+clamp(yaw,-seconds*14,seconds*14));
        }
      }else{
        p.a=angle(p.a+side*TURN_SPEED*seconds);
        const forward=(input.forward||input.gas||input.run?1:0)-(input.backward||input.reverse?1:0);
        dx=Math.cos(p.a)*forward;dy=Math.sin(p.a)*forward;
        if(Number.isFinite(input.moveX)&&Number.isFinite(input.moveY)){dx=input.moveX;dy=input.moveY;}
      }
      const magnitude=Math.hypot(dx,dy);
      if(!magnitude||input.brake||input.handbrake)return false;
      dx/=Math.max(1,magnitude);dy/=Math.max(1,magnitude);
      const speed=(input.run?SPEED*2:SPEED)*(globalThis.drivingNeeds?.pace(g)??1);
      const target={x:p.x+dx*speed*seconds,y:p.y+dy*speed*seconds};
      if(!withinWalkRadius(target,p.parked)){p.notice="Pieszo możesz oddalić się do "+WALK_RADIUS+" m od zaparkowanego pojazdu. Dalej pojedź samochodem.";return false;}
      const bodies=bodiesAt(g,p,12);
      let q=target;
      if(!segmentClear(g,p,q,bodies)){
        // Sliding is allowed only along a collision-free swept segment.
        const slides=[{x:target.x,y:p.y},{x:p.x,y:target.y}].sort((a,b)=>Math.hypot(b.x-p.x,b.y-p.y)-Math.hypot(a.x-p.x,a.y-p.y));
        q=slides.find(v=>withinWalkRadius(v,p.parked)&&Math.hypot(v.x-p.x,v.y-p.y)>.00001&&segmentClear(g,p,v,bodies));
        if(!q)return false;
      }
      const distance=Math.hypot(q.x-p.x,q.y-p.y);
      p.x=q.x;p.y=q.y;p.walkDistance+=distance;p.walking=distance>.00001;p.v=distance/seconds;
      // One distance clock for the soles and sound. No step on blocked
      // input. Do not recompute older strides when the player starts to run.
      const u=clamp((p.v-1.65)/1.14,0,1),run=u*u*(3-2*u);
      const goal=.49+.235*clamp(p.v/1.5,0,1)+.295*run;
      p.stepLength=Number.isFinite(p.stepLength)?p.stepLength+(goal-p.stepLength)*(1-Math.exp(-seconds*11)):goal;
      p.stepPhase=(p.stepPhase??.53)+distance/p.stepLength;
      return p.walking;
    }
    function pose(g) {
      if(!active(g))return g;
      const p=g.playerAvatar;
      return {id:playerId,x:p.x,y:p.y,a:p.a,z:Math.max(0,E.practiceElevation?.(p.x,p.y)||0),v:p.v||0,walking:p.walking===true,walkDistance:p.walkDistance,gaitDistance:p.walkDistance,stepPhase:p.stepPhase,stepLength:p.stepLength,height:1.76,length:.5,width:.5,player:true};
    }
    function serialize(g) {
      if(!active(g))return null;
      const p=g.playerAvatar;
      return {version:VERSION,outside:true,x:p.x,y:p.y,a:p.a,walkDistance:p.walkDistance,parked:{...p.parked}};
    }
    function restore(g,saved) {
      g.playerAvatar=null;
      if(saved==null)return {ok:true,code:"inside"};
      if(saved.version!==VERSION||saved.outside!==true||!finitePose(saved)||!finitePose(saved.parked)||!Number.isInteger(saved.parked.index)||!Number.isFinite(saved.walkDistance)||saved.walkDistance<0||saved.walkDistance>1e9||!inWorld(saved)||!inWorld(saved.parked))return fail("invalid-save","Nieprawidłowy zapis pozycji pieszej.");
      if(saved.parked.index!==g.index||Math.hypot(saved.parked.x-g.x,saved.parked.y-g.y)>.05||Math.abs(angle(saved.parked.a-g.a))>.005||Math.hypot(saved.x-g.x,saved.y-g.y)>Math.min(WALK_RADIUS,saved.walkDistance+E.vehicle(g.index).width+3))return fail("mismatched-save","Zapis pieszego nie pasuje do zaparkowanego pojazdu.");
      const why=blocked(g);if(why)return why;
      const raw={x:saved.x,y:saved.y,a:angle(saved.a)},bodies=bodiesAt(g,raw,12);
      let at=clear(raw,bodies)?raw:E.pedestrianGroundPose?.(raw,bodies,RADIUS);
      // Traffic may have moved while logged out. Search only the immediate
      // clear ground; reject rather than relocating to another street or roof.
      if(!at||!clear(at,bodies)||!withinWalkRadius(at,g)||Math.hypot(at.x-raw.x,at.y-raw.y)>3.15||
         E.propertySegmentClear?.(raw,at,null,RADIUS,false)===false)return fail("occupied-save","Miejsce zapisanej postaci jest zajęte. Pozostajesz w swoim pojeździe.");
      g.playerAvatar={version:VERSION,outside:true,id:playerId,x:at.x,y:at.y,a:angle(at.a),walkDistance:saved.walkDistance,stepPhase:.53,walking:false,v:0,parked:{index:g.index,x:g.x,y:g.y,a:g.a}};
      g.v=0;g.handbrake=true;g.braking=true;
      return {ok:true,code:"outside"};
    }
    return Object.freeze({active,exit,enter,seatTarget,step,pose,serialize,restore,notice:g=>active(g)?g.playerAvatar.notice||"":"",speed:SPEED,radius:RADIUS,walkRadius:WALK_RADIUS});
  }
  const api=Object.freeze({create,version:VERSION});
  root.TrenerkiDrivingPlayer=api;
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
