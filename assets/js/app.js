/* =====================================================================
   Akmal AI 2026 - Main JavaScript
   Satu file ini dipakai oleh SEMUA halaman (index, acara, daftar, admin).
   Tiap fungsi diawali pengecekan "apakah elemennya ada di halaman ini?"
   sehingga fungsi untuk halaman lain otomatis dilewati (return).

   ALUR UTAMA:
   1. Peserta mengisi form di daftar.html  -> data divalidasi
   2. Data disimpan ke LocalStorage browser -> kode tiket dibuat
   3. admin.html membaca data yang sama dari LocalStorage -> tabel & statistik
   ===================================================================== */
"use strict"; // Mode ketat: JavaScript akan menolak kode yang rawan error (mis. variabel tanpa deklarasi).

/* ---------------------------------------------------------------------
   1. DATA & KONSTANTA
   --------------------------------------------------------------------- */

// Nama "kunci" tempat data disimpan di LocalStorage. Semua halaman memakai kunci yang sama.
const STORAGE_KEY = "technova2026_participants";

// Daftar harga tiket (Rupiah). Harga yang dipakai saat transaksi dibaca dari atribut data-price di HTML.
// PIN login admin (SIMULASI). Di aplikasi nyata PIN/password wajib diperiksa di server, bukan di JavaScript.
const ADMIN_PIN = "technova26";
const TICKET_PRICES = { Regular: 75000, VIP: 150000, VVIP: 250000 };

// "Database" acara berupa object. Kuncinya (mis. "ai-workshop") sama dengan parameter URL ?event=...
// dan nilai <option> di form, sehingga ketiganya saling terhubung.
// quota = jumlah maksimal tiket per acara. Sisa tiket = quota - jumlah peserta terdaftar acara itu.
// Kunci di bawah sama dengan parameter URL ?event=... dan nilai <option> di form.
const EVENTS = {
  "technova": { quota: 500, poster: "technova", name: "Akmal AI 2026", type: "Seminar Nasional", date: "12 Desember 2026", info: "08.00–17.00 WIB • Jakarta" },
  "ai-workshop": { quota: 100, poster: "ai-workshop", name: "AI Innovation Workshop", type: "Workshop", date: "19 Desember 2026", info: "09.00–12.00 WIB • Online" },
  "cyber-webinar": { quota: 300, poster: "cyber-webinar", name: "Cyber Security Awareness", type: "Webinar", date: "16 Januari 2027", info: "13.00–15.00 WIB • Online" },
  "digital-talkshow": { quota: 150, poster: "digital-talkshow", name: "Digital Business & Startup", type: "Talkshow", date: "30 Januari 2027", info: "09.00–12.00 WIB • Serang" }
};

/* ---------------------------------------------------------------------
   2. FUNGSI BANTU (UTILITY) - dipakai berulang di banyak tempat
   --------------------------------------------------------------------- */

// Membaca seluruh data peserta dari LocalStorage.
// LocalStorage hanya bisa menyimpan teks (string), jadi dibaca lalu diubah kembali ke array dengan JSON.parse.
function getParticipants() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : []; // Jika belum ada data / formatnya salah -> kembalikan array kosong.
  } catch (error) {
    // try...catch mencegah website error total bila isi LocalStorage rusak.
    console.error("Gagal membaca data LocalStorage:", error);
    return [];
  }
}

// Menyimpan array peserta ke LocalStorage. JSON.stringify mengubah array -> teks.
function saveParticipants(participants) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(participants));
}

// Mengubah angka 75000 menjadi "Rp75.000" memakai API bawaan browser (Intl.NumberFormat) lokal Indonesia.
function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0
  }).format(amount);
}

// Membuat kode tiket acak: "TN-" + 6 digit (100000 - 999999).
// Math.random() menghasilkan 0-1, dikalikan 900000 lalu ditambah 100000 supaya selalu 6 digit.
function createTicketCode() {
  const random = Math.floor(100000 + Math.random() * 900000);
  return `TN-${random}`;
}

// KEAMANAN (anti XSS): mengganti karakter berbahaya (< > & " ') menjadi kode aman.
// Tanpa ini, orang bisa mengisi nama dengan <script>... dan kodenya ikut dijalankan saat ditampilkan.
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

