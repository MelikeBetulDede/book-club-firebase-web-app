// ================================================================
// APP.JS — PART 1 (FINAL VERSION)
// Firebase, Auth, Navbar, Tema, Profil Yönetimi
// ================================================================

// Firebase importları (v12)
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

// ---- Firebase config ----
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};


const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ❌ OTOMATİK ÇIKIŞ KALDIRILDI
// signOut(auth);

// Global state
let currentUserIsAdmin = false;
let currentUserDoc = null;

// ------------------------------------------------------------
// Yardımcı Fonksiyonlar
// ------------------------------------------------------------
function fixTurkishUnicode(str) {
  if (!str) return "";

  // NFKD split → İ = I + dotAbove haline gelebilir
  let s = str.normalize("NFKD");

  // Eğer "I + dotAbove" varsa → gerçek İ yap
  s = s.replace(/I\u0307/g, "İ");

  // Eğer "i + dotAbove" varsa → gerçek i yap
  s = s.replace(/i\u0307/g, "i");

  // Son olarak tekrar normal form
  return s.normalize("NFC");
}

function normalizeNormal(str) {
  if (!str) return "";
  return str
    .toString()
    .trim()
    .normalize("NFKD")       // Unicode temizler
    .replace(/ı/g, "I")      // Türkçe özel düzeltme
    .replace(/i/g, "İ")      // Türkçe özel düzeltme
    .toLocaleUpperCase("tr-TR");
}

function formatDateField(val) {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (typeof val === "object" && typeof val.toDate === "function") {
    return val.toDate().toLocaleDateString("tr-TR");
  }
  return String(val);
}

function toUpperTr(str) {
  return (str || "").toLocaleUpperCase("tr-TR");
}

function normalize(str) {
  return (str || "").trim().toLocaleUpperCase("tr-TR");
}

function maskEmail(email) {
  if (!email) return "";
  const parts = email.split("@");
  const local = parts[0];
  if (local.length <= 2) return email;
  return local.slice(0, 2) + "*".repeat(local.length - 2) + "@" + parts[1];
}

// ------------------------------------------------------------
// DOM SEÇİMLERİ — NAVBAR, AUTH, PROFİL
// ------------------------------------------------------------
const navUserText = document.getElementById("navUserText");
const adminNavLink = document.getElementById("adminNavLink");
const navProfileLink = document.getElementById("navProfileLink");
const themeSelect = document.getElementById("themeSelect");

// Auth tabs
const tabLogin = document.getElementById("tabLogin");
const tabRegister = document.getElementById("tabRegister");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

// Giriş formu
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const btnLogin = document.getElementById("btnLogin");

// Kayıt formu
const regEmailInput = document.getElementById("regEmail");
const regPasswordInput = document.getElementById("regPassword");
const registerUsernameInput = document.getElementById("registerUsername");
const btnRegister = document.getElementById("btnRegister");

// Profil kartları
const authCard = document.getElementById("authCard");
const profileCard = document.getElementById("profileCard");

// Profil alanları
const profileName = document.getElementById("profileName");
const profileEmail = document.getElementById("profileEmail");
const profileJoinDate = document.getElementById("profileJoinDate");

// Profil düzenleme
const btnToggleProfileEdit = document.getElementById("btnToggleProfileEdit");
const profileEditSection = document.getElementById("profileEditSection");
const editUsernameInput = document.getElementById("editUsername");
const btnSaveProfile = document.getElementById("btnSaveProfile");
const btnSendPasswordReset = document.getElementById("btnSendPasswordReset");

// ------------------------------------------------------------
// GÖRÜNÜMLER
// ------------------------------------------------------------
const viewHome = document.getElementById("view-home");
const viewProfile = document.getElementById("view-profile");
const viewAbout = document.getElementById("view-about");
const viewAdmin = document.getElementById("view-admin");

function showView(name) {
  viewHome.classList.add("d-none");
  viewProfile.classList.add("d-none");
  viewAbout.classList.add("d-none");
  viewAdmin.classList.add("d-none");

  if (name === "home") viewHome.classList.remove("d-none");
  if (name === "profile") viewProfile.classList.remove("d-none");
  if (name === "about") viewAbout.classList.remove("d-none");
  if (name === "admin") viewAdmin.classList.remove("d-none");

  document.querySelectorAll("a.nav-link").forEach(a => {
    a.classList.toggle("active", a.dataset.view === name);
  });
}

// Navbar link tıklamaları
document.querySelectorAll("[data-view]").forEach(el => {
  el.addEventListener("click", (e) => {
    e.preventDefault();
    if (el.dataset.view === "admin" && !currentUserIsAdmin) return;
    if (el.dataset.view === "profile" && !auth.currentUser) return;

    showView(el.dataset.view);

    if (el.dataset.view === "about") loadAboutPage();
    if (el.dataset.view === "admin") loadAdminPanel();
  });
});

// ------------------------------------------------------------
// Tema
// ------------------------------------------------------------
function applyTheme(theme) {
  document.body.classList.remove("theme-brown", "theme-light", "theme-dark");
  document.body.classList.add("theme-" + theme);
  localStorage.setItem("clubTheme", theme);
  themeSelect.value = theme;
}

applyTheme(localStorage.getItem("clubTheme") || "brown");

themeSelect.addEventListener("change", (e) => {
  applyTheme(e.target.value);
});

// ------------------------------------------------------------
// Auth sekmeleri
// ------------------------------------------------------------
function setActiveTab(tab) {
  tabLogin.classList.remove("btn-dark", "text-white");
  tabRegister.classList.remove("btn-dark", "text-white");

  tabLogin.classList.add("btn-outline-dark");
  tabRegister.classList.add("btn-outline-dark");

  loginForm.classList.add("d-none");
  registerForm.classList.add("d-none");

  if (tab === "login") {
    tabLogin.classList.replace("btn-outline-dark", "btn-dark");
    tabLogin.classList.add("text-white");
    loginForm.classList.remove("d-none");
  } else {
    tabRegister.classList.replace("btn-outline-dark", "btn-dark");
    tabRegister.classList.add("text-white");
    registerForm.classList.remove("d-none");
  }
}

