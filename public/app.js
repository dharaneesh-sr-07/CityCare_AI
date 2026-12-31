let selectedLat = null;
let selectedLng = null;
let map, marker, lastReference = '';
let municipalityEmail = '';
const $=id=>document.getElementById(id);
function initMap(){map=L.map('map').setView([11.0168,76.9558],12);L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);map.on('click',e=>setLocation(e.latlng.lat,e.latlng.lng));}
function setLocation(lat, lng) {
  selectedLat = lat;
  selectedLng = lng;

  if (marker) {
    marker.setLatLng([lat, lng]);
  } else {
    marker = L.marker([lat, lng], { draggable: true }).addTo(map);

    marker.on('dragend', e => {
      const p = e.target.getLatLng();
      setLocation(p.lat, p.lng);
    });
  }

  map.setView([lat, lng], 16);

  $('locationReadout').textContent =
    `Selected GPS: ${lat.toFixed(6)}, ${lng.toFixed(6)} · You can move the pin.`;

  reverseGeocode(lat, lng);
}
async function reverseGeocode(lat, lng) {
  $('addressInput').value = 'Looking up address...';

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
    );

    const data = await response.json();
    const a = data.address || {};

    $('addressInput').value = data.display_name || '';

    $('areaInput').value =
      a.suburb ||
      a.neighbourhood ||
      a.village ||
      a.town ||
      a.city_district ||
      '';

    $('districtInput').value =
      a.state_district ||
      a.district ||
      a.county ||
      '';

    $('municipalityInput').value =
      a.municipality ||
      a.city ||
      a.town ||
      '';

    municipalityEmail = '';

    $('emailStatus').textContent =
      'Location detected. Municipality email will be checked after submission.';

    console.log('DETECTED ADDRESS:', data.display_name);
    console.log('DETECTED MUNICIPALITY:', $('municipalityInput').value);

  } catch (error) {
    console.error('Reverse geocoding error:', error);
    $('addressInput').value =
      'Address lookup unavailable. Please enter it manually.';
  }
}
$('locateBtn').addEventListener('click',()=>{if(!navigator.geolocation){$('locationReadout').textContent='GPS is not supported by this browser.';return}$('locationReadout').textContent='Requesting GPS permission…';navigator.geolocation.getCurrentPosition(p=>setLocation(p.coords.latitude,p.coords.longitude),e=>{$('locationReadout').textContent='Could not get GPS. Allow location access or select the location directly on the map.'},{enableHighAccuracy:true,timeout:15000});});
$('photoInput').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;const img=$('photoPreview');img.src=URL.createObjectURL(f);img.style.display='block';});
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

async function findMunicipalityEmail() {
  const municipality = $('municipalityInput').value.trim();

  municipalityEmail = '';

  if (!municipality) {
    $('emailStatus').textContent =
      'Municipality could not be identified.';
    return;
  }

  $('emailStatus').textContent =
    'Finding official municipality email...';

  try {
    console.log('LOOKUP MUNICIPALITY:', municipality);

    const response = await fetch(
      `/api/municipality-email/${encodeURIComponent(municipality)}`
    );

    const result = await response.json();

    console.log('MUNICIPALITY EMAIL RESULT:', result);

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Municipality email not found.');
    }

    municipalityEmail = result.email;

    $('emailStatus').textContent =
      `✓ ${result.municipality}: ${result.email}`;

  } catch (error) {
    municipalityEmail = '';

    console.error('Municipality lookup failed:', error);

    $('emailStatus').textContent = error.message;
  }
}