// Menghitung sisa tiket suatu acara: kuota dikurangi jumlah peserta yang sudah mendaftar di acara itu.
function ticketsLeft(eventId) {
  const event = EVENTS[eventId];
  if (!event) return 0;
  return event.quota - getParticipants().filter(p => (p.eventId || "technova") === eventId).length;
}

// Menampilkan kotak pesan (hijau = sukses, merah = error) di atas form.
// Warna diatur CSS lewat class "alert error" / "alert success".
function showAlert(message, type = "error") {
  const alertBox = document.getElementById("formAlert");
  if (!alertBox) return;
  alertBox.textContent = message;
  alertBox.className = `alert ${type}`;
}

// Menghapus semua pesan error kecil di bawah kolom form sebelum validasi ulang.
function clearFieldErrors() {
  document.querySelectorAll(".field-error").forEach(element => element.textContent = "");
}

/* ---------------------------------------------------------------------
   3. VALIDASI FORM
   --------------------------------------------------------------------- */

// Memeriksa data form dan mengembalikan object berisi pesan error.
// Jika object kosong ({}) berarti semua data valid.
function validateRegistration(data) {
  const errors = {};
  if (data.fullName.trim().length < 3) errors.fullName = "Nama minimal terdiri dari 3 karakter.";
  // Regex email: teks + "@" + teks + "." + teks, tanpa spasi.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.email = "Masukkan alamat email yang valid.";
  // Regex telepon: hanya angka, +, -, spasi; panjang 10-15 karakter.
  if (!/^[0-9+\-\s]{10,15}$/.test(data.phone)) errors.phone = "Nomor WhatsApp harus 10–15 digit.";
  if (data.institution.trim().length < 2) errors.institution = "Asal instansi wajib diisi.";
  if (!data.agreement) errors.agreement = "Persetujuan wajib dicentang.";
  return errors;
}

/* ---------------------------------------------------------------------
   4. E-TICKET (tampil setelah pendaftaran berhasil)
   --------------------------------------------------------------------- */

// QR code ASLI memakai library qrcode-generator (assets/js/qrcode.js).
// Isinya alamat halaman cek tiket + kode, jadi bila di-scan ponsel akan membuka cek.html?kode=TN-xxxxxx
// (berfungsi penuh saat website sudah di-hosting).
function renderQR(code) {
  const box = document.getElementById("ticketQR");
  if (!box || typeof qrcode === "undefined") return;
  const qr = qrcode(0, "M");                 // 0 = ukuran otomatis, "M" = tingkat koreksi kesalahan sedang
  qr.addData(new URL(`cek.html?kode=${code}`, window.location.href).href);
  qr.make();
  box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); // Hasilnya gambar SVG
}

// Mengisi kartu e-ticket dengan data peserta lalu memunculkannya.
function displayTicket(participant) {
  const result = document.getElementById("ticketResult");
  if (!result) return;
  document.getElementById("ticketCode").textContent = participant.code;
  document.getElementById("ticketName").textContent = participant.fullName;
  // Template literal (tanda ` `) memudahkan menyisipkan variabel dengan ${...}.
  // Semua data dari pengguna dibungkus escapeHTML() demi keamanan.
  document.getElementById("ticketDetails").innerHTML = `
    <div><small>Acara</small><b>${escapeHTML(participant.eventName || "Akmal AI 2026")}</b></div>
    <div><small>Email</small><b>${escapeHTML(participant.email)}</b></div>
    <div><small>Kategori tiket</small><b>${escapeHTML(participant.ticket)}</b></div>
    <div><small>Instansi</small><b>${escapeHTML(participant.institution)}</b></div>
    <div><small>Total</small><b>${formatRupiah(participant.price)}</b></div>`;
  renderQR(participant.code);
  result.classList.remove("hidden");                                      // Hapus class "hidden" -> section tampil.
  result.scrollIntoView({ behavior: "smooth", block: "center" });         // Halaman bergulir halus ke e-ticket.
}

/* ---------------------------------------------------------------------
   5. HALAMAN PENDAFTARAN (daftar.html)
   --------------------------------------------------------------------- */