tabLogin.onclick = () => setActiveTab("login");
tabRegister.onclick = () => setActiveTab("register");
setActiveTab("login");

// ------------------------------------------------------------
// KAYIT
// ------------------------------------------------------------
btnRegister.onclick = async () => {
  const email = regEmailInput.value.trim();
  const password = regPasswordInput.value.trim();
  const username = registerUsernameInput.value.trim();

  if (!email.includes("@")) return alert("Geçerli email gir.");
  if (!username) return alert("Kullanıcı adı zorunlu.");

  const pwPattern = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
  if (!pwPattern.test(password)) return alert("Şifre kriterlere uymuyor.");

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const uid = cred.user.uid;

    await setDoc(doc(db, "users", uid), {
      email,
      username,
      joinDate: serverTimestamp(),
      isAdmin: false,
      isActive: true
    });

    await sendEmailVerification(cred.user);
    alert("Doğrulama maili gönderildi!");
    await signOut(auth);
    setActiveTab("login");
  } catch (err) {
    alert("Kayıt hatası: " + err.message);
  }
};

// ------------------------------------------------------------
// GİRİŞ
// ------------------------------------------------------------
btnLogin.onclick = async () => {
  try {
    await signInWithEmailAndPassword(auth, emailInput.value, passwordInput.value);
  } catch (err) {
    alert("Giriş hatası: " + err.message);
  }
};

// ------------------------------------------------------------
// ÇIKIŞ
// ------------------------------------------------------------
const btnLogout = document.getElementById("btnLogout");
btnLogout.onclick = async () => {
  await signOut(auth);
};

// ------------------------------------------------------------
// PROFİL DÜZENLE
// ------------------------------------------------------------
btnToggleProfileEdit.onclick = () => {
  if (profileEditSection.classList.contains("d-none")) {
    editUsernameInput.value = profileName.textContent;
    profileEditSection.classList.remove("d-none");
  } else {
    profileEditSection.classList.add("d-none");
  }
};

btnSaveProfile.onclick = async () => {
  const user = auth.currentUser;
  if (!user) return;

  const newName = editUsernameInput.value.trim();
  if (!newName) return alert("Kullanıcı adı boş olamaz.");

  await updateDoc(doc(db, "users", user.uid), { username: newName });

  profileName.textContent = newName;
  navUserText.textContent = newName;

  alert("Profil güncellendi.");
};

btnSendPasswordReset.onclick = async () => {
  const user = auth.currentUser;
  if (!user) return;

  await sendPasswordResetEmail(auth, user.email);
  alert("Şifre sıfırlama maili gönderildi.");
};

// ------------------------------------------------------------
// DEVAM — BÖLÜM 2 GELECEK
// ------------------------------------------------------------
// ================================================================
// APP.JS — PART 2 (FINAL VERSION)
// Kulübün Şu Anki Kitabı + Kitap Ekleme + Okuma Listeleri
// ================================================================

// -----------------------------------------------------------------
// DOM — Kulübün Şu Anki Kitabı
// -----------------------------------------------------------------
const currentBookTitleEl = document.getElementById("currentBookTitle");
const currentBookAuthorEl = document.getElementById("currentBookAuthor");
const currentBookPagesEl = document.getElementById("currentBookPages");
const currentBookPublishDateEl = document.getElementById("currentBookPublishDate");
const currentBookGenreEl = document.getElementById("currentBookGenre");
const currentBookDescEl = document.getElementById("currentBookDescription");
const currentBookCoverEl = document.getElementById("currentBookCover");
const currentBookProgressList = document.getElementById("currentBookProgressList");

// Admin form
const adminCurrentTitle = document.getElementById("adminCurrentTitle");
const adminCurrentAuthor = document.getElementById("adminCurrentAuthor");
const adminCurrentCover = document.getElementById("adminCurrentCover");
const adminCurrentPages = document.getElementById("adminCurrentPages");
const adminCurrentPublishDate = document.getElementById("adminCurrentPublishDate");
const adminCurrentGenre = document.getElementById("adminCurrentGenre"); // 👈 YENİ
const adminCurrentDesc = document.getElementById("adminCurrentDesc");
const btnSetCurrentBook = document.getElementById("btnSetCurrentBook");
const adminCurrentBookList = document.getElementById("adminCurrentBookList");


// -----------------------------------------------------------------
// Kullanıcı kitap ekleme alanı
// -----------------------------------------------------------------
const bookTitleInput = document.getElementById("bookTitle");
const bookAuthorInput = document.getElementById("bookAuthor");
const bookPublisherInput = document.getElementById("bookPublisher");
const bookGenreInput = document.getElementById("bookGenre");
const bookPagesInput = document.getElementById("bookPages");
const bookStatusInput = document.getElementById("bookStatus");
const bookNotesInput = document.getElementById("bookNotes");
const isFavoriteInput = document.getElementById("isFavorite");
const btnAddBook = document.getElementById("btnAddBook");

const listReadingDiv = document.getElementById("listReading");
const listFinishedDiv = document.getElementById("listFinished");
const listPlannedDiv = document.getElementById("listPlanned");

// Yeni: Favori filtresi select'i
const favoritesFilterSelect = document.getElementById("favoritesFilter");
const myListSearchInput = document.getElementById("myListSearch");
if (favoritesFilterSelect) {
  favoritesFilterSelect.addEventListener("change", () => {
    const user = auth.currentUser;
    if (user) {
      loadMyBooks(user.uid);
    }
  });
}



