/* © 2026 TRENERKI. Player movement uses the same metre-based world as driving. */
(function (root) {
  "use strict";
  const VERSION = 1, RADIUS = .34, SPEED = 1.5, TURN_SPEED = 2.3, MAX_DT = .1, WALK_RADIUS = 120;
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
    const landSafe = p => inWorld(p) && !["water","boundary","airport"].includes(E.landAt(p.x,p.y)) && !E.railCorridor?.(p.x,p.y);
    const withinWalkRadius = (p, parked) => Math.hypot(p.x-parked.x,p.y-parked.y)<=WALK_RADIUS;
    const bodiesAt = (g,p,radius=12) => E.pedestrianSceneBodies(g,p.x,p.y,radius);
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
      g.playerAvatar={version:VERSION,outside:true,id:playerId,x:at.x,y:at.y,a:g.a,walkDistance:0,walking:false,v:0,parked:{index:g.index,x:g.x,y:g.y,a:g.a}};
      g.v=0;g.handbrake=true;g.braking=true;
      return {ok:true,code:"outside",reason:"Jesteś na zewnątrz. Podejdź do pojazdu, żeby ponownie wsiąść."};
    }
    function segmentClear(g,a,b,bodies) {
      if(E.propertySegmentClear && !E.propertySegmentClear(a,b,null,RADIUS,false))return false;
      const length=Math.hypot(b.x-a.x,b.y-a.y),steps=Math.max(1,Math.ceil(length/.10));
      for(let i=1;i<=steps;i++)if(!clear({x:a.x+(b.x-a.x)*i/steps,y:a.y+(b.y-a.y)*i/steps},bodies))return false;
      return true;
    }
    function enter(g) {
      if(!active(g))return fail("inside","Jesteś już w pojeździe.");
      if(!carUnchanged(g))return fail("vehicle-moved","Pojazd zmienił pozycję. Podejdź do jego aktualnego miejsca postoju.");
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
      const turn=(input.right?1:0)-(input.left?1:0);
      p.a=angle(p.a+turn*TURN_SPEED*seconds);
      const forward=(input.forward||input.gas||input.run?1:0)-(input.backward||input.reverse?1:0);
      let dx=Math.cos(p.a)*forward,dy=Math.sin(p.a)*forward;
      if(Number.isFinite(input.moveX)&&Number.isFinite(input.moveY)){dx=input.moveX;dy=input.moveY;}
      const magnitude=Math.hypot(dx,dy);
      if(!magnitude||input.brake||input.handbrake)return false;
      dx/=Math.max(1,magnitude);dy/=Math.max(1,magnitude);
      const speed=input.run?SPEED*2:SPEED;
      const target={x:p.x+dx*speed*seconds,y:p.y+dy*speed*seconds};
      if(!withinWalkRadius(target,p.parked)){p.notice="Pieszo możesz oddalić się do 120 m od zaparkowanego pojazdu. Dalej pojedź samochodem.";return false;}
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
      return p.walking;
    }
    function pose(g) {
      if(!active(g))return g;
      const p=g.playerAvatar;
      return {id:playerId,x:p.x,y:p.y,a:p.a,z:Math.max(0,E.practiceElevation?.(p.x,p.y)||0),v:p.v||0,walking:p.walking===true,walkDistance:p.walkDistance,gaitDistance:p.walkDistance,height:1.76,length:.5,width:.5,player:true};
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
      g.playerAvatar={version:VERSION,outside:true,id:playerId,x:at.x,y:at.y,a:angle(at.a),walkDistance:saved.walkDistance,walking:false,v:0,parked:{index:g.index,x:g.x,y:g.y,a:g.a}};
      g.v=0;g.handbrake=true;g.braking=true;
      return {ok:true,code:"outside"};
    }
    return Object.freeze({active,exit,enter,step,pose,serialize,restore,notice:g=>active(g)?g.playerAvatar.notice||"":"",speed:SPEED,radius:RADIUS,walkRadius:WALK_RADIUS});
  }
  const api=Object.freeze({create,version:VERSION});
  root.TrenerkiDrivingPlayer=api;
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