$('reportForm').addEventListener('submit',async e=>{e.preventDefault();if(selectedLat===null){$('formMessage').textContent='Please detect your location or select a point on the map.';return}const f=e.target;const data=new FormData(f);data.append('latitude',selectedLat);data.append('longitude',selectedLng);$('submitBtn').disabled=true;$('submitBtn').textContent='Analysing issue…';$('formMessage').textContent='AI is reviewing your report and photo. Please wait.';try{const r=await fetch('/api/reports',{method:'POST',body:data});const out=await r.json();if(!r.ok)throw new Error(out.error||'Submission failed');lastReference=out.referenceId;$('referenceText').textContent=`Tracking reference: ${out.referenceId}`;$('complaintDraft').value=out.ai.complaintDraft||'';const ai=out.ai;const fields=[['Detected issue',ai.detectedIssue],['Urgency',ai.urgency],['Priority score',`${ai.priorityScore??'—'}/100`],['Suggested department',ai.department],['Photo observations',ai.photoObservations],['Public impact',ai.publicImpact],['Recommended action',ai.recommendedAction]];$('aiResults').innerHTML=fields.map(([k,v])=>`<div class="ai-result"><span>${escapeHtml(k)}</span><b>${escapeHtml(v||'Not available')}</b></div>`).join('');$('duplicatesBox').innerHTML=out.possibleDuplicates?.length?`<h3>Possible similar reports nearby</h3><p class="fine-print">These are potential matches based on category and approximate GPS distance. Please verify manually.</p>`+out.possibleDuplicates.map(x=>`<div class="recent-item"><div><b>${escapeHtml(x.reference_id)}</b><small>${escapeHtml(x.area||x.category)}</small></div><span class="status-pill">${escapeHtml(x.status)}</span></div>`).join(''):'<p class="fine-print">No similar reports were found in the recent nearby records.</p>';await findMunicipalityEmail();$('resultPanel').classList.remove('hidden');$('formMessage').textContent='Report saved successfully.';$('resultPanel').scrollIntoView({behavior:'smooth',block:'start'});loadDashboard();}catch(err){$('formMessage').textContent=err.message;}finally{$('submitBtn').disabled=false;$('submitBtn').innerHTML='Analyse with AI & submit <span>→</span>';}});
$('openMessageBtn').addEventListener('click', () => {
  if (!municipalityEmail) {
    alert('Municipality email not found. Please check the location.');
    return;
  }

  const subject = `Public Complaint - ${lastReference}`;
  const message = $('complaintDraft').value;

  const mailto =
    `mailto:${municipalityEmail}` +
    `?subject=${encodeURIComponent(subject)}` +
    `&body=${encodeURIComponent(message)}`;

  window.location.href = mailto;
});$('copyDraftBtn').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('complaintDraft').value);$('copyDraftBtn').textContent='Copied ✓';setTimeout(()=>$('copyDraftBtn').textContent='Copy complaint',1600)}catch(e){alert('Copy not available in this browser. Select and copy the text manually.')}});
$('trackForm').addEventListener('submit',async e=>{e.preventDefault();const ref=$('trackRef').value.trim();$('trackResult').textContent='Searching…';try{const r=await fetch(`/api/reports/${encodeURIComponent(ref)}`);const d=await r.json();if(!r.ok)throw new Error(d.error);$('trackResult').innerHTML=`<b>${escapeHtml(d.reference_id)}</b> · <span class="status-pill">${escapeHtml(d.status)}</span><p>${escapeHtml(d.category)} — ${escapeHtml(d.area||d.address||'Location submitted')}</p><small>Submitted: ${new Date(d.created_at).toLocaleString()}</small>`;}catch(err){$('trackResult').textContent=err.message}});
async function loadDashboard(){try{const r=await fetch('/api/dashboard');const d=await r.json();if(!r.ok)throw new Error();const t=d.totals||{};$('dashboardGrid').innerHTML=[['Total reports',t.total],['High priority',t.highPriority],['In progress',t.inProgress],['Resolved',t.resolved]].map(([k,v])=>`<div class="metric"><span>${k}</span><b>${Number(v||0).toLocaleString()}</b></div>`).join('');const max=Math.max(1,...(d.categories||[]).map(x=>Number(x.count)));$('categoryBars').innerHTML=d.categories?.length?d.categories.map(x=>`<div class="bar-row"><span>${escapeHtml(x.category)}</span><div class="bar-track"><div class="bar-fill" style="width:${Number(x.count)/max*100}%"></div></div><b>${x.count}</b></div>`).join(''):'No category data yet.';$('recentReports').innerHTML=d.recent?.length?d.recent.map(x=>`<div class="recent-item"><div><b>${escapeHtml(x.reference_id)} · ${escapeHtml(x.category)}</b><small>${escapeHtml(x.area||'Area not specified')} · ${new Date(x.created_at).toLocaleDateString()}</small></div><span class="status-pill">${escapeHtml(x.status)}</span></div>`).join(''):'No reports yet.';}catch(e){$('categoryBars').textContent='Dashboard data unavailable. Check MySQL connection.'}}
$('refreshDashboard').addEventListener('click',loadDashboard);initMap();loadDashboard();