function initializeRegistration() {
  const form = document.getElementById("registrationForm");
  if (!form) return; // Bukan halaman daftar -> berhenti.

  const ticketInputs = form.querySelectorAll('input[name="ticket"]');
  const summaryTicket = document.getElementById("summaryTicket");
  const summaryPrice = document.getElementById("summaryPrice");
  const eventSelect = document.getElementById("eventSelect");

  // Membaca parameter URL. Contoh: daftar.html?event=ai-workshop -> acara otomatis terpilih.
  // Inilah yang membuat tombol "Pesan tiket" di tiap kartu acara langsung menuju acara yang benar.
  const requestedEvent = new URLSearchParams(window.location.search).get("event");
  if (requestedEvent && EVENTS[requestedEvent]) eventSelect.value = requestedEvent;

  // Cara yang sama untuk kategori tiket: daftar.html?ticket=VIP -> radio VIP otomatis tercentang.
  const requestedTicket = new URLSearchParams(window.location.search).get("ticket");
  const ticketMatch = requestedTicket && form.querySelector(`input[name="ticket"][value="${requestedTicket}"]`);
  if (ticketMatch) ticketMatch.checked = true;

  // Memperbarui panel "Ringkasan pesanan" (poster, nama, tanggal, lokasi) sesuai acara yang dipilih.
  function updateEventSummary() {
    const selectedEvent = EVENTS[eventSelect.value] || EVENTS.technova; // "||" = nilai cadangan bila tidak ditemukan.
    const poster = document.getElementById("summaryPoster");
    if (poster) { poster.src = `assets/img/poster-${selectedEvent.poster}.svg`; poster.alt = `Poster ${selectedEvent.name}`; }
    const left = ticketsLeft(eventSelect.value);
    document.getElementById("summaryQuota").textContent = left > 0 ? `${left} dari ${selectedEvent.quota}` : "Habis";
    document.getElementById("summaryEventName").textContent = selectedEvent.name;
    document.getElementById("summaryEventType").textContent = selectedEvent.type;
    document.getElementById("summaryEventDate").textContent = selectedEvent.date;
    document.getElementById("summaryEventInfo").textContent = selectedEvent.info;
  }

  // Memperbarui kategori & total harga di ringkasan setiap kali radio tiket diganti.
  function updateSummary() {
    const selected = form.querySelector('input[name="ticket"]:checked');
    if (!selected) return;
    summaryTicket.textContent = selected.value;
    summaryPrice.textContent = formatRupiah(Number(selected.dataset.price)); // dataset.price = atribut data-price di HTML.
  }

  // Event listener: jalankan fungsi di atas saat pilihan berubah ("change").
  ticketInputs.forEach(input => input.addEventListener("change", updateSummary));
  eventSelect.addEventListener("change", updateEventSummary);
  updateEventSummary(); // Jalankan sekali saat halaman dibuka agar ringkasan langsung terisi.
  updateSummary();

  // Saat tombol "Konfirmasi Pendaftaran" ditekan (event "submit")
  form.addEventListener("submit", function (event) {
    event.preventDefault(); // Cegah halaman reload bawaan form; kita proses sendiri dengan JavaScript.
    clearFieldErrors();

    // Kumpulkan semua isian form ke dalam satu object.
    const data = {
      fullName: document.getElementById("fullName").value.trim(), // trim() membuang spasi di awal/akhir.
      email: document.getElementById("email").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      institution: document.getElementById("institution").value.trim(),
      occupation: document.getElementById("occupation").value,
      eventId: eventSelect.value,
      eventName: (EVENTS[eventSelect.value] || EVENTS.technova).name,
      eventDate: (EVENTS[eventSelect.value] || EVENTS.technova).date,
      ticket: form.querySelector('input[name="ticket"]:checked').value,
      price: Number(form.querySelector('input[name="ticket"]:checked').dataset.price),
      agreement: document.getElementById("agreement").checked
    };

    // Validasi, lalu tampilkan pesan error di bawah kolom yang bermasalah.
    const errors = validateRegistration(data);
    // Pemetaan: nama field -> id elemen tempat pesan error ditulis.
    const errorMap = {
      fullName: "nameError", email: "emailError", phone: "phoneError",
      institution: "institutionError", agreement: "agreementError"
    };
    Object.keys(errors).forEach(key => {
      document.getElementById(errorMap[key]).textContent = errors[key];
    });

    // Jika ada error, hentikan proses (return) dan beri tahu pengguna.
    if (Object.keys(errors).length > 0) {
      showAlert("Periksa kembali data. Masih terdapat kolom yang belum valid.", "error");
      return;
    }

    // Cegah pendaftaran ganda: email yang sama pada acara yang sama tidak boleh dua kali.
    const participants = getParticipants();
    const duplicateEmail = participants.some(person => person.email.toLowerCase() === data.email.toLowerCase() && (person.eventId || "technova") === data.eventId);
    if (duplicateEmail) {
      showAlert("Email ini sudah terdaftar. Gunakan email lain.", "error");
      return;
    }

    // Tolak pendaftaran bila kuota acara sudah penuh.
    if (ticketsLeft(data.eventId) <= 0) {
      showAlert("Maaf, tiket acara ini sudah habis.", "error");
      return;
    }

    // Pastikan kode tiket belum dipakai peserta lain (ulangi sampai unik).
    let code;
    do { code = createTicketCode(); } while (participants.some(p => p.code === code));

    // Semua valid -> buat data peserta baru + kode tiket + waktu daftar.
    const participant = {
      ...data, // spread operator: salin seluruh isi "data" ke object baru.
      code,
      status: "Menunggu", // Status pembayaran awal; admin mengubahnya menjadi "Lunas".
      registeredAt: new Date().toISOString() // Format waktu standar internasional.
    };
    delete participant.agreement; // Checkbox persetujuan tidak perlu disimpan.

    participants.push(participant);   // Tambahkan ke array,
    saveParticipants(participants);   // lalu simpan kembali ke LocalStorage.
    showAlert("Pendaftaran berhasil disimpan. E-ticket kamu telah dibuat.", "success");
    displayTicket(participant);       // Tampilkan e-ticket.
    form.reset();                     // Kosongkan form untuk pendaftar berikutnya.
    updateEventSummary();
    updateSummary();
  });
}

