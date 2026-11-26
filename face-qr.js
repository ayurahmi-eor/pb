/* ================= INTI PROSES ABSENSI ================= */
async function processAttendance(empId,type,method,photo){
 const emp=await getOne('employees',empId);if(!emp)return toast('Karyawan tidak ditemukan','err');
 const shift=await getOne('shifts',emp.shiftId),st=await getSettings(),d=today();
 const id=d+empId;let rec=await getOne('attendance',id);
 const now=nowT();
 if(type==='in'){
  if(rec&&rec.checkIn)return toast('Sudah absen masuk hari ini','warn');
  let late=Math.max(0,tMin(now)-tMin(shift.in)-st.tolerance);
  const status=late>0?'late':'present';
  await put('attendance',rec?{...rec,checkIn:now,status,lateMin:late,method,photo:!!photo}:{id,empId,date:d,checkIn:now,checkOut:null,status,lateMin:late,method,photo:!!photo});
  await addLog(emp.name,'ABSEN_MASUK',empId+' '+now+' ('+method+')'+(late?' TELAT '+late+'m':''));
  toast(late?`⏰ Masuk tercatat — TERLAMBAT ${late} menit`:`✅ Masuk tercatat ${now}`,late?'warn':'ok');
 }else{
  if(!rec||!rec.checkIn)return toast('Belum absen masuk','err');
  if(rec.checkOut)return toast('Sudah absen pulang','warn');
  await put('attendance',{...rec,checkOut:now});
  await addLog(emp.name,'ABSEN_PULANG',empId+' '+now);
  toast('👋 Pulang tercatat '+now,'ok');
 }
 if(photo)await put('facePhotos',{empId,date:d,type,photo,ts:new Date().toISOString()});
 refreshBell();
}

/* ================= FACE RECOGNITION / ABSENSI OTOMATIS ================= */
let faceCameraStream=null, faceModelsReady=false, faceScanTimer=null;
const FACE_MODEL_URL='https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights';

async function loadFaceModels(){
 if(!window.faceapi) throw new Error('Library pengenalan wajah belum termuat. Periksa koneksi internet.');
 if(faceModelsReady) return;
 const status=$('#faceStatus'); if(status)status.textContent='Memuat model pengenalan wajah...';
 await Promise.all([
  faceapi.nets.tinyFaceDetector.loadFromUri(FACE_MODEL_URL),
  faceapi.nets.faceLandmark68Net.loadFromUri(FACE_MODEL_URL),
  faceapi.nets.faceRecognitionNet.loadFromUri(FACE_MODEL_URL)
 ]);
 faceModelsReady=true;
}
function stopFaceCamera(){
 if(faceScanTimer)clearTimeout(faceScanTimer);
 faceScanTimer=null;
 if(faceCameraStream){faceCameraStream.getTracks().forEach(t=>t.stop());faceCameraStream=null;}
}
const _closeModalFace=closeModal;
closeModal=function(){stopFaceCamera();_closeModalFace();};

async function startFaceCamera(video){
 if(!navigator.mediaDevices?.getUserMedia)throw new Error('Browser tidak mendukung akses kamera.');
 faceCameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
 video.srcObject=faceCameraStream;
 await new Promise(resolve=>{video.onloadedmetadata=()=>resolve();});
 await video.play();
}
function faceSnapshot(video){
 const c=document.createElement('canvas');c.width=320;c.height=240;
 c.getContext('2d').drawImage(video,0,0,c.width,c.height);
 return c.toDataURL('image/jpeg',.78);
}