// -----------------------------------------------------------------
// KULLANICININ KİTAP EKLEMESİ (DÜZELTİLMİŞ HALİ)
// -----------------------------------------------------------------
btnAddBook.onclick = async () => {
  const user = auth.currentUser;
  if (!user) return alert("Önce giriş yapmalısın.");

  const isCurrent = document.getElementById("isCurrentClubBook").checked;

  // Başlangıçta formdan oku
  let title     = normalizeNormal(bookTitleInput.value);
  let author    = normalizeNormal(bookAuthorInput.value);
  let publisher = normalizeNormal(bookPublisherInput.value);
  let genre     = normalizeNormal(bookGenreInput.value);
  let pagesStr  = bookPagesInput.value.trim();

  // Kullanıcı "kulübün kitabını okuyorum" işaretlediyse:
  if (isCurrent) {
    const ref = doc(db, "club", "currentBook");
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      return alert("Kulübün seçilmiş aktif kitabı yok.");
    }

    const d = snap.data();

    // Tüm bilgileri kulüp kitabından al
    title     = normalizeNormal(d.title);
    author    = normalizeNormal(d.author || "");
    publisher = normalizeNormal(d.publisher || "");
    genre     = normalizeNormal(d.genre || "");
    pagesStr  = d.pages ? String(d.pages) : "";
  }

  if (!title) return alert("Kitap adı zorunludur.");

  const status = bookStatusInput.value;
  const notes = bookNotesInput.value.trim();
  const isFavorite = isFavoriteInput.checked;

  try {
    // 1) KİTABI BOOKS KOLEKSİYONUNA EKLE
    const bookRef = await addDoc(collection(db, "books"), {
      title,
      author,
      publisher: publisher || null,
      genre: genre || null,
      pages: pagesStr ? Number(pagesStr) : null,
      createdAt: serverTimestamp()
    });

    // 2) KULLANICI İLERLEMESİ EKLE
    await addDoc(collection(db, "readingProgress"), {
      userId: user.uid,
      userEmail: user.email,
      bookId: bookRef.id,
      bookTitle: normalizeNormal(title),  
      status,
      isFavorite,
      isRecommended: false,
      currentPage: 0,
      personalNote: notes || null,
      sharedNote: "",
      startDate: serverTimestamp(),
      endDate: status === "finished" ? serverTimestamp() : null,
      createdAt: serverTimestamp()
    });

    alert("Kitap listenize eklendi!");

    // Formu temizle
    bookTitleInput.value = "";
    bookAuthorInput.value = "";
    bookPublisherInput.value = "";
    bookGenreInput.value = "";
    bookPagesInput.value = "";
    bookNotesInput.value = "";
    bookStatusInput.value = "reading";
    isFavoriteInput.checked = false;
    document.getElementById("isCurrentClubBook").checked = false;

    await loadMyBooks(user.uid);
    await loadCurrentClubBook();
    await loadMyRecommendations(user.uid);
    await loadHomeRecommendations();
  } catch (err) {
    alert("Kitap ekleme hatası: " + err.message);
  }
};


// -----------------------------------------------------------------
// KULLANICININ TÜM KİTAPLARINI YÜKLE (FINAL, HATALAR GİDERİLDİ)
// -----------------------------------------------------------------

async function loadMyBooks(userId) {
  if (!userId) return;

  // Favori filtresi: "fav" seçiliyse sadece favorileri göster
  const showOnlyFavorites =
    favoritesFilterSelect && favoritesFilterSelect.value === "fav";


  // Eski içerikleri temizle
  listReadingDiv.innerHTML = "";
  listFinishedDiv.innerHTML = "";
  listPlannedDiv.innerHTML = "";

  // Bu kullanıcıya ait tüm kayıtlar
  const qUser = query(
    collection(db, "readingProgress"),
    where("userId", "==", userId)
  );

  const snap = await getDocs(qUser);

  for (const docSnap of snap.docs) {
        const rp = docSnap.data();
    const rpId = docSnap.id;

    // Favori filtresi
    if (showOnlyFavorites && !rp.isFavorite) continue;

    // Kitap bilgisi
    const bSnap = await getDoc(doc(db, "books", rp.bookId));
    if (!bSnap.exists()) continue;
    const book = bSnap.data();




    // Kart
    const card = document.createElement("div");
    card.className = "card mb-2";

    const body = document.createElement("div");
    body.className = "card-body p-2";

    const startStr = formatDateField(rp.startDate);
    const endStr = formatDateField(rp.endDate);

    body.innerHTML = `
      <strong>${book.title}</strong> – ${book.author || ""}
      <br><small class="text-muted">
        Durum: ${rp.status.toUpperCase()}
        ${book.genre ? `<br><small class="text-muted">Tür: ${book.genre}</small>` : ""}
        ${rp.currentPage ? " • Sayfa: " + rp.currentPage : ""}
        ${startStr ? " • Başlangıç: " + startStr : ""}
        ${endStr ? " • Bitiş: " + endStr : ""}
        ${rp.isFavorite ? " • ⭐ Favori" : ""}
        
      </small>
      <br>
      ${rp.personalNote ? `<small class="text-muted">Not: ${rp.personalNote}</small>` : ""}
    `;

    // Aksiyon butonları
    const btnRow = document.createElement("div");
    btnRow.className = "mt-2 d-flex flex-wrap gap-2";
    
// ⭐ NOTU DÜZENLE BUTONU
const btnEditNote = document.createElement("button");
btnEditNote.className = "btn btn-sm btn-outline-primary";
btnEditNote.textContent = "Notu Düzenle";

btnEditNote.onclick = async () => {
  const newNote = prompt("Yeni kişisel notu gir:", rp.personalNote || "");
  if (newNote === null) return;

  await updateDoc(doc(db, "readingProgress", rpId), {
    personalNote: newNote.trim()
  });

  await loadMyBooks(userId);
};

btnRow.append(btnEditNote);

    // -------------------------
    // SAYFA GÜNCELLEME (reading)
    // -------------------------
    if (rp.status === "reading") {
      const pageInput = document.createElement("input");
      pageInput.type = "number";
      pageInput.value = rp.currentPage || 0;
      pageInput.className = "form-control form-control-sm";
      pageInput.style.width = "80px";

      const btnPage = document.createElement("button");
      btnPage.className = "btn btn-sm btn-outline-secondary";
      btnPage.textContent = "Sayfa Kaydet";

      btnPage.onclick = async () => {
        await updateDoc(doc(db, "readingProgress", rpId), {
          currentPage: Number(pageInput.value)
        });
        await loadMyBooks(userId);
        await loadCurrentClubBook();
      };

      btnRow.append(pageInput, btnPage);
    }

    // -------------------------
    // FAVORİ BUTONU (tek hali)
    // -------------------------
    const btnFav = document.createElement("button");
    btnFav.className = "btn btn-sm btn-outline-warning";
    btnFav.textContent = rp.isFavorite ? "Favoriden Çıkar" : "Favori Yap";

    btnFav.onclick = async () => {
      await updateDoc(doc(db, "readingProgress", rpId), {
        isFavorite: !rp.isFavorite
      });
      await loadMyBooks(userId);
    };

    // -------------------------
    // SİL BUTONU
    // -------------------------
    const btnDelete = document.createElement("button");
    btnDelete.className = "btn btn-sm btn-outline-danger";
    btnDelete.textContent = "Sil";
    btnDelete.onclick = async () => {
      if (!confirm("Bu kitabı silmek istiyor musun?")) return;
      await deleteDoc(doc(db, "readingProgress", rpId));
      await loadMyBooks(userId);
    };

    btnRow.append(btnFav, btnDelete);

    // -------------------------
    // "BİTİRDİM" BUTONU
    // -------------------------
    if (rp.status !== "finished") {
      const btnFinished = document.createElement("button");
      btnFinished.className = "btn btn-sm btn-success";
      btnFinished.textContent = "Bitirdim";

      btnFinished.onclick = async () => {
        await updateDoc(doc(db, "readingProgress", rpId), {
          status: "finished",
          endDate: serverTimestamp()
        });
        await loadMyBooks(userId);
        await loadCurrentClubBook();
      };

      btnRow.appendChild(btnFinished);
    }

    // -------------------------
    // "OKUMAYA BAŞLA" BUTONU (planned)
    // -------------------------
    if (rp.status === "planned") {
      const btnStartReading = document.createElement("button");
      btnStartReading.className = "btn btn-sm btn-success";
      btnStartReading.textContent = "Okumaya Başla";

      btnStartReading.onclick = async () => {
        await updateDoc(doc(db, "readingProgress", rpId), {
          status: "reading",
          startDate: serverTimestamp()
        });

        await loadMyBooks(userId);
        await loadCurrentClubBook();
      };

      btnRow.appendChild(btnStartReading);
    }

    // -------------------------
    // ÖNERİLERE EKLE BUTONU (reading + finished)
    // -------------------------
    if (rp.status === "reading" || rp.status === "finished") {
      const btnRecommend = document.createElement("button");
      btnRecommend.className = "btn btn-sm btn-warning";
      btnRecommend.textContent = rp.isRecommended ? "Öneriden Çıkar" : "Önerilere Ekle";

      btnRecommend.onclick = async () => {
        await updateDoc(doc(db, "readingProgress", rpId), {
          isRecommended: !rp.isRecommended
        });

        await loadMyRecommendations(userId);
        await loadHomeRecommendations();
        await loadMyBooks(userId);
      };

      btnRow.append(btnRecommend);
    }

    body.appendChild(btnRow);
    card.appendChild(body);

    // Duruma göre ilgili listeye ekle
    if (rp.status === "reading") {
      listReadingDiv.appendChild(card);
    } else if (rp.status === "finished") {
      listFinishedDiv.appendChild(card);
    } else if (rp.status === "planned") {
      listPlannedDiv.appendChild(card);
    }
  }
}