/* ---------------------------------------------------------------------
   6. DASHBOARD ADMIN (admin.html)
   --------------------------------------------------------------------- */

// Menggambar ulang tabel + statistik. Dipanggil saat halaman dibuka, saat mencari/memfilter, dan setelah menghapus.
function renderAdminTable() {
  const tableBody = document.getElementById("participantTable");
  if (!tableBody) return;

  const participants = getParticipants();
  const searchInput = document.getElementById("participantSearch");
  const ticketFilter = document.getElementById("ticketFilter");
  const keyword = searchInput.value.toLowerCase().trim(); // Huruf kecil semua agar pencarian tidak peka huruf besar/kecil.
  const selectedTicket = ticketFilter.value;

  // Selection + filtering: array.filter() hanya meloloskan peserta yang cocok
  // dengan kata kunci (nama / email / kode / acara) DAN kategori tiket yang dipilih.
  const filtered = participants.filter(person => {
    const searchable = `${person.fullName} ${person.email} ${person.code} ${person.eventName || "Akmal AI 2026"}`.toLowerCase();
    const matchesKeyword = searchable.includes(keyword);
    const matchesTicket = selectedTicket === "all" || person.ticket === selectedTicket;
    return matchesKeyword && matchesTicket;
  });

  // Looping: array.map() mengubah tiap peserta menjadi satu baris <tr>, join("") menggabungkannya.
  // Operator ternary "kondisi ? A : B": jika ada hasil tampilkan baris, jika kosong tampilkan pesan "tidak ditemukan".
  tableBody.innerHTML = filtered.length ? filtered.map(person => `
    <tr>
      <td><b>${escapeHTML(person.code)}</b></td>
      <td>${escapeHTML(person.fullName)}<br><span class="sub">${escapeHTML(person.email)}</span></td>
      <td>${escapeHTML(person.eventName || "Akmal AI 2026")}</td>
      <td>${escapeHTML(person.institution)}</td>
      <td><span class="ticket-badge">${escapeHTML(person.ticket)}</span></td>
      <td>${formatRupiah(person.price)}</td>
      <td><button class="status-toggle ${(person.status || "Menunggu") === "Lunas" ? "paid" : ""}" data-code="${escapeHTML(person.code)}" type="button" title="Klik untuk mengubah status">${person.status || "Menunggu"}</button></td>
      <td>${new Date(person.registeredAt).toLocaleDateString("id-ID")}</td>
      <td><button class="action-delete" data-code="${escapeHTML(person.code)}" type="button">Hapus</button></td>
    </tr>`).join("") : `<tr><td colspan="9" class="empty-state">Data peserta tidak ditemukan.</td></tr>`;

  // Kartu statistik: .length = jumlah data, .filter() menghitung per kategori tiket.
  document.getElementById("totalParticipants").textContent = participants.length;
  document.getElementById("regularCount").textContent = participants.filter(p => p.ticket === "Regular").length;
  document.getElementById("vipCount").textContent = participants.filter(p => p.ticket === "VIP").length;
  document.getElementById("vvipCount").textContent = participants.filter(p => p.ticket === "VVIP").length;
  // Pendapatan hanya dihitung dari tiket berstatus Lunas: filter() dulu, lalu reduce() menjumlahkan harganya.
  const revenueEl = document.getElementById("totalRevenue");
  if (revenueEl) revenueEl.textContent = formatRupiah(participants.filter(p => p.status === "Lunas").reduce((sum, p) => sum + Number(p.price || 0), 0));
  document.getElementById("tableCount").textContent = `${filtered.length} data`;
  document.getElementById("showingCount").textContent = `Menampilkan ${filtered.length} dari ${participants.length} peserta`;
}

