// Regression: grey patches across the back of the player's coat during a run.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false});
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const {citizenProfile,citizenMesh}=new Function('E',
 part(' function citizenHash(',' function uniqueCitizens(')+part(' function citizenMesh(',' function citizenProjectedFaces(')+
 'return {citizenProfile,citizenMesh};')(E);
let tested=0;
for(const speed of [1.5,3])for(const scale of [23,70])for(let j=0;j<40;j++){
 const p={id:'player-avatar',x:0,y:0,a:0,player:true,walking:true,gaitSpeed:speed,gaitPhase:j/40,stepLength:speed>2?1.02:.725};
 const m=citizenProfile(p),rig={},legs=[];
 assert.equal(m.style,'coat');
 citizenMesh(p,j/40,scale,null,null,null,1,null,rig);
 citizenMesh(p,j/40,scale,x=>x,(q,c)=>{if(c===m.pants)legs.push(...q)},c=>c,1);
 const top=Math.max(...legs.map(q=>q[2])),hem=rig.hip[2]-.16*m.height;
 assert.ok(top<=hem+.0031&&top>=hem-.001,'trousers must end under the moving coat');
 tested++;
}
console.log('PASS moving coat and trousers in '+tested+' walk/run frames');