// -----------------------------------------------------------------
// KULÜBÜN ŞU ANKİ KİTABI (FINAL, KAYBOLMA SORUNU ÇÖZÜLDÜ)
// -----------------------------------------------------------------
async function loadCurrentClubBook() {
  const ref = doc(db, "club", "currentBook");
  const snap = await getDoc(ref);

  // Admin listeyi temizle
  if (adminCurrentBookList) adminCurrentBookList.innerHTML = "";

 if (!snap.exists()) {
  currentBookTitleEl.textContent = "Şu anda aktif bir kulüp kitabı yok.";

  currentBookAuthorEl.textContent = "";
  currentBookPagesEl.textContent = "";
  currentBookPublishDateEl.textContent = "";
  currentBookDescEl.textContent = "";

  currentBookCoverEl.src = "";
  currentBookCoverEl.alt = "";

  // Bu iki satır EKSİKTİ → Ekranı temizliyor
  document.getElementById("currentBookCover").style.display = "none";
  document.getElementById("currentBookAuthor").parentElement.parentElement.classList.add("d-none");

  currentBookProgressList.innerHTML = "";
  return;
}



  const d = snap.data();

  // Ana sayfa
  currentBookTitleEl.textContent = d.title;
  currentBookAuthorEl.textContent = d.author ? `Yazar: ${d.author}` : "";
  currentBookPagesEl.textContent = d.pages ? `Sayfa: ${d.pages}` : "";
  currentBookPublishDateEl.textContent = d.publishDate ? `Basım: ${d.publishDate}` : "";
  currentBookGenreEl.textContent = d.genre ? `Tür: ${d.genre}` : "";
  currentBookDescEl.textContent = d.description || "";
  currentBookCoverEl.src = d.coverUrl || "";
  currentBookCoverEl.alt = d.title || "Kapak";

  // Admin görünümü
  if (currentUserIsAdmin) {
    adminCurrentTitle.value = d.title;
    adminCurrentAuthor.value = d.author || "";
    adminCurrentCover.value = d.coverUrl || "";
    adminCurrentPages.value = d.pages || "";
    adminCurrentPublishDate.value = d.publishDate || "";
    adminCurrentGenre.value = d.genre || "";
    adminCurrentDesc.value = d.description || "";

   adminCurrentBookList.innerHTML = `
  <li>
    <strong>${d.title}</strong> (${d.author || "Yazar yok"})
    <br>
    ${d.genre ? `<small class="text-muted">Tür: ${d.genre}</small><br>` : ""}
    ${d.pages ? `<small class="text-muted">Sayfa: ${d.pages}</small><br>` : ""}
    ${d.publishDate ? `<small class="text-muted">Basım: ${d.publishDate}</small><br>` : ""}
    <button class="btn btn-sm btn-outline-danger mt-1" id="btnDeleteCurrentBook">
      Bu kitabı kaldır
    </button>
  </li>
`;


    document.getElementById("btnDeleteCurrentBook").onclick = async () => {
      if (!confirm("Aktif kitabı kaldırmak istediğine emin misin?")) return;
      await deleteDoc(ref);
      await loadCurrentClubBook();
    };
  }

  // --------------------------------------------------------
  // BU KİTABI OKUYANLAR (ARTIK DOĞRU ÇIKIYOR)
  // --------------------------------------------------------
  currentBookProgressList.innerHTML = "Yükleniyor...";

  const qRead = query(
  collection(db, "readingProgress"),
  where("bookTitle", "==", normalizeNormal(d.title).trim())
);


  const snapRead = await getDocs(qRead);
  currentBookProgressList.innerHTML = "";

  if (snapRead.empty) {
    currentBookProgressList.innerHTML = "<li>Bu kitabı okuyan henüz yok.</li>";
    return;
  }

  const userCache = {};

  for (const docSnap of snapRead.docs) {
    const rp = docSnap.data();

    let name = "Bir kullanıcı";

    if (rp.userId) {
      if (!userCache[rp.userId]) {
        const uSnap = await getDoc(doc(db, "users", rp.userId));
        userCache[rp.userId] = uSnap.exists() ? uSnap.data() : null;
      }
      if (userCache[rp.userId]) {
        name = userCache[rp.userId].username || maskEmail(userCache[rp.userId].email);
      }
    }

    const li = document.createElement("li");
    li.textContent =
      `${name} • Durum: ${rp.status.toUpperCase()} • Sayfa: ${rp.currentPage || 0}`;
    currentBookProgressList.appendChild(li);
  }
}

