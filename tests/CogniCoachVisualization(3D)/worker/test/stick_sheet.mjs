// Stick-figure contact sheet of compiled scripts (7 frames: front row, then side row; left limbs blue, right red).
//   node --import ./motions/json_hook.mjs test/stick_sheet.mjs out.png "label::script" ...  writes out.png.html;
//   screenshot that page (any browser) to get the picture.
// node --import ./motions/json_hook.mjs sheet.mjs out.png "label::script" ...  stick figures: front row and side row, 7 frames
 import fs from "node:fs";
const { track } = await import(process.cwd() + "/motions/probe.mjs");
const [out, ...items] = process.argv.slice(2);
const data = items.map((it) => { let [label, script] = it.includes("::") ? it.split("::") : [it, it]; script = script.replace(/\\n/g, "\n"); try { const { pts } = track(script); return { label, script, pts }; } catch (e) { return { label, script, err: String(e.message) }; } });
const html = `<html><body style="margin:0;background:#fff"><canvas id=c></canvas><script>
const D=${JSON.stringify(data)}, N=7, W=120, H=150, c=document.getElementById("c"); c.width=N*2*W; c.height=D.length*(H+16); const g=c.getContext("2d");
const BONES=[["pelvis","chest"],["chest","neck"],["neck","head"],["neck","right_shoulder"],["right_shoulder","right_elbow"],["right_elbow","right_hand"],["neck","left_shoulder"],["left_shoulder","left_elbow"],["left_elbow","left_hand"],["pelvis","right_hip"],["right_hip","right_knee"],["right_knee","right_foot"],["pelvis","left_hip"],["left_hip","left_knee"],["left_knee","left_foot"]];
D.forEach((d,r)=>{ const y0=r*(H+16); g.fillStyle="#000"; g.font="11px sans-serif"; g.fillText(d.label+(d.err?"  ERROR "+d.err:""),2,y0+11); if(!d.pts) return;
  let lo=1e9; d.pts.forEach(p=>{for(const k in p) if(Array.isArray(p[k])) lo=Math.min(lo,p[k][1]);});
  for(let v=0;v<2;v++) for(let i=0;i<N;i++){ const p=d.pts[Math.round(i*(d.pts.length-1)/(N-1))], x0=(v*N+i)*W, s=H/2.4, cx=x0+W/2, by=y0+16+H-6;
    g.strokeStyle="#ccc"; g.beginPath(); g.moveTo(x0+4,by); g.lineTo(x0+W-4,by); g.stroke(); if(i===0&&v===1){g.strokeStyle="#000";g.beginPath();g.moveTo(x0,y0+14);g.lineTo(x0,y0+H+14);g.stroke();}
    const P=k=>{const q=p[k]; if(!q) return null; return [cx+(v? q[2]-p.pelvis[2] : q[0]-p.pelvis[0])*s*(v?1:-1)*(v?1:1), by-(q[1]-lo)*s];};
    BONES.forEach(([a,b])=>{const A=P(a),B=P(b); if(!A||!B) return; g.strokeStyle=/left/.test(a+b)?"#1f5fd1":/right/.test(a+b)?"#d1361f":"#333"; g.lineWidth=2; g.beginPath(); g.moveTo(A[0],A[1]); g.lineTo(B[0],B[1]); g.stroke();});
    const h=P("head"); g.fillStyle="#333"; g.beginPath(); g.arc(h[0],h[1],5,0,7); g.fill(); }
});
</script></body></html>`;
fs.writeFileSync(out + ".html", html);