// Dipanggil HR/Admin dari tabel Data Karyawan untuk mendaftarkan wajah satu kali.
async function enrollEmployeeFace(empId){
 const emp=await getOne('employees',empId);if(!emp)return toast('Karyawan tidak ditemukan','err');
 modal(`<h3>📷 Daftarkan Wajah Karyawan</h3>
  <p style="color:var(--muted);margin-bottom:12px">Karyawan: <b>${esc(emp.name)}</b> • ${emp.id}</p>
  <div class="cam-box"><video id="enrollVideo" autoplay muted playsinline></video><div class="face-overlay"><div class="face-ring"></div></div></div>
  <p id="enrollStatus" style="color:var(--muted);font-size:12px;margin-top:10px">Aktifkan kamera, posisikan wajah di dalam lingkaran, lalu simpan.</p>
  <div class="modal-actions"><button class="btn" onclick="closeModal()">Batal</button><button class="btn btn-outline" id="enrollStart">Aktifkan Kamera</button><button class="btn btn-grad" id="enrollSave" disabled>Simpan Wajah</button></div>`);
 $('#enrollStart').onclick=async()=>{try{await loadFaceModels();await startFaceCamera($('#enrollVideo'));$('#enrollSave').disabled=false;$('#enrollStatus').textContent='Kamera aktif. Lihat lurus ke kamera dan simpan wajah.';}catch(e){$('#enrollStatus').textContent=e.message;}};
 $('#enrollSave').onclick=async()=>{
  try{
   const video=$('#enrollVideo');
   const samples=[];
   for(let i=0;i<3;i++){
    const result=await faceapi.detectSingleFace(video,new faceapi.TinyFaceDetectorOptions({inputSize:320,scoreThreshold:.5})).withFaceLandmarks().withFaceDescriptor();
    if(!result)throw new Error('Wajah belum terdeteksi. Posisikan wajah di tengah dan coba lagi.');
    samples.push(Array.from(result.descriptor));
    if(i<2)await new Promise(r=>setTimeout(r,450));
   }
   const avg=samples[0].map((_,i)=>samples.reduce((sum,row)=>sum+row[i],0)/samples.length);
   emp.faceDescriptor=avg;emp.faceRegisteredAt=new Date().toISOString();
   await put('employees',emp);
   await addLog(currentUser?.name||'HR','DAFTAR_WAJAH',emp.name+' ('+emp.id+')');
   closeModal();toast('Wajah '+emp.name+' berhasil didaftarkan','ok');
   if(location.hash==='#/karyawan')route();
  }catch(e){$('#enrollStatus').textContent=e.message||'Gagal menyimpan wajah.';}
 };
}

// Kiosk bisa dibuka dari halaman login. Karyawan tidak perlu mengetik username atau password.
async function openFaceKiosk(){
 try{
  await openDB();await seedIfEmpty();
  modal(`<h3>📷 Absensi Otomatis dengan Wajah</h3>
   <p style="color:var(--muted);margin-bottom:12px">Arahkan wajah ke kamera. Sistem akan mencari kecocokan dan menentukan Masuk/Pulang secara otomatis.</p>
   <div class="cam-box"><video id="kioskVideo" autoplay muted playsinline></video><div class="face-overlay"><div class="face-ring"></div></div></div>
   <div id="faceStatus" style="margin-top:12px;padding:12px;background:#0a0f26;border-radius:10px;color:var(--primary2);text-align:center">Menyiapkan kamera...</div>
   <div class="modal-actions"><button class="btn" onclick="closeModal()">Tutup</button><button class="btn btn-outline" id="faceRetry">Mulai Ulang</button></div>
   <p style="color:var(--muted);font-size:11px;margin-top:10px">Pencocokan memakai data wajah yang didaftarkan HR. Sistem prototipe ini belum memiliki deteksi anti-foto (liveness).</p>`);
  const status=$('#faceStatus'),video=$('#kioskVideo');
  await loadFaceModels();await startFaceCamera(video);
  const employees=(await getAll('employees')).filter(e=>e.status==='active'&&Array.isArray(e.faceDescriptor)&&e.faceDescriptor.length===128);
  if(!employees.length){status.textContent='Belum ada wajah terdaftar. Minta HR membuka Data Karyawan → Daftar Wajah.';return;}
  let locked=false,lastId='',stable=0;
  status.textContent='Kamera aktif. Posisikan wajah di dalam lingkaran...';
  const scan=async()=>{
   if(locked||!faceCameraStream)return;
   try{
    const result=await faceapi.detectSingleFace(video,new faceapi.TinyFaceDetectorOptions({inputSize:320,scoreThreshold:.5})).withFaceLandmarks().withFaceDescriptor();
    if(result){
     let best=null,bestDistance=Infinity;
     for(const e of employees){const distance=faceapi.euclideanDistance(result.descriptor,new Float32Array(e.faceDescriptor));if(distance<bestDistance){bestDistance=distance;best=e;}}
     if(best&&bestDistance<0.48){
      if(lastId===best.id)stable++;else{lastId=best.id;stable=1;}
      status.textContent=`Wajah terdeteksi: ${best.name}. Memastikan kecocokan (${stable}/3)...`;
      if(stable>=3){
       locked=true;
       const record=await getOne('attendance',today()+best.id);
       const type=!record||!record.checkIn?'in':!record.checkOut?'out':null;
       if(!type){status.textContent=`${best.name} sudah menyelesaikan absensi hari ini.`;toast('Absensi hari ini sudah lengkap','warn');stopFaceCamera();return;}
       const photo=faceSnapshot(video);
       await processAttendance(best.id,type,'face',photo);
       status.textContent=`✅ ${best.name} — Absensi ${type==='in'?'MASUK':'PULANG'} berhasil dicatat pada ${nowT()}.`;
       stopFaceCamera();
       return;
      }
     }else{lastId='';stable=0;status.textContent='Wajah belum dikenali. Pastikan HR sudah mendaftarkan wajah Anda.';}
    }else{lastId='';stable=0;status.textContent='Mencari wajah... Posisikan wajah di tengah kamera.';}
   }catch(e){status.textContent='Terjadi kesalahan saat membaca wajah: '+e.message;}
   faceScanTimer=setTimeout(scan,450);
  };
  scan();
  $('#faceRetry').onclick=()=>{stopFaceCamera();closeModal();openFaceKiosk();};
 }catch(e){const el=$('#faceStatus');if(el)el.textContent=e.message;else toast(e.message,'err');}
}

