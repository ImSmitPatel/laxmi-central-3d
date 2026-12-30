/** Overhead picture of the 3D map for the Location page.
 * Needs puppeteer-core, Google Chrome and the built site running: node tools/map/capture.mjs http://localhost:3000 top.png
 * Then colour grade it with tools/map/grade.py. */
import fs from "node:fs";
import puppeteer from "puppeteer-core";
const [, , B, OUT] = process.argv, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--enable-gpu", "--use-angle=metal", "--ignore-gpu-blocklist"] });
const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 });
// ground covered in metres from the plot: west, east, south, north (same values in src/components/LocationMap.tsx)
const [X0,X1,Y0,Y1]=[-1900,500,-450,830],W=3840,H=2048;
try{await p.evaluateOnNewDocument(()=>{const t=new EventTarget();window.__seen=[];t.addEventListener("observe",e=>window.__seen.push(e.detail));window.__THREE_DEVTOOLS__=t});
await p.goto(B+"/explore");await p.waitForSelector("button.place3d",{timeout:20000}).catch(()=>{});await wait(4000);
const u=await p.evaluate(([X0,X1,Y0,Y1,W,H])=>{const gl=window.__seen.find(o=>o.render&&o.shadowMap),sc=window.__seen.filter(o=>o.isScene).sort((a,b)=>{let n=0,m=0;a.traverse(()=>n++);b.traverse(()=>m++);return m-n})[0];
let sun;sc.traverse(o=>{if(o.isDirectionalLight)sun=o});const cx=(X0+X1)/2,cz=-(Y0+Y1)/2;
const c=sun.shadow.camera.clone();c.left=-(X1-X0)/2;c.right=(X1-X0)/2;c.top=(Y1-Y0)/2;c.bottom=-(Y1-Y0)/2;c.near=1;c.far=1600;c.position.set(cx,900,cz);c.up.set(0,0,-1);c.lookAt(cx,0,cz);c.updateProjectionMatrix();c.updateMatrixWorld(true);
sc.fog.near=1e6;sc.fog.far=2e6;
const d=[1100,1500,-800];sun.position.set(cx+d[0],d[1],cz+d[2]);sun.target.position.set(cx,0,cz);sc.add(sun.target);sun.target.updateMatrixWorld();sun.updateMatrixWorld();
const s=sun.shadow;s.camera.left=-1500;s.camera.right=1500;s.camera.top=1300;s.camera.bottom=-1300;s.camera.near=100;s.camera.far=4200;s.camera.updateProjectionMatrix();s.mapSize.set(8192,8192);s.map?.dispose();s.map=null;s.normalBias=.8;s.bias=-.0006;
let n=0;sc.traverse(o=>{if(o.isMesh&&o.visible){n++;if(!o.material.transparent){o.castShadow=o.castShadow||!!(o.geometry.boundingSphere&&o.material.vertexColors&&o.material.map);o.receiveShadow=true}}});
gl.shadowMap.needsUpdate=true;gl.setPixelRatio(1);gl.setSize(W,H,false);gl.render(sc,c);return [n,gl.domElement.toDataURL("image/png")]},[X0,X1,Y0,Y1,W,H]);
fs.writeFileSync(OUT,Buffer.from(u[1].split(",")[1],"base64"));console.log("meshes",u[0])}catch(e){console.log("FAIL",e.message)}await browser.close();
