// Feed one private observation per invocation through stdin. Never commit the input.
// Use a new random observation token for each learner and build. No names or answers.
// One JSON row per observed interval. Pause the clock for absence, idle time, waiting
// for review, and interruptions. A report is a calculation, never a certificate.
// node scripts/check-sja-observation.mjs < /private/observation.jsonl
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'

const fields = 'activity,build,course,end,locale,observation,source,start,unit'
const course = 'no-sja-risikovurdering'
const timestamp = value => {
  assert(typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value))
  const time = Date.parse(value)
  assert(Number.isFinite(time) && new Date(time).toISOString() === value)
  return time
}
export function summarize(input, now = Date.now()) {
  const rows = input.trim().split(/\r?\n/).map(line => JSON.parse(line))
  const totals = { reading: 0, practice: 0, review: 0, assessment: 0 }
  const units = new Set()
  let finish = 0
  for (const row of rows) {
    assert(Object.keys(row).sort().join(',') === fields)
    assert(row.course === course && row.source === 'observed-active')
    assert(typeof row.build === 'string' && /^[a-f0-9]{64}$/.test(row.build))
    assert(typeof row.observation === 'string' && /^[a-f0-9]{32}$/.test(row.observation))
    assert(['pl','nb','en'].includes(row.locale))
    for (const key of ['build','locale','observation']) assert(row[key] === rows[0][key])
    assert(typeof row.unit === 'string' && /^(L([1-9]|[12]\d|30)|S[1-8]|final)$/.test(row.unit))
    assert(typeof row.activity === 'string' && Object.hasOwn(totals, row.activity))
    if (!row.unit.startsWith('L')) assert(row.activity === 'assessment')
    const start = timestamp(row.start), end = timestamp(row.end)
    assert(start >= finish && end > start && end <= now)
    totals[row.activity] += end-start
    finish = end
    units.add(row.unit)
  }
  const activeMs = Object.values(totals).reduce((a,b)=>a+b,0)
  const missing = [...Array.from({length:30},(_,i)=>'L'+(i+1)),
    ...Array.from({length:8},(_,i)=>'S'+(i+1)), 'final'].filter(u=>!units.has(u))
  return {course, build:rows[0].build,locale:rows[0].locale,intervals:rows.length,
    digest:createHash('sha256').update(input).digest('hex'),missing,totalsMs:totals,activeMs,
    minutes:Math.floor(activeMs/60000), meetsDuration:activeMs>=480*60000,
    requiresIndependentVerification:true}
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const result=summarize(readFileSync(0,'utf8'))
    console.log(JSON.stringify(result))
    if (result.missing.length || !result.meetsDuration) process.exitCode=1
  } catch {
    console.error('Invalid SJA observation. Check format, version, source and interval ordering.')
    process.exitCode=2
  }
}