const startVoice = document.getElementById('startVoice');
const stopVoice = document.getElementById('stopVoice');
const voiceStatus = document.getElementById('voiceStatus');
const description = document.getElementById('description');

let mediaRecorder;
let audioChunks = [];

startVoice.addEventListener('click', async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true
    });

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/ogg;codecs=opus';

    mediaRecorder = new MediaRecorder(stream, { mimeType });

    audioChunks = [];

    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        audioChunks.push(event.data);
      }
    };

    mediaRecorder.onstop = async () => {
      const audioBlob = new Blob(audioChunks, {
        type: mediaRecorder.mimeType
      });

      stream.getTracks().forEach(track => track.stop());

      await transcribeVoice(audioBlob);
    };

    mediaRecorder.start();

    startVoice.disabled = true;
    stopVoice.disabled = false;

    voiceStatus.textContent = '🔴 Listening... Speak now';

  } catch (error) {
    console.error(error);
    voiceStatus.textContent =
      'Microphone permission denied or unavailable.';
  }
});

stopVoice.addEventListener('click', () => {
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop();

    startVoice.disabled = false;
    stopVoice.disabled = true;

    voiceStatus.textContent = 'Processing your voice...';
  }
});

async function transcribeVoice(audioBlob) {
  try {
    const formData = new FormData();

    formData.append('audio', audioBlob, 'voice.webm');

    const response = await fetch('/api/transcribe', {
      method: 'POST',
      body: formData
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Transcription failed');
    }

    // Add recognized text to the existing description
    const existingText = description.value.trim();

    description.value = existingText
      ? existingText + ' ' + result.transcript
      : result.transcript;

    voiceStatus.textContent = '✅ Voice converted to text!';

  } catch (error) {
    console.error('Voice error:', error);
    voiceStatus.textContent = '❌ ' + error.message;
  }
}

const categoryPicker = document.getElementById("categoryPicker");
const categorySelect = document.getElementById("category");
const categoryTrigger = document.getElementById("categoryTrigger");
const categoryMenu = document.getElementById("categoryMenu");
const categorySelected = document.getElementById("categorySelected");

if (categoryPicker && categorySelect) {

  const icons = [
    "📋",
    "🛣️",
    "💡",
    "💧",
    "🚰",
    "🗑️",
    "🏛️",
    "📢"
  ];

  function buildCategoryMenu() {
    categoryMenu.innerHTML = "";

    Array.from(categorySelect.options).forEach((option, index) => {
      if (!option.value) return;

      const item = document.createElement("div");
      item.className = "category-option";

      if (option.selected) item.classList.add("selected");

      const icon = icons[index] || "📌";

      item.innerHTML = `
        <span class="category-icon">${icon}</span>
        <span>${option.textContent}</span>
      `;

      item.addEventListener("click", () => {
        categorySelect.value = option.value;
        categorySelected.textContent = option.textContent;

        categorySelect.dispatchEvent(
          new Event("change", { bubbles: true })
        );

        categoryMenu.querySelectorAll(".category-option")
          .forEach(el => el.classList.remove("selected"));

        item.classList.add("selected");
        categoryPicker.classList.remove("active");
      });

      categoryMenu.appendChild(item);
    });
  }

  buildCategoryMenu();

  categoryTrigger.addEventListener("click", () => {
    categoryPicker.classList.toggle("active");
  });

  document.addEventListener("click", event => {
    if (!categoryPicker.contains(event.target)) {
      categoryPicker.classList.remove("active");
    }
  });

  categorySelect.addEventListener("change", () => {
    const selected = categorySelect.options[categorySelect.selectedIndex];
    categorySelected.textContent = selected.textContent;
    buildCategoryMenu();
  });

  if (categorySelect.value) {
    categorySelected.textContent =
      categorySelect.options[categorySelect.selectedIndex].textContent;
  }
}