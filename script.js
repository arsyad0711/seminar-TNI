(function(){
const $=s=>document.querySelector(s),E=CONFIG.EVENT,B=CONFIG.BANK,C=CONFIG.CONTACT;
// Fill editable content
const info=[["Date",E.date],["Time",E.time],["Venue",E.place],["Registration Fee",E.fee]];
$("#infoGrid").innerHTML=info.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("");
$("#bankInfo").innerHTML=[["Bank",B.bank],["No. rekening",B.number],["Atas nama",B.owner],["Nominal",B.amount]].map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join("");
$("#contact").innerHTML=`<h3>Contact</h3><p>${esc(C.email)}</p><p>${esc(C.phone)}</p><p>Instagram: ${esc(C.instagram)}</p>`;
$("#copy").textContent=`© ${CONFIG.YEAR} HIMTI UMBK. All rights reserved.`;
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
// Mobile menu
const bg=$(".burger"),nav=$("#nav");
bg.onclick=()=>{const o=nav.classList.toggle("open");bg.setAttribute("aria-expanded",o)};
nav.querySelectorAll("a").forEach(a=>a.onclick=()=>{nav.classList.remove("open");bg.setAttribute("aria-expanded",false)});
// Payment toggle
document.querySelectorAll("[name=payment]").forEach(r=>r.onchange=()=>{
  $("#cashBox").hidden=r.value!=="Cash"||!r.checked;$("#tfBox").hidden=r.value!=="Transfer"||!r.checked;$("#payErr").textContent="";});
// Particles (light)
const cv=$("#net"),cx=cv.getContext("2d");let pts=[],W,H;
function size(){W=cv.width=cv.offsetWidth;H=cv.height=cv.offsetHeight;const n=Math.min(70,Math.floor(W*H/22000));pts=Array.from({length:n},()=>({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.25,vy:(Math.random()-.5)*.25}))}
function draw(){cx.clearRect(0,0,W,H);
  for(const p of pts){p.x=(p.x+p.vx+W)%W;p.y=(p.y+p.vy+H)%H;cx.fillStyle="rgba(0,217,255,.7)";cx.fillRect(p.x,p.y,2,2)}
  for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){const d=Math.hypot(pts[i].x-pts[j].x,pts[i].y-pts[j].y);if(d<130){cx.strokeStyle=`rgba(22,119,255,${.28*(1-d/130)})`;cx.beginPath();cx.moveTo(pts[i].x,pts[i].y);cx.lineTo(pts[j].x,pts[j].y);cx.stroke()}}
  if(!matchMedia("(prefers-reduced-motion:reduce)").matches&&!document.hidden)requestAnimationFrame(draw)}
size();draw();addEventListener("resize",()=>{size();draw()});
// Form
const form=$("#regForm"),btn=$("#submitBtn"),toast=$("#toast");let busy=false;
const MAX=CONFIG.MAX_FILE_MB*1048576,OKT=["image/jpeg","image/png","application/pdf"];
function setErr(el,msg){el.classList.toggle("invalid",!!msg);const s=el.closest(".f")?.querySelector(".err");if(s)s.textContent=msg||""}
function validate(){let ok=true;
  form.querySelectorAll(".f [required]").forEach(el=>{let m="";const v=el.value.trim();
    if(!v)m="Wajib diisi.";
    else if(el.name==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v))m="Format email tidak valid.";
    else if(el.name==="wa"&&!/^(\+62|62|0)8\d{7,12}$/.test(v.replace(/[\s-]/g,"")))m="Gunakan nomor WhatsApp Indonesia, contoh 08123456789.";
    else if(el.name==="nama"&&v.length<3)m="Nama minimal 3 karakter.";
    setErr(el,m);if(m)ok=false});
  const pay=form.payment.value;$("#payErr").textContent=pay?"":"Pilih metode pembayaran.";if(!pay)ok=false;
  const f=form.proof.files[0];setErr(form.proof,"");
  if(pay==="Transfer"){if(!f){setErr(form.proof,"Unggah bukti transfer.");ok=false}
    else if(!OKT.includes(f.type)){setErr(form.proof,"Format harus JPG, PNG, atau PDF.");ok=false}
    else if(f.size>MAX){setErr(form.proof,`Ukuran maksimal ${CONFIG.MAX_FILE_MB} MB.`);ok=false}}
  $("#agreeErr").textContent=form.agree.checked?"":"Centang persetujuan untuk melanjutkan.";if(!form.agree.checked)ok=false;
  return ok}
function show(type,msg){toast.hidden=false;toast.className=type;toast.textContent=msg;toast.scrollIntoView({behavior:"smooth",block:"center"})}
const b64=f=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result.split(",")[1]);r.onerror=rej;r.readAsDataURL(f)});
form.addEventListener("submit",async e=>{e.preventDefault();if(busy)return;toast.hidden=true;
  if(!validate()){form.querySelector(".invalid,#payErr:not(:empty)")?.scrollIntoView({block:"center"});return}
  if(CONFIG.GOOGLE_SCRIPT_URL.startsWith("YOUR_")){show("bad","Backend belum dikonfigurasi. Isi GOOGLE_SCRIPT_URL di config.js.");return}
  busy=true;btn.disabled=true;btn.textContent="MENGIRIM...";
  try{
    const d={nama:form.nama.value,gender:form.gender.value,prodi:form.prodi.value,semester:form.semester.value,email:form.email.value,wa:form.wa.value,instansi:form.instansi.value,status:form.status.value,payment:form.payment.value,agree:true,verificationField:form.verificationField.value};
    const f=form.proof.files[0];if(d.payment==="Transfer"&&f)d.proof={name:f.name,type:f.type,data:await b64(f)};
    // text/plain avoids CORS preflight, which Apps Script does not support
    const r=await fetch(CONFIG.GOOGLE_SCRIPT_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(d)});
    const j=await r.json();
    if(j&&j.success===true){
      form.reset();$("#cashBox").hidden=$("#tfBox").hidden=true;
      const n=j.notifications;
      const emailStatus=n
        ? `${n.participant?"Email konfirmasi peserta terkirim.":"Email konfirmasi peserta gagal dikirim."} ${n.organizer?"Notifikasi panitia terkirim.":"Notifikasi panitia gagal dikirim."}`
        : "Status email belum dikonfirmasi; pastikan backend sudah diperbarui dan di-deploy.";
      show("ok",`${j.message}. ID pendaftaran Anda: ${j.registration_id}. Simpan ID ini. Status pembayaran: Pending. ${emailStatus}`)
    }
    else show("bad",(j&&j.message)||"Pendaftaran gagal diproses.");
  }catch(err){show("bad","Koneksi gagal atau server tidak merespons. Data belum tersimpan, silakan coba lagi.")}
  finally{busy=false;btn.disabled=false;btn.textContent="SUBMIT REGISTRATION"}});
})();
