// Synthetic intervals test arithmetic only. They are never saved as human evidence.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {summarize,observationBuild} from './check-sja-observation.mjs'
const t=Date.UTC(2025,0,1)
const iso=ms=>new Date(t+ms).toISOString()
const interval=(unit,start,end,activity='assessment')=>({
  course:'no-sja-risikovurdering',source:'observed-active',build:'a'.repeat(64),
  observation:'b'.repeat(32),locale:'pl',unit,start:iso(start),end:iso(end),activity
})
const test=rows=>summarize(rows.map(r=>JSON.stringify(r)).join('\n'),t+86400000)
const first=interval('L1',0,60000,'reading')
const last=interval('L1',3600000,3660000,'practice')
assert.equal(test([first,last]).minutes,2)
assert.equal(test([first,last]).missing.length,38)
assert.equal(test([interval('L1',0,28799999)]).meetsDuration,false)
assert.equal(test([interval('L1',0,28800000)]).meetsDuration,true)
const all=Array.from({length:39},(_,i)=>interval(i<30?'L'+(i+1):i<38?'S'+(i-29):'final',i*60000,(i+1)*60000))
assert.deepEqual(test(all).missing,[])
assert.equal(test(all).meetsDuration,false)
for (const mutation of [{source:'simulation'},{locale:'nb'},{build:'c'.repeat(64)},
  {observation:'a'.repeat(32)},{unit:'S9'},{unit:'L31'},{unit:'final'},
  {start:first.start},{end:last.start},{end:iso(86400001)},{end:'2025-02-30'},
  {name:'unwanted'},{activity:'idle'},{activity:'__proto__'}]) {
  assert.throws(()=>test([first,{...last,...mutation}]))
}
assert.throws(()=>test([first,first]))
assert.throws(()=>test([]))
const web='1'.repeat(40), content='2'.repeat(64)
const build=observationBuild(web,content)
assert.equal(test(all).buildMatched,false)
const input=JSON.stringify({...first,build})
const measured=summarize(input,t+86400000,build)
assert(measured.buildMatched && measured.requiresIndependentVerification)
assert(!measured.meetsDuration && measured.missing.length===38)
for(const invalid of [observationBuild('3'.repeat(40),content),observationBuild(web,'4'.repeat(64))]){
  assert.throws(()=>summarize(input,t+86400000,invalid),/different build/)
}
assert.throws(()=>observationBuild('main',content))
assert.throws(()=>observationBuild(web,''))
assert.equal(test([first,last]).unitMs.L1,120000)
assert.deepEqual(test(all).missingActivities,['reading','practice','review'])
// Same build, 39 units, 480 minutes in both cases. Only the second
// synthetic input covers all of the specified activities.
const long=all.map((r,i)=>({...r,build,end:i===38?iso(480*60000):r.end}))
function verify(rows){
  const script=fileURLToPath(new URL('./check-sja-observation.mjs',import.meta.url))
  const result=spawnSync(process.execPath,[script,'--verify',web,content],{
    input:rows.map(r=>JSON.stringify(r)).join('\n'),encoding:'utf8'
  })
  const report=JSON.parse(result.stdout)
  assert(report.requiresIndependentVerification && report.buildMatched && report.meetsDuration)
  assert.deepEqual(report.missing,[])
  assert.equal(Object.values(report.unitMs).reduce((a,b)=>a+b),report.activeMs)
  return result.status
}
assert.equal(verify(long),1)
const types=['reading','practice','review']
assert.equal(verify(long.map((r,i)=>i<30?{...r,activity:types[i%3]}:r)),0)
console.log('SJA observation arithmetic and rejection checks passed (synthetic).')