// ------------------------------------------------------------
// BÖLÜM 3 GELİYOR — Admin Paneli + Geçmiş Kitap Yönetimi
// ------------------------------------------------------------
// ================================================================
// APP.JS — PART 3 (FINAL VERSION)
// Admin Paneli + Geçmiş Kitap Yönetimi
// ================================================================

// -----------------------------------------------------------------
// ADMIN DOM ELEMENTLERİ
// -----------------------------------------------------------------
const adminHomeText = document.getElementById("adminHomeText");
const adminAboutText = document.getElementById("adminAboutText");
const btnSaveHomeText = document.getElementById("btnSaveHomeText");
const btnSaveAboutText = document.getElementById("btnSaveAboutText");
const btnAddToHistory = document.getElementById("btnAddToHistory");
const adminUserList = document.getElementById("adminUserList");
const adminHistoryList = document.getElementById("adminHistoryList");

// -----------------------------------------------------------------
// Admin Paneli Yükleme Fonksiyonu
// -----------------------------------------------------------------
async function loadAdminPanel() {
  if (!currentUserIsAdmin) return;

  // -------------------------------------------------------------
  // Ana Sayfa ve Hakkında metinlerini yükle
  // -------------------------------------------------------------
  const settingsRef = doc(db, "clubSettings", "texts");
  const snap = await getDoc(settingsRef);

  if (snap.exists()) {
    const d = snap.data();
    adminHomeText.value = d.homeText || "";
    adminAboutText.value = d.aboutText || "";
  }

  // -------------------------------------------------------------
  // KULLANICI YÖNETİMİ
  // -------------------------------------------------------------
  const usersSnap = await getDocs(collection(db, "users"));
  adminUserList.innerHTML = "";

  usersSnap.forEach(docSnap => {
    const u = docSnap.data();
    const uid = docSnap.id;

    const li = document.createElement("li");
    li.className = "mb-2";

    li.innerHTML = `
      <strong>${u.username || maskEmail(u.email)}</strong>
      ${u.isAdmin ? "<span class='text-warning'>(Admin)</span>" : ""}
      ${u.isActive === false ? "<span class='text-danger'>(Pasif)</span>" : ""}
      <br>
      <small>${maskEmail(u.email)}</small>
      <br>
      <button class="btn btn-sm btn-danger mt-1" id="kick-${uid}">
        Kulüpten çıkar
      </button>
      <button class="btn btn-sm btn-secondary mt-1" id="toggleAdmin-${uid}">
        ${u.isAdmin ? "Adminliği kaldır" : "Admin yap"}
      </button>
    `;

    adminUserList.appendChild(li);

    // --- Kullanıcıyı çıkar ---
    document.getElementById(`kick-${uid}`).onclick = async () => {
      if (!confirm(`${u.username} kulüpten çıkarılsın mı?`)) return;

      await updateDoc(doc(db, "users", uid), { isActive: false });
      alert("Kullanıcı kulüpten çıkarıldı.");
      loadAdminPanel();
    };

    // --- Admin yap / adminliği kaldır ---
    document.getElementById(`toggleAdmin-${uid}`).onclick = async () => {
      if (!confirm(`${u.username} admin durumu değiştirilsin mi?`)) return;

      await updateDoc(doc(db, "users", uid), { isAdmin: !u.isAdmin });
      alert("Admin yetkisi değiştirildi.");
      loadAdminPanel();
    };
  });

  // -------------------------------------------------------------
  // GEÇMİŞ KİTAP YÖNETİMİ
  // -------------------------------------------------------------
  const histSnap = await getDocs(collection(db, "clubHistory"));
  adminHistoryList.innerHTML = "";

  if (histSnap.empty) {
    adminHistoryList.innerHTML = "<li>Henüz geçmiş kitap yok.</li>";
  }

  histSnap.forEach(docSnap => {
    const d = docSnap.data();
    const hid = docSnap.id;

    const li = document.createElement("li");
    li.className = "mb-2";

    li.innerHTML = `
      <strong>${d.title}</strong> (${d.author || "Yazar yok"})
      ${d.pages ? " - " + d.pages + " syf" : ""}
      ${d.publishDate ? " - Basım: " + d.publishDate : ""}
      <br>
      <small class="text-muted">Eklendi: ${formatDateField(d.finishedAt)}</small>
      <br>
      <button class="btn btn-sm btn-outline-danger mt-1" id="delHist-${hid}">
        Geçmişten Sil
      </button>
    `;

    adminHistoryList.appendChild(li);

    // --- GEÇMİŞ KİTABI SİL ---
    document.getElementById(`delHist-${hid}`).onclick = async () => {
      if (!confirm(`"${d.title}" geçmişten silinsin mi?`)) return;

      await deleteDoc(doc(db, "clubHistory", hid));
      alert("Geçmiş kitap silindi.");
      loadAdminPanel();
    };
  });
}

