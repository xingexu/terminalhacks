import { useEffect, useRef, useState } from 'react';
import { Images } from 'lucide-react';
import { api } from './model';

type PhotoFolder = FileSystemDirectoryHandle & {
  values(): AsyncIterable<FileSystemDirectoryHandle | FileSystemFileHandle>;
  queryPermission(options: {mode: 'read'}): Promise<PermissionState>;
  requestPermission(options: {mode: 'read'}): Promise<PermissionState>;
};
const pickerWindow = window as Window & {showDirectoryPicker?: (options: {mode:'read'; startIn:'pictures'})=>Promise<PhotoFolder>};

async function storedFolder(key: string, change?: PhotoFolder | null): Promise<PhotoFolder | undefined> {
  const db = await new Promise<IDBDatabase>((resolve,reject)=>{
    const open=indexedDB.open('everwhere-camera-roll',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('folders');
    open.onsuccess=()=>resolve(open.result); open.onerror=()=>reject(open.error);
  });
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('folders',change===undefined?'readonly':'readwrite');
    const store=tx.objectStore('folders');
    const result=change===undefined?store.get(key):change===null?store.delete(key):store.put(change,key);
    tx.oncomplete=()=>{db.close();resolve(change===undefined?result.result:undefined);};
    tx.onabort=()=>{db.close();reject(tx.error);};
  });
}

async function recentPhotos(folder: PhotoFolder): Promise<File[]> {
  const newest: File[]=[];
  for await(const entry of folder.values()){
    if(entry.kind!=='file' || !/\.(?:jpe?g|png|webp)$/i.test(entry.name)) continue;
    const image=await (entry as FileSystemFileHandle).getFile();
    newest.push(image);
    newest.sort((a,b)=>b.lastModified-a.lastModified);
    if(newest.length>3)newest.pop();
  }
  return newest;
}

type Props={base:string; refresh:()=>Promise<void>; pending:number; review:()=>void; request?:number; handled?:()=>void};

export function CameraRoll({base,refresh,pending,review,request,handled}:Props){
  const [folder,setFolder]=useState<PhotoFolder|null>(null);
  const [ready,setReady]=useState(false),[connected,setConnected]=useState(false);
  const [expanded,setExpanded]=useState(false),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
  const input=useRef<HTMLInputElement>(null), lock=useRef(false);
  useEffect(()=>{
    let active=true;
    async function restore(){
      try{
        const saved=await storedFolder(base);
        if(saved){const access=await saved.queryPermission({mode:'read'});if(active){setFolder(saved);setConnected(access==='granted');}}
      }catch{/* Browsers without persistent handles can still select individual photos. */}
      if(active)setReady(true);
    }
    void restore();return()=>{active=false;};
  },[base]);

  async function importFiles(load:()=>Promise<File[]>){
    if(lock.current)return;
    lock.current=true;setBusy(true);setStatus('Getting photos…');
    let id='';
    try{
      const files=await load();
      if(!files.length){setStatus('No JPEG, PNG or WebP photos in this folder.');return;}
      const session=await api<{id:string}>(base+'/capture/sessions',{source:'selected_file',consent:true,keepLocation:false});
      id=session.id;
      let added=0;
      for(const file of files){
        const data=new FormData();data.append('file',file);
        const result=await api<{duplicate?:boolean}>(base+'/capture/sessions/'+id+'/files',data);
        if(!result.duplicate)added++;
      }
      setStatus(added?added+' new '+(added===1?'photo':'photos')+' ready to review.':'These photos have already been imported.');
    }catch(error){setStatus(error instanceof Error?error.message:'Could not read these photos.');}
    finally{
      if(id){await api(base+'/capture/sessions/'+id+'/stop',{}).catch(()=>{});await refresh().catch(()=>{});}
      lock.current=false;setBusy(false);
    }
  }

  async function connect(){
    if(!pickerWindow.showDirectoryPicker){input.current?.click();return;}
    try{
      const picked=await pickerWindow.showDirectoryPicker({mode:'read',startIn:'pictures'});
      setFolder(picked);setConnected(true);setStatus('');
      await storedFolder(base,picked).catch(()=>{});
      await importFiles(()=>recentPhotos(picked));
    }catch(error){
      if((error as Error).name!=='AbortError')setStatus('Choose photos individually or try connecting the folder again.');
    }
  }
  async function useFolder(byVoice=false){
    setExpanded(true);
    if(!folder){setStatus('Choose a photo folder once to use it by voice.');return;}
    try{
      let permission=await folder.queryPermission({mode:'read'});
      if(permission!=='granted'&&!byVoice)permission=await folder.requestPermission({mode:'read'});
      setConnected(permission==='granted');
      if(permission!=='granted'){setStatus('Allow folder access to use the latest photos.');return;}
      await importFiles(()=>recentPhotos(folder));
    }catch{setStatus('Reconnect the folder to use its latest photos.');setConnected(false);}
  }
  const latest=useRef({handled,useFolder});latest.current={handled,useFolder};
  useEffect(()=>{
    if(request && ready){
      latest.current.handled?.();
      if(request<0)setExpanded(true);
      else void latest.current.useFolder(true);
    }
  },[request,ready]);

  return <div className="camera-roll">
    <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}><Images size={15}/>{connected?'Camera roll connected':'Camera roll'}</button>
    {pending>0 && <button type="button" onClick={review}>Review photos ({pending})</button>}
    {expanded && <div className="camera-roll-panel">
      <span>{folder?folder.name:'Choose photos to use in this memory.'}</span>
      {folder?<><button disabled={busy} onClick={()=>void useFolder()}>Use latest 3 photos</button>
        <button disabled={busy} onClick={async()=>{try{await storedFolder(base,null);setFolder(null);setConnected(false);setStatus('Folder disconnected.');}catch{setStatus('Could not disconnect. Please try again.');}}}>Disconnect</button></>:
        pickerWindow.showDirectoryPicker && <button disabled={busy} onClick={()=>void connect()}>Connect folder &amp; use latest 3</button>}
      <button disabled={busy} onClick={()=>input.current?.click()}>Choose photos</button>
      <span role="status">{status}</span>
    </div>}
    <input ref={input} hidden type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={event=>{
      const files=Array.from(event.target.files??[]);event.target.value='';if(files.length)void importFiles(async()=>files);
    }}/>
  </div>;
}