// Memasang semua interaksi di dashboard admin.
function initializeAdmin() {
  const tableBody = document.getElementById("participantTable");
  if (!tableBody) return;
  renderAdminTable(); // Tampilkan data saat halaman pertama dibuka.

  // Pencarian live: "input" aktif setiap ketikan; filter dropdown memakai "change".
  document.getElementById("participantSearch").addEventListener("input", renderAdminTable);
  document.getElementById("ticketFilter").addEventListener("change", renderAdminTable);

  // Event delegation: satu listener di <tbody> menangani semua tombol Hapus.
  // Cara ini wajib karena baris tabel dibuat ulang oleh JavaScript (tombol belum ada saat kode ini dipasang).
  tableBody.addEventListener("click", function (event) {
    // Klik tombol status -> ganti Menunggu <-> Lunas lalu simpan & gambar ulang tabel.
    const statusBtn = event.target.closest(".status-toggle");
    if (statusBtn) {
      const list = getParticipants();
      const person = list.find(p => p.code === statusBtn.dataset.code);
      if (person) {
        person.status = person.status === "Lunas" ? "Menunggu" : "Lunas";
        saveParticipants(list);
        renderAdminTable();
      }
      return;
    }
    const button = event.target.closest(".action-delete"); // Cek apakah yang diklik adalah tombol Hapus.
    if (!button) return;
    const code = button.dataset.code; // Ambil kode tiket dari atribut data-code tombol.
    if (!confirm(`Hapus peserta dengan kode ${code}?`)) return; // Minta konfirmasi dulu.
    // Simpan ulang semua peserta KECUALI yang kodenya sama (= menghapus).
    saveParticipants(getParticipants().filter(person => person.code !== code));
    renderAdminTable();
  });

  // Tombol "Hapus semua data"
  document.getElementById("clearParticipants").addEventListener("click", function () {
    const participants = getParticipants();
    if (!participants.length) {
      alert("Belum ada data peserta untuk dihapus.");
      return;
    }
    if (confirm("Yakin ingin menghapus seluruh data peserta pada browser ini?")) {
      localStorage.removeItem(STORAGE_KEY); // Hapus kunci beserta seluruh isinya.
      renderAdminTable();
    }
  });

  document.getElementById("exportCsv").addEventListener("click", exportParticipantsCSV);
}

// Mengunduh data peserta sebagai file CSV (bisa dibuka di Excel).
function exportParticipantsCSV() {
  const participants = getParticipants();
  if (!participants.length) {
    alert("Belum ada data peserta untuk diekspor.");
    return;
  }
  const headers = ["Kode Tiket", "Nama Acara", "Tanggal Acara", "Nama Peserta", "Email", "Telepon", "Instansi", "Status", "Kategori Tiket", "Status Pembayaran", "Harga", "Tanggal Daftar"];
  // Ubah tiap peserta menjadi baris (array) sesuai urutan header.
  const rows = participants.map(p => [
    p.code, p.eventName || "Akmal AI 2026", p.eventDate || "12 Desember 2026", p.fullName, p.email, p.phone, p.institution, p.occupation,
    p.ticket, p.status || "Menunggu", p.price, new Date(p.registeredAt).toLocaleString("id-ID")
  ]);
  // Setiap nilai dibungkus tanda kutip, dan kutip di dalam teks digandakan ("") sesuai aturan CSV;
  // antar kolom dipisah koma, antar baris dipisah baris baru (\n).
  const csv = [headers, ...rows].map(row =>
    row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")
  ).join("\n");
  // "\uFEFF" = BOM, supaya Excel membaca huruf UTF-8 dengan benar.
  // Blob + createObjectURL membuat file sementara di memori browser, lalu "diklik" otomatis agar terunduh.
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "data-peserta-technova-2026.csv";
  link.click();
  URL.revokeObjectURL(url); // Bebaskan memori setelah unduhan dimulai.
}