// -----------------------------------------------------------------
// NAVBARDAN ADMIN PANELİ AÇILINCA
// -----------------------------------------------------------------
adminNavLink.addEventListener("click", (e) => {
  e.preventDefault();
  if (!currentUserIsAdmin) return;
  showView("admin");
  loadAdminPanel();
});

// -----------------------------------------------------------------
// ANA SAYFA METNİ KAYDET (Admin)
// -----------------------------------------------------------------
btnSaveHomeText.onclick = async () => {
  if (!currentUserIsAdmin) return;

  await setDoc(
    doc(db, "clubSettings", "texts"),
    { homeText: adminHomeText.value },
    { merge: true }
  );

  alert("Ana sayfa metni kaydedildi.");
};

// -----------------------------------------------------------------
// HAKKINDA METNİ KAYDET (Admin)
// -----------------------------------------------------------------
btnSaveAboutText.onclick = async () => {
  if (!currentUserIsAdmin) return;

  await setDoc(
    doc(db, "clubSettings", "texts"),
    { aboutText: adminAboutText.value },
    { merge: true }
  );

  alert("Hakkında metni kaydedildi.");
};

// -----------------------------------------------------------------
// KULÜP KİTABINI GEÇMİŞE EKLEME (DÜZELTİLMİŞ)
// -----------------------------------------------------------------
btnAddToHistory.onclick = async () => {
  if (!currentUserIsAdmin) return;

  const ref = doc(db, "club", "currentBook");
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    return alert("Aktif kulüp kitabı yok.");
  }

  const d = snap.data();

  // GEÇMİŞE EKLE
  await addDoc(collection(db, "clubHistory"), {
    title: d.title,
    author: d.author,
    pages: d.pages || null,
    publishDate: d.publishDate || null,
    finishedAt: serverTimestamp()
  });

  // CURRENT BOOK KALDIR
  await deleteDoc(ref);

  alert("Kitap geçmişe eklendi!");
  await loadCurrentClubBook();
  await loadAdminPanel();
};
// =====================================================
//  ADMİN — AKTİF KİTABI KAYDETME (ÇALIŞIR HALİ)
// =====================================================

btnSetCurrentBook.addEventListener("click", async () => {
  if (!currentUserIsAdmin) return;

  const rawTitle  = normalizeNormal(adminCurrentTitle.value);
  const rawAuthor = normalizeNormal(adminCurrentAuthor.value);


  const title  = normalizeNormal(rawTitle);   // TAMAMINI BÜYÜK HARF
  const author = normalizeNormal(rawAuthor);  // (isteğe bağlı ama tutarlı olsun)

  if (!title) return alert("Kitap adı zorunludur.");

  await setDoc(doc(db, "club", "currentBook"), {
  title: normalizeNormal(adminCurrentTitle.value),
  author: normalizeNormal(adminCurrentAuthor.value),
  coverUrl: adminCurrentCover.value.trim(),
  pages: adminCurrentPages.value ? Number(adminCurrentPages.value) : null,
  publishDate: adminCurrentPublishDate.value.trim(),
  genre: normalizeNormal(adminCurrentGenre.value),      // 👈 YENİ
  description: adminCurrentDesc.value.trim(),
  updatedAt: serverTimestamp()
});



  alert("Aktif kulüp kitabı kaydedildi.");
  loadCurrentClubBook();
});



// ================================================================
// APP.JS — PART 4 (FINAL VERSION)
// Global Arama, About Arama, Sayfa Yüklenişi
// ================================================================

// -----------------------------------------------------------------
// Global arama alanı
// -----------------------------------------------------------------
const globalSearchForm = document.getElementById("globalSearchForm");
const globalSearchInput = document.getElementById("globalSearchInput");
const globalSearchResults = document.getElementById("globalSearchResults");

// About sayfası arama
const aboutSearchInput = document.getElementById("aboutSearchInput");
const btnAboutSearch = document.getElementById("btnAboutSearch");
const aboutSearchResults = document.getElementById("aboutSearchResults");

// Home önerileri alanı
const homeUserRecommendations = document.getElementById("homeUserRecommendations");

// Başlangıç metni
globalSearchResults.textContent = "Henüz arama yapılmadı.";
// Profilimdeki "Önerilerim" listesi
const myRecommendationsList = document.getElementById("myRecommendationsList");

// -----------------------------------------------------------------
// GLOBAL ARAMA — (DÜZELTİLMİŞ: Normalize hataları giderildi)
// -----------------------------------------------------------------
async function performGlobalSearch(rawQuery, resultContainer) {
  const qText = rawQuery.trim();
  if (!qText) {
    resultContainer.textContent = "Lütfen arama terimi yaz.";
    return;
  }

 //const searchTerm = normalizeNormal(qText);
const searchTerm = fixTurkishUnicode(qText).toLocaleUpperCase("tr-TR");

  resultContainer.textContent = "Aranıyor...";

  // Kitaplar ve kullanıcılar aynı anda çekiliyor
  const [booksSnap, usersSnap] = await Promise.all([
    getDocs(collection(db, "books")),
    getDocs(collection(db, "users"))
  ]);

  const resultsDiv = document.createElement("div");

  // -------------------------------------------------------------
  // KİTAPLAR
  // -------------------------------------------------------------
  const bookSection = document.createElement("div");
  bookSection.innerHTML = `<h6>Kitaplar</h6>`;
  let foundBooks = {};

  booksSnap.forEach(docSnap => {
    const b = docSnap.data();
    /*const combined = [
      b.title || "",
      b.author || "",
      b.publisher || "",
      b.genre || ""
    ].join(" ").toLocaleUpperCase("tr-TR");*/
    const combined = fixTurkishUnicode(
  [
    b.title || "",
    b.author || "",
    b.publisher || "",
    Array.isArray(b.genre) ? b.genre.join(" ") : b.genre || ""
  ].join(" ")
).toLocaleUpperCase("tr-TR");


    if (combined.includes(searchTerm)) {
     const key = (b.title || "").trim().toLocaleUpperCase("tr-TR");
  foundBooks[key] = b;  // Aynı başlık varsa üstüne yazar → duplicate olmaz
    }
  });

  if (foundBooks.length === 0) {
    bookSection.innerHTML += `<p class="small text-muted">Sonuç yok.</p>`;
  } else {
   Object.values(foundBooks).forEach(b => {
      const card = document.createElement("div");
      card.className = "border rounded p-2 mb-2";

      card.innerHTML = `
        <strong>${b.title}</strong> – ${b.author || ""}
        <br>
        <small>${b.publisher || ""} ${b.genre ? "• " + b.genre : ""}</small>
      `;

      bookSection.appendChild(card);
    });
  }

  resultsDiv.appendChild(bookSection);

  // -------------------------------------------------------------
  // KULLANICILAR
  // -------------------------------------------------------------
  const userSection = document.createElement("div");
  userSection.innerHTML = `<h6>Kullanıcılar</h6>`;
  let foundUsers = [];

  usersSnap.forEach(docSnap => {
    const u = docSnap.data();
    if (u.isActive === false) return;

    const uname = (u.username || "").toLocaleUpperCase("tr-TR");

if (uname.includes(searchTerm)) {
  foundUsers.push(u);
}

  });

  if (foundUsers.length === 0) {
    userSection.innerHTML += `<p class="small text-muted">Sonuç yok.</p>`;
  } else {
    foundUsers.forEach(u => {
      const card = document.createElement("div");
      card.className = "border rounded p-2 mb-2";

      card.innerHTML = `
        <strong>${u.username || maskEmail(u.email)}</strong>
        ${u.isAdmin ? "<span class='text-warning'> (Admin)</span>" : ""}
        <br>
        <small>${maskEmail(u.email)}</small>
      `;

      userSection.appendChild(card);
    });
  }

  resultsDiv.appendChild(userSection);

  // Sonuçları bastır
  resultContainer.innerHTML = "";
  resultContainer.appendChild(resultsDiv);
}