// Halaman Face Attendance di dalam dashboard juga menggunakan pencocokan otomatis.
ROUTES.face={view:()=>`
 <div class="page-head"><h2><span class="hicon">📷</span> Face Attendance</h2></div>
 <div class="card glow" style="max-width:760px;margin:auto;text-align:center">
  <p style="color:var(--muted);margin-bottom:14px">Tidak perlu memilih karyawan atau mengetik ID. Sistem mengenali wajah yang sudah terdaftar.</p>
  <button class="btn btn-grad" id="btnOpenFaceScan">▶ Mulai Absensi Wajah</button>
  <div class="card" style="margin-top:16px;text-align:left"><b>Petunjuk</b><ol style="margin:10px 0 0 20px;color:var(--muted);line-height:1.8"><li>Pastikan wajah sudah didaftarkan oleh HR.</li><li>Izinkan akses kamera.</li><li>Arahkan wajah ke kamera selama beberapa detik.</li><li>Jenis absensi Masuk/Pulang ditentukan otomatis.</li></ol></div>
 </div>`,
 init:()=>{$('#btnOpenFaceScan').onclick=openFaceKiosk;}
};
$('#btnFaceKiosk')?.addEventListener('click',openFaceKiosk);

/* ================= QR ATTENDANCE ================= */
let qrScanner=null;
ROUTES.qr={view:()=>`
 <div class="page-head"><h2><span class="hicon">▦</span> QR Attendance</h2></div>
 <div class="grid g2">
  <div class="card"><b>📡 Scan QR Code</b>
   <div id="qrReader" style="margin-top:14px"></div>
   <div style="display:flex;gap:10px;margin-top:12px"><button class="btn btn-grad" id="btnScan">▶ Mulai Scan</button>
   <button class="btn" id="btnStopScan">⏹ Stop</button></div>
   <label style="margin-top:16px">Atau input manual ID</label>
   <div class="filters"><input id="qrManual" placeholder="EMP-1001"><select id="qrType"><option value="in">Masuk</option><option value="out">Pulang</option></select>
   <button class="btn btn-outline" id="btnQrGo">Proses</button></div>
   <p style="color:var(--muted);font-size:12px;margin-top:10px">⚠️ QR statis dapat difoto/dibagikan. Untuk produksi, gunakan QR dinamis + token masa berlaku.</p>
  </div>
  <div class="card"><b>🎫 Generate & Cetak QR</b>
   <div class="filters" style="margin-top:12px"><div class="f"><label>Karyawan</label><select id="qrEmp"></select></div></div>
   <div id="qrPreview" style="text-align:center;margin-top:16px"></div>
  </div>
 </div>`,
 init:async()=>{
  const emps=await getAll('employees');
  $('#qrEmp').innerHTML=emps.map(e=>`<option value="${e.id}">${e.name} (${e.id})</option>`).join('');
  const preview=async()=>{const e=await getOne('employees',$('#qrEmp').value);
   $('#qrPreview').innerHTML=`<div class="idcard"><div class="row"><span class="avatar" style="width:44px;height:44px">${initials(e.name)}</span><div><b>${esc(e.name)}</b><br><small style="color:var(--muted)">${e.id}</small></div></div><div id="qrBox2" style="margin:14px auto;width:fit-content;background:#fff;padding:8px;border-radius:8px"></div></div><button class="btn btn-outline btn-sm" onclick="window.print()">🖨 Cetak Kartu</button>`;
   new QRCode($('#qrBox2'),{text:e.qr,width:140,height:140});};
  preview();$('#qrEmp').onchange=preview;
  $('#btnScan').onclick=()=>{
   qrScanner=new Html5Qrcode('qrReader');
   qrScanner.start({facingMode:'environment'},{fps:10,qrbox:250},async txt=>{
    const id=txt.replace('EAMS:','');
    qrScanner.stop().catch(()=>{});
    await processAttendance(id,'in','qr');
   },e=>{});};
  $('#btnStopScan').onclick=()=>qrScanner&&qrScanner.stop().catch(()=>{});
  $('#btnQrGo').onclick=()=>processAttendance($('#qrManual').value.trim().toUpperCase(),$('#qrType').value,'qr');
 }};