// Login admin sederhana (SIMULASI). Status login disimpan di sessionStorage:
// hilang otomatis saat tab/browser ditutup. Keamanan sebenarnya tetap butuh server.
function initializeAdminAuth() {
  const gate = document.getElementById("adminGate");
  if (!gate) return;
  const content = document.getElementById("adminContent");
  const show = loggedIn => {                       // true -> tampilkan dashboard, false -> tampilkan form PIN
    gate.classList.toggle("hidden", loggedIn);
    content.classList.toggle("hidden", !loggedIn);
  };
  show(sessionStorage.getItem("technova_admin") === "1");
  document.getElementById("loginForm").addEventListener("submit", function (event) {
    event.preventDefault();
    const pin = document.getElementById("pinInput");
    if (pin.value === ADMIN_PIN) {
      sessionStorage.setItem("technova_admin", "1");
      document.getElementById("pinError").textContent = "";
      show(true);
    } else {
      document.getElementById("pinError").textContent = "PIN salah. Coba lagi.";
    }
    pin.value = "";
  });
  document.getElementById("logoutBtn").addEventListener("click", function () {
    sessionStorage.removeItem("technova_admin");
    show(false);
  });
}

// Halaman Cek Tiket (cek.html): mencari kode di LocalStorage lalu menampilkan valid / belum bayar / tidak ditemukan.
// Kode juga bisa datang dari URL (?kode=TN-123456), misalnya hasil scan QR code.
function initializeTicketCheck() {
  const form = document.getElementById("checkForm");
  if (!form) return;
  const input = document.getElementById("checkCode");
  const out = document.getElementById("checkResult");

  function check() {
    const code = input.value.trim().toUpperCase();
    if (!code) return;
    const person = getParticipants().find(p => p.code === code); // find() = ambil data pertama yang cocok
    if (!person) {
      out.className = "check-result invalid";
      out.innerHTML = `<h3>Tiket tidak ditemukan</h3><p>Kode <b>${escapeHTML(code)}</b> tidak terdaftar di browser ini.</p>`;
      return;
    }
    const paid = (person.status || "Menunggu") === "Lunas";
    out.className = `check-result ${paid ? "valid" : "pending"}`;
    out.innerHTML = `<h3>${paid ? "Tiket valid — Lunas" : "Terdaftar — menunggu pembayaran"}</h3>
      <div class="ticket-result-details">
        <div><small>Kode tiket</small><b>${escapeHTML(person.code)}</b></div>
        <div><small>Nama</small><b>${escapeHTML(person.fullName)}</b></div>
        <div><small>Acara</small><b>${escapeHTML(person.eventName || "Akmal AI 2026")}</b></div>
        <div><small>Kategori</small><b>${escapeHTML(person.ticket)}</b></div>
      </div>`;
  }
  form.addEventListener("submit", function (event) { event.preventDefault(); check(); });
  const fromUrl = new URLSearchParams(window.location.search).get("kode");
  if (fromUrl) { input.value = fromUrl; check(); }
}

// Menampilkan sisa tiket (teks + progress bar) di kartu acara, hero, dan dari data peserta terbaru.
function initializeQuota() {
  document.querySelectorAll("[data-quota-event]").forEach(el => {
    const id = el.dataset.quotaEvent;
    const left = Math.max(0, ticketsLeft(id));
    const quota = EVENTS[id].quota;
    el.innerHTML = `<span>${left > 0 ? `Sisa ${left} dari ${quota} tiket` : "Tiket habis"}</span><i style="--p:${100 - (left / quota) * 100}%"></i>`;
    el.classList.toggle("full", left === 0);
  });
  document.querySelectorAll("[data-quota-text]").forEach(el => {
    const left = Math.max(0, ticketsLeft(el.dataset.quotaText));
    el.textContent = left > 0 ? `Sisa ${left} tiket` : "Habis";
  });
}

/* ---------------------------------------------------------------------
   7. FITUR UMUM & TAMPILAN
   --------------------------------------------------------------------- */

