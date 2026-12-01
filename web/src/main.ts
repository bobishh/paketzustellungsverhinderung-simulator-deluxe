import './style.css';
import './abort-timeout';
import {installMapLayer} from './map-layer';
import './mouse';
import './audio';
import {setSoftwareRendering} from './render-quality';
import {selectRenderer} from './browser-graphics.mjs';
import {initProfile} from './profile';
import {restoreIdentity} from './identity';
import {mesh} from './mesh';
import {initServices,publish,send,setPhotoDownload} from './services';
declare global {var paketArgs:string[];var paketMesh:typeof mesh;var paketPhoto:(bytes:Uint8Array,index:number)=>void;}
const callbackHash=location.pathname==='/identity/return'?location.hash:null;
if(callbackHash!==null)history.replaceState(null,'','/identity/return');
globalThis.paketNotify=text=>publish('paket-notice',text);
const ready=restoreIdentity(callbackHash).then(async path=>{if(path?.startsWith('/')&&!path.startsWith('//'))history.replaceState(null,'',path);await initProfile();}).catch(error=>{paketNotify(`Identity: ${error.message}`);throw error;});
void ready.catch(()=>undefined);
initServices(ready);
let photoUrl:string|undefined,photoName='';
globalThis.paketPhoto=(bytes,index)=>{if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=URL.createObjectURL(new Blob([bytes.slice().buffer],{type:'image/png'}));photoName=`delivery-${index+1}-${Date.now()}.png`;publish('paket-photo',{ready:true});paketNotify('Photo filed. Open Photo to download.');};
setPhotoDownload(()=>{if(!photoUrl){paketNotify('Take a delivery photo first.');return;}const link=document.createElement('a');link.href=photoUrl;link.download=photoName;link.click();});
const canvas=document.querySelector<HTMLCanvasElement>('#game')!;
const boot=document.querySelector<HTMLElement>('#bootstrap')!,bootStatus=document.querySelector<HTMLElement>('#boot-status')!,retry=document.querySelector<HTMLButtonElement>('#boot-retry')!;
let bootTimer:ReturnType<typeof setTimeout>|undefined;
let bootReady=false;
function bootError(message:string){
 clearTimeout(bootTimer);
 boot.hidden=false;
 boot.classList.add('failed');
 bootStatus.textContent=message;
 retry.hidden=false;
}
window.addEventListener('paket-bootstrap-error',event=>bootError(String((event as CustomEvent).detail)));
window.addEventListener('paket-ui-ready',()=>{
 bootReady=true;
 clearTimeout(bootTimer);
 boot.hidden=true;
 canvas.focus({preventScroll:true});
});
window.addEventListener('error',event=>{if(!bootReady)bootError(event.message||'The renderer stopped. Retry loading the game.');});
window.addEventListener('unhandledrejection',event=>{if(!bootReady)bootError(event.reason instanceof Error?event.reason.message:String(event.reason));});
retry.onclick=()=>{
 if(canvas.dataset.renderer!=='webgpu'){location.reload();return;}
 const url=new URL(location.href);url.searchParams.set('renderer','webgl2');location.assign(url);
};
async function start(){
 bootTimer=setTimeout(()=>bootError('The renderer did not start within 90 seconds. Retry loading the game.'),90000);
 try{
  // A solo shift can start when identity is unavailable. Sign-in returns still report errors.
  await (callbackHash===null ? ready.catch(()=>undefined) : ready);
  const query=new URLSearchParams(location.search),join=new URLSearchParams(location.hash.slice(1)).has('join');
  const renderer=await selectRenderer({available:['webgpu','webgl2'],requested:query.get('renderer')});
  canvas.dataset.renderer=renderer.id;
  if(renderer.id==='webgpu'){
   retry.textContent='Retry with WebGL 2';
   installMapLayer(active => send({action: active ? 'vector-map' : 'raster-map'}));
  }
  setSoftwareRendering(renderer.software);
  const lat=Number(query.get('lat')),lon=Number(query.get('lon'));
  globalThis.paketArgs=!join&&query.has('lat')&&query.has('lon')&&Number.isFinite(lat)&&Math.abs(lat)<=85&&Number.isFinite(lon)&&Math.abs(lon)<=180?['--lat',String(lat),'--lon',String(lon)]:[];
  if(query.has('press-shot')){paketArgs.push('--press-shot');document.body.classList.add('press-shot');}
  if(query.has('inspect-courier'))paketArgs.push('--inspect-courier');
  const url=renderer.id==='webgl2'?'/game-gl/paket_game.js':'/game/paket_game.js';
  const {default:init}=await import(/* @vite-ignore */url);await init();canvas.focus();
 }catch(error){bootError(error instanceof Error?error.message:String(error));}
}
void start();