// -----------------------------------------------------------------
// NAVBAR ARAMASI
// -----------------------------------------------------------------
globalSearchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!globalSearchInput.value.trim()) return;

  performGlobalSearch(globalSearchInput.value, globalSearchResults);
  showView("home");
});

// Canlı arama
let globalSearchTimeout;
globalSearchInput.addEventListener("input", (e) => {
  clearTimeout(globalSearchTimeout);

  if (!e.target.value.trim()) {
    globalSearchResults.textContent = "Henüz arama yapılmadı.";
    return;
  }

  globalSearchTimeout = setTimeout(() => {
    performGlobalSearch(e.target.value, globalSearchResults);
    showView("home");
  }, 400);
});

// -----------------------------------------------------------------
// ABOUT SAYFASI ARAMASI
// -----------------------------------------------------------------
btnAboutSearch.onclick = () => {
  performGlobalSearch(aboutSearchInput.value, aboutSearchResults);
};

let aboutSearchTimeout;
aboutSearchInput.addEventListener("input", (e) => {
  clearTimeout(aboutSearchTimeout);

  if (!e.target.value.trim()) {
    aboutSearchResults.textContent = "";
    return;
  }

  aboutSearchTimeout = setTimeout(() => {
    performGlobalSearch(e.target.value, aboutSearchResults);
  }, 400);
});

// -----------------------------------------------------------------
// ABOUT SAYFASI YÜKLEME (FINAL)
// -----------------------------------------------------------------
const clubHistoryList = document.getElementById("clubHistoryList");
const membersList = document.getElementById("membersList");

async function loadAboutPage() {
  // ————— Geçmiş kulüp kitapları —————
  const histSnap = await getDocs(collection(db, "clubHistory"));
  clubHistoryList.innerHTML = "";

  if (histSnap.empty) {
    clubHistoryList.innerHTML = "<li>Henüz eklenmiş kitap yok.</li>";
  } else {
    histSnap.forEach(ds => {
      const d = ds.data();
      const li = document.createElement("li");

      li.textContent =
        `${d.title} (${d.author || "Yazar yok"}) — ${formatDateField(d.finishedAt)}`;

      clubHistoryList.appendChild(li);
    });
  }

  // ————— Üyeler listesi —————
  const memSnap = await getDocs(collection(db, "users"));
  membersList.innerHTML = "";

  memSnap.forEach(ds => {
    const u = ds.data();
    if (u.isActive === false) return;

    const li = document.createElement("li");
    li.textContent =
      `${u.username || maskEmail(u.email)} ${u.isAdmin ? "(Admin)" : ""} — Katılım: ${formatDateField(u.joinDate)}`;

    membersList.appendChild(li);
  });
}

// -----------------------------------------------------------------
// SAYFA YÜKLENİNCE YAPILACAKLAR (FINAL)
// -----------------------------------------------------------------
async function loadClubTexts() {
  const settingsRef = doc(db, "clubSettings", "texts");
  const snap = await getDoc(settingsRef);

  if (!snap.exists()) return;

  const d = snap.data();
  homeIntroText.textContent = d.homeText || "";
  aboutIntroText.textContent = d.aboutText || "";

  if (currentUserIsAdmin) {
    adminHomeText.value = d.homeText || "";
    adminAboutText.value = d.aboutText || "";
  }
}

// On Auth State Change — Final entegrasyon
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    navUserText.textContent = "Giriş yapılmadı";
    authCard.classList.remove("d-none");
    profileCard.classList.add("d-none");
    navProfileLink.style.display = "none";
    adminNavLink.style.display = "none";
    globalSearchForm.classList.add("d-none");

    currentUserIsAdmin = false;
    showView("home");

    await loadClubTexts();
    await loadCurrentClubBook();
    return;
  }

  if (!user.emailVerified) {
    await sendEmailVerification(user);
    alert("E-posta doğrulama linki gönderildi. Lütfen 'Spam' klasörünü de kontrol ediniz ve 'Spam Değil'i işaretleyiniz.");
    await signOut(auth);
    return;
  }

  // Kullanıcı belgesi
  const userRef = doc(db, "users", user.uid);
  let snap = await getDoc(userRef);

  if (!snap.exists()) {
    await setDoc(userRef, {
      email: user.email,
      username: user.email.split("@")[0],
      joinDate: serverTimestamp(),
      isAdmin: false,
      isActive: true
    });
    snap = await getDoc(userRef);
  }

  const ud = snap.data();

  if (ud.isActive === false) {
    alert("Bu kulüpten çıkarıldın.");
    await signOut(auth);
    return;
  }

  currentUserIsAdmin = ud.isAdmin === true;

  // Navbar & Profil
  navUserText.textContent = ud.username || user.email.split("@")[0];
  authCard.classList.add("d-none");
  profileCard.classList.remove("d-none");
  navProfileLink.style.display = "block";
  globalSearchForm.classList.remove("d-none");

  if (currentUserIsAdmin) adminNavLink.style.display = "block";
  else adminNavLink.style.display = "none";

  profileName.textContent = ud.username;
  profileEmail.textContent = maskEmail(ud.email);
  profileJoinDate.textContent = formatDateField(ud.joinDate);

  // Kullanıcı listeleri
  await loadMyBooks(user.uid);