// Tombol menu pada tampilan ponsel: menambah/menghapus class "open" pada navigasi.
// CSS yang mengatur menu muncul saat class "open" ada.
function initializeNavigation() {
  const toggle = document.getElementById("menuToggle");
  const links = document.getElementById("navLinks");
  if (!toggle || !links) return;
  toggle.addEventListener("click", function () {
    const isOpen = links.classList.toggle("open"); // toggle() mengembalikan true jika class baru ditambahkan.
    toggle.setAttribute("aria-expanded", String(isOpen)); // Informasi untuk pembaca layar (aksesibilitas).
  });
}

// jQuery: pada halaman Informasi Acara, agenda muncul satu per satu (efek fade-in bertahap).
function initializeJQueryFeature() {
  if (typeof window.jQuery === "undefined") return;       // Lewati jika library jQuery tidak dimuat.
  if (!document.getElementById("scheduleList")) return;   // Lewati jika bukan halaman acara.
  // $(...) = seleksi elemen ala jQuery. Semua agenda disembunyikan, lalu ditampilkan dengan jeda
  // index * 70 milidetik sehingga muncul berurutan.
  $("#scheduleList .timeline-item").hide().each(function (index) {
    $(this).delay(index * 70).fadeIn(180);
  });
}

// Filter kategori acara (Semua / Seminar / Workshop / Webinar / Talkshow).
// Cara kerja: tiap kartu punya atribut data-category, tiap tombol punya data-filter.
function initializeEventFilter() {
  const chips = document.querySelectorAll(".filter-chip");
  const cards = document.querySelectorAll(".event-list-card[data-category]");
  if (!chips.length) return;
  chips.forEach(chip => chip.addEventListener("click", function () {
    // Tombol yang diklik diberi class "active" (warna gelap), tombol lain dilepas.
    chips.forEach(c => c.classList.toggle("active", c === chip));
    const filter = chip.dataset.filter;
    // Kartu disembunyikan (class "hidden") bila kategorinya tidak sama dengan filter.
    cards.forEach(card => card.classList.toggle("hidden", filter !== "all" && card.dataset.category !== filter));
  }));
}

// Hitung mundur menuju hari acara di beranda.
function initializeCountdown() {
  const box = document.getElementById("countdown");
  if (!box) return;
  // Tanggal target dibaca dari atribut data-target di HTML (format ISO, +07:00 = zona WIB).
  const target = new Date(box.dataset.target).getTime(); // getTime() = jumlah milidetik sejak 1 Jan 1970.
  const pad = n => String(n).padStart(2, "0"); // Angka 7 -> "07".
  function tick() {
    const diff = Math.max(0, target - Date.now()); // Selisih milidetik; Math.max agar tidak negatif setelah acara dimulai.
    // Konversi milidetik: 1 hari = 86.400.000 ms, 1 jam = 3.600.000 ms, 1 menit = 60.000 ms, 1 detik = 1.000 ms.
    // Operator % (sisa bagi) dipakai agar jam <24, menit <60, detik <60.
    document.getElementById("cdDays").textContent = pad(Math.floor(diff / 86400000));
    document.getElementById("cdHours").textContent = pad(Math.floor(diff / 3600000) % 24);
    document.getElementById("cdMinutes").textContent = pad(Math.floor(diff / 60000) % 60);
    document.getElementById("cdSeconds").textContent = pad(Math.floor(diff / 1000) % 60);
  }
  tick();                    // Tampilkan langsung (tanpa menunggu 1 detik pertama).
  setInterval(tick, 1000);   // Ulangi tiap 1000 ms = 1 detik.
}

/* ---------------------------------------------------------------------
   8. TITIK MULAI PROGRAM
   Setelah seluruh HTML selesai dimuat (DOMContentLoaded), semua fungsi di atas dijalankan.
   Fungsi yang tidak relevan dengan halaman saat ini akan langsung berhenti sendiri.
   --------------------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", function () {
  initializeQuota();
  initializeAdminAuth();
  initializeTicketCheck();
  initializeEventFilter();
  initializeCountdown();
  initializeNavigation();
  initializeRegistration();
  initializeAdmin();
  initializeJQueryFeature();

  // Tombol "Cetak E-Ticket": membuka dialog cetak browser.
  // Bagian yang tidak perlu dicetak disembunyikan oleh aturan @media print di CSS.
  const printButton = document.getElementById("printTicket");
  if (printButton) printButton.addEventListener("click", () => window.print());
});
