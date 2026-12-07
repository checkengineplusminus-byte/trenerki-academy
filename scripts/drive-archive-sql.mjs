// Emit a transactional SQL snapshot of trusted, versioned game model sources.
// No database credentials, no network, no writes to the database.
// Usage: node scripts/drive-archive-sql.mjs HEAD > drive-archive.sql
// Execute the result only through an authorized Supabase/SQL operator.
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
const ref=process.argv[2]||"HEAD";
if(process.argv.length>3||!ref||ref.startsWith("-"))throw Error("Expected one trusted Git ref");
const git=(args)=>execFileSync("git",args,{maxBuffer:16*1024*1024});
const commit=git(["rev-parse","--verify",ref+"^{commit}"]).toString("utf8").trim();
if(!/^[0-9a-f]{40}$/.test(commit))throw Error("Invalid Git commit");
const paths=["public/academy/driving-world.html","public/academy/driving-world-engine.js","public/academy/driving-authored-mesh.js","public/academy/driving-authored-renderer.js","public/academy/driving-theory-content.js"];
const files=new Map();
const hash=(algo,data)=>createHash(algo).update(data).digest("hex");
for(const path of paths){
 const bytes=git(["show",commit+":"+path]),body=bytes.toString("utf8"),sha=git(["rev-parse",commit+":"+path]).toString("utf8").trim();
 if(!Buffer.from(body,"utf8").equals(bytes)||body.length<1000)throw Error("Invalid source "+path);
 const computed=hash("sha1",Buffer.concat([Buffer.from("blob "+bytes.length+"\0"),bytes]));
 if(computed!==sha)throw Error("Git hash mismatch "+path);
 files.set(path,{body,sha,sha256:hash("sha256",bytes)});
}
function lit(value){const text=String(value);let i=0,tag="$ta_drive_archive$";while(text.includes(tag))tag="$ta_drive_archive_"+(++i)+"$";return tag+text+tag;}
const world=new Function(files.get(paths[1]).body+"\nreturn worldEngine({population:false});")();
const catalog=world.R.vehicles.map((v,i)=>({id:"vehicle:"+(v.model||"base-"+String(i).padStart(2,"0")),path:paths[1],kind:"vehicle",label:v.label||v.model||v.cat,spec:{...v,legacy_index:i,geometry_source:"Archived world and renderer"}}));
catalog.push({id:"human:retro-procedural-v1",path:paths[0],kind:"human",label:"Postacie — Polska, lata 80. i początek 90.",spec:{procedural:true,identity:"stable citizen ID",era:"1980–1993"}},{id:"animal:procedural-world-v1",path:paths[0],kind:"animal",label:"Zwierzęta domowe i dzikie",spec:{procedural:true,simulation_source:paths[1],geometry_source:paths[0]}});
if(!catalog.length||new Set(catalog.map(x=>x.id)).size!==catalog.length||catalog.some(x=>!(/^[a-z0-9:_-]+$/.test(x.id))))throw Error("Invalid or duplicate model IDs");
const sql=["begin;","insert into public.ta_drive_asset_releases(git_commit,description) values ("+lit(commit)+","+lit("Driving Academy model source archive; Git commit, not proof of live deployment.")+") on conflict do nothing;"];
for(const [path,f] of files){
 sql.push("insert into public.ta_drive_asset_blobs(git_blob_sha,sha256_hex,source_text) values ("+lit(f.sha)+","+lit(f.sha256)+","+lit(f.body)+") on conflict do nothing;");
 sql.push("insert into public.ta_drive_asset_release_files(git_commit,source_path,git_blob_sha) values ("+lit(commit)+","+lit(path)+","+lit(f.sha)+") on conflict do nothing;");
}
sql.push("insert into public.ta_drive_model_versions(model_id,git_commit,source_path,kind,label,spec) values "+catalog.map(x=>"("+[lit(x.id),lit(commit),lit(x.path),lit(x.kind),lit(x.label),lit(JSON.stringify(x.spec))+"::jsonb"].join(",")+")").join(",\n")+" on conflict do nothing;","commit;");
process.stdout.write(sql.join("\n")+"\n");