await loadMyRecommendations(user.uid);
await loadHomeRecommendations();

  // Kulüp kitabı / metinler
  await loadCurrentClubBook();
  await loadClubTexts();
});

// İlk yükleme
loadCurrentClubBook();
loadClubTexts();
// =====================================================
//  BİR KİTABI KİMLER OKUYOR? — ÇALIŞIR HALİ
// =====================================================

const btnSearchBook = document.getElementById("btnSearchBook");
const searchBookTitle = document.getElementById("searchBookTitle");
const bookReadersDiv = document.getElementById("bookReaders");

// Kullanıcıların okuma listesinden kitaba göre filtreleme
async function searchBookReaders() {

  const rawTitle = normalizeNormal(searchBookTitle.value);
  if (!rawTitle) {
    bookReadersDiv.textContent = "Lütfen bir kitap adı yaz.";
    return;
  }

  const title = normalizeNormal(rawTitle); // 🔥 ZORUNLU


  bookReadersDiv.textContent = "Aranıyor...";

  const qRead = query(
    collection(db, "readingProgress"),
    where("bookTitle", "==", title)
);


  const snap = await getDocs(qRead);

  if (snap.empty) {
    // ekranda kullanıcı ne yazdıysa onu gösterelim:
    bookReadersDiv.textContent = `"${rawTitle}" kitabını okuyan bulunamadı.`;
    return;
  }

  const userCache = {};
  const list = document.createElement("ul");

  for (const docSnap of snap.docs) {
    const rp = docSnap.data();

    if (!userCache[rp.userId]) {
      const uSnap = await getDoc(doc(db, "users", rp.userId));
      userCache[rp.userId] = uSnap.exists() ? uSnap.data() : null;
    }

    const name =
      userCache[rp.userId]?.username ||
      maskEmail(userCache[rp.userId]?.email || "Kullanıcı");

    const li = document.createElement("li");
    li.textContent = `${name} — Durum: ${rp.status.toUpperCase()} — Sayfa: ${rp.currentPage || 0}`;
    list.appendChild(li);
  }

  bookReadersDiv.innerHTML = "";
  bookReadersDiv.appendChild(list);
}



btnSearchBook.addEventListener("click", searchBookReaders);

async function loadMyRecommendations(userId) {
  if (!userId) return;

  myRecommendationsList.innerHTML = "Yükleniyor...";

  const q = query(
    collection(db, "readingProgress"),
    where("userId", "==", userId),
    where("isRecommended", "==", true)
  );

  const snap = await getDocs(q);

  if (snap.empty) {
    myRecommendationsList.innerHTML = "<p class='text-muted small'>Henüz önerin yok.</p>";
    return;
  }

  myRecommendationsList.innerHTML = "";

  for (const ds of snap.docs) {
    const rp = ds.data();

    const div = document.createElement("div");
    div.className = "border rounded p-2 mb-2";

    div.innerHTML = `
      <strong>${rp.bookTitle}</strong>
      <br>
      <small class="text-muted">Not: ${rp.sharedNote || "Yok"}</small>
      <br>
      <button class="btn btn-sm btn-outline-primary mt-1 me-2" id="note-${ds.id}">
        Notu Düzenle
      </button>
      <button class="btn btn-sm btn-outline-danger mt-1" id="removeRec-${ds.id}">
        Öneriden Çıkar
      </button>
    `;

    // 👇 Artık document değil, div içinden buluyoruz
    const btnRemove = div.querySelector(`#removeRec-${ds.id}`);
    const btnNote = div.querySelector(`#note-${ds.id}`);

    btnRemove.onclick = async () => {
      await updateDoc(doc(db, "readingProgress", ds.id), {
        isRecommended: false
      });

      await loadMyRecommendations(userId);
      await loadHomeRecommendations();
      await loadMyBooks(userId);
    };

    btnNote.onclick = async () => {
      const newNote = prompt("Bu öneri için not yaz:", rp.sharedNote || "");
      if (newNote === null) return;

      await updateDoc(doc(db, "readingProgress", ds.id), {
        sharedNote: newNote.trim()
      });

      await loadMyRecommendations(userId);
      await loadHomeRecommendations();
    };

    myRecommendationsList.appendChild(div);
  }
}

async function loadHomeRecommendations() {
  homeUserRecommendations.innerHTML = "Yükleniyor...";

  const q = query(
    collection(db, "readingProgress"),
    where("isRecommended", "==", true)
  );

  const snap = await getDocs(q);

  if (snap.empty) {
    homeUserRecommendations.innerHTML = "<p class='text-muted small'>Henüz öneri yok.</p>";
    return;
  }

  homeUserRecommendations.innerHTML = "";

  const usersCache = {};

  for (const ds of snap.docs) {
    const rp = ds.data();

    if (!usersCache[rp.userId]) {
      const uSnap = await getDoc(doc(db, "users", rp.userId));
      usersCache[rp.userId] = uSnap.exists() ? uSnap.data() : null;
    }

    const uname = usersCache[rp.userId]?.username || "Bir Üye";

    const div = document.createElement("div");
    div.className = "border rounded p-2 mb-2";

    div.innerHTML = `
      <strong>${rp.bookTitle}</strong> — ${uname}
      <br>
      <small class="text-muted">Not: ${rp.sharedNote || "Yok"}</small>
    `;

    homeUserRecommendations.appendChild(div);
  }
}
