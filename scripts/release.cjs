/* Bump all shell/cache version identifiers together before a GitHub Pages app release.
   Usage: node scripts/release.cjs 1.2.0 "Release notes" */
const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),args=process.argv.slice(2),version=args.shift();
if(!version||!/^\d+\.\d+\.\d+$/.test(version))throw new Error("Specify a version: major.minor.patch");
const prev=JSON.parse(fs.readFileSync(path.join(root,"version.json"),"utf8"));
const read=f=>fs.readFileSync(path.join(root,f),"utf8"),write=(f,s)=>fs.writeFileSync(path.join(root,f),s);
for(const [file,pattern] of [["app.js",/const APP_VERSION="[^"]+";/],["sw.js",/const VERSION="[^"]+";/]]){
 const old=read(file);if(!pattern.test(old))throw Error(file+" version not found");
 write(file,old.replace(pattern,x=>x.replace(/"[^"]+"/,'"'+version+'"')));
}
const old=read("index.html");if(!old.includes("?v="+prev.version))throw Error("Old asset version missing");
write("index.html",old.split("?v="+prev.version).join("?v="+version));
write("version.json",JSON.stringify({version,notes:args.join(" ")||"Neue App-Version."},null,2)+"\n");
console.log("Prepared app release "+version);
