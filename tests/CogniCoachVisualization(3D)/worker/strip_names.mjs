// drops the debug names from a wasm file (11 MB of a development build that nobody sees)
import fs from "node:fs"; const f=process.argv[2], b=fs.readFileSync(f); let p=8; const out=[b.subarray(0,8)]; const leb=()=>{let r=0,s=0,x;do{x=b[p++];r|=(x&127)<<s;s+=7;}while(x&128);return r>>>0;};
while(p<b.length){const a=p,id=b[p++],n=leb(),q=p; let nm=""; if(id===0){const l=leb();nm=b.subarray(p,p+l).toString();} if(nm!=="name") out.push(b.subarray(a,q+n)); p=q+n;}
fs.writeFileSync(f,Buffer.concat(out)); console.log("stripped",(b.length/1e6).toFixed(1),"->",(Buffer.concat(out).length/1e6).toFixed(1),"MB");
