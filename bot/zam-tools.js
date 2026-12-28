// Daftar tools bypasszam.web.id untuk balasan otomatis WhatsApp.
// Daftar diambil langsung dari script.js situs; ada cadangan tersimpan bila situs tidak bisa diakses.

export const SITE = 'https://bypasszam.web.id/';
const SCRIPT_URL = 'https://bypasszam.web.id/script.js';
const CACHE_MS = 5 * 60 * 1000;
const FAIL_CACHE_MS = 60 * 1000;

// Urutan dan nama kategori mengikuti tab Menu Tools di situs.
export const CATS = [
  ['ai', 'AI'],
  ['downloader', 'Downloader'],
  ['maker', 'Maker'],
  ['premium', 'Premium'],
  ['pdf', 'PDF'],
  ['gambar', 'Gambar & AI'],
  ['audio', 'Audio & AI'],
  ['stalker', 'Stalker'],
  ['cek', 'Cek & Info'],
  ['ss', 'Screenshot'],
  ['utilitas', 'Utilitas'],
];

const CMD_BY_CAT = {
  ai: 'ai',
  downloader: 'downloader',
  maker: 'maker',
  premium: 'premium',
  pdf: 'pdf',
  gambar: 'gambar',
  audio: 'audio',
  stalker: 'stalker',
  cek: 'cek',
  ss: 'ss',
  utilitas: 'utilitas',
};

const ALIASES = {
  ai: 'ai',
  downloader: 'downloader',
  dl: 'downloader',
  maker: 'maker',
  mk: 'maker',
  premium: 'premium',
  pdf: 'pdf',
  gambar: 'gambar',
  image: 'gambar',
  img: 'gambar',
  audio: 'audio',
  stalker: 'stalker',
  cek: 'cek',
  ss: 'ss',
  screenshot: 'ss',
  utilitas: 'utilitas',
  util: 'utilitas',
};

const FALLBACK_TOOLS = [{"id":"removebg","name":"Remove Background","cat":"gambar","catLabel":"Gambar & AI","desc":"Hapus background gambar otomatis dengan AI."},{"id":"removebgv2","name":"RemoveBG V2","cat":"gambar","catLabel":"Gambar & AI","desc":"Hapus latar belakang foto versi 2."},{"id":"hd","name":"HD Gambar","cat":"gambar","catLabel":"Gambar & AI","desc":"Tingkatkan resolusi & kualitas gambar otomatis."},{"id":"upscale","name":"Upscale Gambar","cat":"gambar","catLabel":"Gambar & AI","desc":"Memperjelas & menjernihkan resolusi foto."},{"id":"upscale1","name":"Upscale V1","cat":"gambar","catLabel":"Gambar & AI","desc":"Upscale foto dengan pilihan pembesaran 2x / 4x."},{"id":"remini","name":"Remini AI","cat":"gambar","catLabel":"Gambar & AI","desc":"Perjelas foto buram menjadi tajam dengan AI Remini."},{"id":"wink","name":"Wink AI","cat":"gambar","catLabel":"Gambar & AI","desc":"Animasi foto wajah & perjelas detail otomatis."},{"id":"autotrace","name":"Autotrace Vector","cat":"gambar","catLabel":"Gambar & AI","desc":"Ubah logo atau gambar raster jadi vektor otomatis."},{"id":"pngtojpg","name":"PNG to JPG","cat":"gambar","catLabel":"Gambar & AI","desc":"Konversi gambar format PNG menjadi JPG."},{"id":"fotolive","name":"MP4 to Foto Live","cat":"gambar","catLabel":"Gambar & AI","desc":"Ubah video MP4 menjadi foto live bergerak."},{"id":"ff","name":"Stalker FF","cat":"stalker","catLabel":"Stalker","desc":"Cek nickname akun Free Fire dari User ID."},{"id":"ml","name":"Stalker ML","cat":"stalker","catLabel":"Stalker","desc":"Cek nickname Mobile Legends dari ID & Zone."},{"id":"pubg","name":"Stalker PUBG","cat":"stalker","catLabel":"Stalker","desc":"Cek nickname PUBG Mobile dari Character ID."},{"id":"supersus","name":"Super Sus Stalker","cat":"stalker","catLabel":"Stalker","desc":"Cek username akun Super Sus berdasarkan ID."},{"id":"coc","name":"Cek Clan CoC","cat":"stalker","catLabel":"Stalker","desc":"Cari detail informasi Clan Clash of Clans."},{"id":"roblox","name":"Roblox Stalker","cat":"stalker","catLabel":"Stalker","desc":"Cek profil lengkap Roblox (ID, avatar, bio, status)."},{"id":"tiktokstalker","name":"TikTok Stalker","cat":"stalker","catLabel":"Stalker","desc":"Cek profil TikTok (followers, likes, bio, avatar)."},{"id":"instagramstalker","name":"Instagram Stalker","cat":"stalker","catLabel":"Stalker","desc":"Cek profil Instagram (HD avatar, followers, bio)."},{"id":"stalkertwiter","name":"Twitter / X Stalker","cat":"stalker","catLabel":"Stalker","desc":"Cek profil Twitter/X (banner, tweet, followers)."},{"id":"githubstalker","name":"GitHub Stalker","cat":"stalker","catLabel":"Stalker","desc":"Cek profil GitHub (repo, gists, followers, bio)."},{"id":"ss-desktop","name":"Screenshot Desktop","cat":"ss","catLabel":"Screenshot","desc":"Tangkap screenshot halaman website versi desktop."},{"id":"ss-tablet","name":"Screenshot Tablet","cat":"ss","catLabel":"Screenshot","desc":"Tangkap screenshot halaman website versi tablet."},{"id":"ss-phone","name":"Screenshot Phone","cat":"ss","catLabel":"Screenshot","desc":"Tangkap screenshot halaman website versi HP."},{"id":"mk-brat","name":"Brat Generator","cat":"maker","catLabel":"Maker","desc":"Generate Brat gambar statis atau animasi/video stiker."},{"id":"mk-bratvid","name":"Brat Vid V2","cat":"maker","catLabel":"Maker","desc":"Buat video/GIF/WebP stiker animasi Brat."},{"id":"mk-audiosticker","name":"Audio Sticker WA","cat":"maker","catLabel":"Maker","desc":"Konversi gambar/GIF/video + audio ke Audio Sticker WA."},{"id":"mk-smeme","name":"Sticker Meme (SMeme)","cat":"maker","catLabel":"Maker","desc":"Buat meme teks atas/bawah dari gambar."},{"id":"mk-beautiful","name":"Beautiful Meme","cat":"maker","catLabel":"Maker","desc":"Buat meme Beautiful dengan dua gambar."},{"id":"mk-drake","name":"Drake Meme","cat":"maker","catLabel":"Maker","desc":"Buat meme Drake dua pilihan."},{"id":"mk-jarvis","name":"Jarvis Meme","cat":"maker","catLabel":"Maker","desc":"Buat meme Jarvis kustom."},{"id":"mk-twobuttons","name":"Two Buttons Meme","cat":"maker","catLabel":"Maker","desc":"Buat meme Two Buttons kustom."},{"id":"mk-iqc","name":"iPhone Quoted Chat (IQC)","cat":"maker","catLabel":"Maker","desc":"Buat fake chat iPhone Quoted dengan Apple Emoji."},{"id":"mk-iqcdark","name":"IQC Dark","cat":"maker","catLabel":"Maker","desc":"Buat gambar quote IQC tema gelap."},{"id":"mk-iqcpink","name":"IQC Pink Style","cat":"maker","catLabel":"Maker","desc":"Fake chat iPhone WhatsApp Pink Style."},{"id":"mk-qcwa","name":"Quote WA (QCWA)","cat":"maker","catLabel":"Maker","desc":"Buat gambar bubble Quote WhatsApp kustom."},{"id":"mk-ttqc","name":"Quote TikTok (TTQC)","cat":"maker","catLabel":"Maker","desc":"Buat gambar Quote TikTok kustom."},{"id":"mk-igqc","name":"Quote Instagram (IGQC)","cat":"maker","catLabel":"Maker","desc":"Buat gambar Quote Instagram kustom."},{"id":"mk-quote","name":"Quote Aesthetic","cat":"maker","catLabel":"Maker","desc":"Generator gambar quote estetik efek distorsi."},{"id":"mk-qoute1","name":"Quote Anime B&W","cat":"maker","catLabel":"Maker","desc":"Buat gambar quote anime hitam-putih."},{"id":"mk-quoteanime","name":"Quote Anime","cat":"maker","catLabel":"Maker","desc":"Buat gambar Quote Anime kustom."},{"id":"mk-timpateks","name":"Timpa Teks di Gambar","cat":"maker","catLabel":"Maker","desc":"Menimpa teks di atas gambar kustom."},{"id":"mk-fakewa","name":"Fake Profil WA","cat":"maker","catLabel":"Maker","desc":"Buat screenshot fake profil WhatsApp."},{"id":"mk-fakenotifwa","name":"Fake Notif WA","cat":"maker","catLabel":"Maker","desc":"Buat fake notifikasi pesan WhatsApp."},{"id":"mk-fakechwa","name":"Fake Channel WA","cat":"maker","catLabel":"Maker","desc":"Buat fake screenshot WhatsApp Channel."},{"id":"mk-fakecallandro","name":"Fake Call WA Android","cat":"maker","catLabel":"Maker","desc":"Buat Fake WhatsApp Call Android."},{"id":"mk-fakecallios","name":"Fake Call WA iOS","cat":"maker","catLabel":"Maker","desc":"Buat Fake WhatsApp Call iOS."},{"id":"mk-fakewafat","name":"Fake Wafat WA","cat":"maker","catLabel":"Maker","desc":"Buat gambar meme fake wafat WhatsApp."},{"id":"mk-fakedana","name":"Fake Saldo DANA","cat":"maker","catLabel":"Maker","desc":"Buat gambar Fake Saldo DANA kustom."},{"id":"mk-struk","name":"Struk Pembayaran","cat":"maker","catLabel":"Maker","desc":"Buat gambar struk / nota transaksi kustom."},{"id":"mk-qris","name":"Border / Poster QRIS","cat":"maker","catLabel":"Maker","desc":"Buat desain poster / border QRIS unik."},{"id":"mk-photoqr","name":"AI Photo QR Code","cat":"maker","catLabel":"Maker","desc":"Ubah foto jadi AI Photo QR Code."},{"id":"mk-faketele","name":"Fake Profil Telegram","cat":"maker","catLabel":"Maker","desc":"Buat Fake Telegram Profile kustom."},{"id":"mk-fakediscord","name":"Fake Profil Discord","cat":"maker","catLabel":"Maker","desc":"Buat Fake Profile Discord gaya screenshot HP."},{"id":"mk-fakeigprofile","name":"Fake Profil Instagram","cat":"maker","catLabel":"Maker","desc":"Buat fake profil Instagram kustom."},{"id":"mk-igpost","name":"IG Post / Story Maker","cat":"maker","catLabel":"Maker","desc":"Buat gambar kustom Instagram post/story."},{"id":"mk-igstoryimg","name":"IG Story Image","cat":"maker","catLabel":"Maker","desc":"Buat gambar story Instagram kustom."},{"id":"mk-ignote","name":"IG Note Canvas","cat":"maker","catLabel":"Maker","desc":"Buat canvas Instagram Note kustom."},{"id":"mk-igreply","name":"Fake Reply IG Story","cat":"maker","catLabel":"Maker","desc":"Buat gambar fake reply Instagram Story."},{"id":"mk-fakelobbyff","name":"Fake Lobby FF","cat":"maker","catLabel":"Maker","desc":"Fake Lobby Free Fire (Cowo & Cewe)."},{"id":"mk-fakeduoff","name":"Fake Duo FF","cat":"maker","catLabel":"Maker","desc":"Fake Lobby Free Fire versi Duo."},{"id":"mk-fakesquadff","name":"Fake Squad FF","cat":"maker","catLabel":"Maker","desc":"Fake Lobby Free Fire Squad 4 orang."},{"id":"mk-fakeml","name":"Fake Lobby ML","cat":"maker","catLabel":"Maker","desc":"Fake Mobile Legends Lobby Card kustom."},{"id":"mk-fakeafinitasml","name":"Fake Afinitas ML","cat":"maker","catLabel":"Maker","desc":"Buat gambar fake afinitas Mobile Legends."},{"id":"mk-welcome","name":"Welcome Banner","cat":"maker","catLabel":"Maker","desc":"Banner Welcome kekinian dengan avatar user."},{"id":"mk-welcome-v1","name":"Welcome Banner V1","cat":"maker","catLabel":"Maker","desc":"Welcome banner V1 procedural Canvas."},{"id":"mk-goodbye","name":"Goodbye Banner","cat":"maker","catLabel":"Maker","desc":"Banner Goodbye elegan dengan avatar user."},{"id":"mk-goodbye-v1","name":"Goodbye Banner V1","cat":"maker","catLabel":"Maker","desc":"Goodbye banner V1 procedural Canvas."},{"id":"mk-infouser","name":"Kartu Info User","cat":"maker","catLabel":"Maker","desc":"Kartu profil user / info gamer modern."},{"id":"mk-kompas","name":"Berita Kompas Canvas","cat":"maker","catLabel":"Maker","desc":"Buat gambar berita gaya Kompas kustom."},{"id":"mk-music3d","name":"Music 3D Poster/Video","cat":"maker","catLabel":"Maker","desc":"Poster/video 3D music cards di belakang subjek."},{"id":"mk-ytmusic","name":"YouTube Music Card","cat":"maker","catLabel":"Maker","desc":"Kartu YouTube Music Player realistis otomatis."},{"id":"mk-nasaname","name":"NASA Name Tiles","cat":"maker","catLabel":"Maker","desc":"Ubah nama menjadi ubin surat Landsat NASA."},{"id":"mk-sysinfo","name":"System Info Image","cat":"maker","catLabel":"Maker","desc":"Tampilkan info sistem server dalam bentuk gambar."},{"id":"jt-compress-pdf","name":"Compress PDF","cat":"pdf","catLabel":"PDF","desc":"Kompres & perkecil ukuran file PDF."},{"id":"jt-merge-pdf","name":"Merge PDF","cat":"pdf","catLabel":"PDF","desc":"Gabungkan beberapa file PDF jadi satu."},{"id":"jt-split-pdf","name":"Split PDF","cat":"pdf","catLabel":"PDF","desc":"Pisahkan halaman tertentu pada PDF."},{"id":"jt-crop-pdf","name":"Crop PDF","cat":"pdf","catLabel":"PDF","desc":"Potong margin/area tertentu pada PDF."},{"id":"jt-rotate-pdf","name":"Rotate PDF","cat":"pdf","catLabel":"PDF","desc":"Putar orientasi halaman PDF."},{"id":"jt-pagenum-pdf","name":"Page Numbers PDF","cat":"pdf","catLabel":"PDF","desc":"Tambah nomor halaman otomatis di PDF."},{"id":"jt-watermark-pdf","name":"Watermark PDF","cat":"pdf","catLabel":"PDF","desc":"Tambah stempel watermark teks di PDF."},{"id":"jt-protect-pdf","name":"Protect PDF","cat":"pdf","catLabel":"PDF","desc":"Kunci dokumen PDF dengan password."},{"id":"jt-unlock-pdf","name":"Unlock PDF","cat":"pdf","catLabel":"PDF","desc":"Buka proteksi password dari dokumen PDF."},{"id":"jt-repair-pdf","name":"Repair PDF","cat":"pdf","catLabel":"PDF","desc":"Pulihkan & perbaiki file PDF yang rusak."},{"id":"jt-pdf-word","name":"PDF to Word","cat":"pdf","catLabel":"PDF","desc":"Konversi PDF menjadi Word (.docx)."},{"id":"jt-word-pdf","name":"Word to PDF","cat":"pdf","catLabel":"PDF","desc":"Konversi Word (.doc/.docx) menjadi PDF."},{"id":"jt-pdf-excel","name":"PDF to Excel","cat":"pdf","catLabel":"PDF","desc":"Konversi tabel PDF menjadi Excel (.xlsx)."},{"id":"jt-excel-pdf","name":"Excel to PDF","cat":"pdf","catLabel":"PDF","desc":"Konversi Excel (.xls/.xlsx) menjadi PDF."},{"id":"jt-pdf-ppt","name":"PDF to PowerPoint","cat":"pdf","catLabel":"PDF","desc":"Konversi PDF menjadi PowerPoint (.pptx)."},{"id":"jt-ppt-pdf","name":"PowerPoint to PDF","cat":"pdf","catLabel":"PDF","desc":"Konversi PowerPoint (.ppt/.pptx) ke PDF."},{"id":"jt-pdf-jpg","name":"PDF to JPG","cat":"pdf","catLabel":"PDF","desc":"Konversi halaman PDF menjadi gambar JPG."},{"id":"jt-jpg-pdf","name":"JPG to PDF","cat":"pdf","catLabel":"PDF","desc":"Ubah gambar JPG/PNG/WEBP menjadi PDF."},{"id":"jt-pdf-pdfa","name":"PDF to PDF/A","cat":"pdf","catLabel":"PDF","desc":"Konversi PDF ke format arsip ISO PDF/A."},{"id":"jt-audioedit","name":"Edit Audio (FFmpeg)","cat":"audio","catLabel":"Audio & AI","desc":"Convert, trim, speed, pitch, bass, denoise, reverse audio."},{"id":"jt-tts","name":"Text to Speech","cat":"audio","catLabel":"Audio & AI","desc":"Ubah teks menjadi suara otomatis."},{"id":"jt-transcribe","name":"Audio Transcribe (STT)","cat":"audio","catLabel":"Audio & AI","desc":"Ubah rekaman MP3/WAV menjadi teks otomatis."},{"id":"jt-whatmusic","name":"WhatMusic (Cari Lagu)","cat":"audio","catLabel":"Audio & AI","desc":"Kenali judul lagu & lirik dari potongan audio."},{"id":"jt-ytsummary","name":"YouTube Summary AI","cat":"audio","catLabel":"Audio & AI","desc":"Ringkasan AI atau transkrip video YouTube."},{"id":"jt-ocr","name":"OCR (Gambar ke Teks)","cat":"audio","catLabel":"Audio & AI","desc":"Ekstrak teks dari foto/gambar otomatis."},{"id":"jt-facedetect","name":"Deteksi Umur & Gender","cat":"audio","catLabel":"Audio & AI","desc":"Deteksi perkiraan umur dan gender dari foto wajah."},{"id":"jt-exif","name":"EXIF Metadata Reader","cat":"audio","catLabel":"Audio & AI","desc":"Baca metadata kamera, GPS & info file gambar."},{"id":"jt-hd2","name":"HD PicsArt V2","cat":"gambar","catLabel":"Gambar & AI","desc":"Perjernih foto menjadi ultra HD (AI PicsArt)."},{"id":"jt-hd3","name":"HD Multi Engine V3","cat":"gambar","catLabel":"Gambar & AI","desc":"AI Super HD Upscaler v3 multi engine."},{"id":"jt-qrread","name":"Baca / Scan QR Code","cat":"utilitas","catLabel":"Utilitas","desc":"Pindai isi teks/link dari gambar QR Code."},{"id":"jt-cekresi","name":"Cek Resi Paket","cat":"cek","catLabel":"Cek & Info","desc":"Lacak resi J&T, JNE, SPX, SiCepat, AnterAja, POS, TIKI, dll."},{"id":"jt-cekaxis","name":"Cek Nomor Axis / XL","cat":"cek","catLabel":"Cek & Info","desc":"Cek status paket & masa aktif nomor Axis/XL."},{"id":"jt-cektri","name":"Cek Nomor Kartu Tri","cat":"cek","catLabel":"Cek & Info","desc":"Cek status nomor kartu SIM 3 (Tri)."},{"id":"jt-urlscan","name":"URL Security Scan","cat":"cek","catLabel":"Cek & Info","desc":"Pindai keamanan & info analitik sebuah URL."},{"id":"jt-cekaislop","name":"Cek AI Slop Website","cat":"cek","catLabel":"Cek & Info","desc":"Deteksi indikasi konten AI & skor keaslian website."},{"id":"jt-google","name":"Google Search + AI","cat":"cek","catLabel":"Cek & Info","desc":"Cari web, gambar & AI Overview."},{"id":"jt-genius","name":"Cari Lirik (Genius)","cat":"cek","catLabel":"Cek & Info","desc":"Cari lirik lagu lengkap via Genius."},{"id":"jt-tempmail","name":"Temp Mail","cat":"cek","catLabel":"Cek & Info","desc":"Buat email sementara & cek inbox."},{"id":"jt-receivesms","name":"Receive SMS (OTP)","cat":"cek","catLabel":"Cek & Info","desc":"Nomor virtual sementara untuk terima SMS OTP."},{"id":"jt-web2apk","name":"Web to APK","cat":"utilitas","catLabel":"Utilitas","desc":"Ubah link website menjadi APK Android."},{"id":"jt-web2apk-v2","name":"Web to APK V2","cat":"utilitas","catLabel":"Utilitas","desc":"Pembuat APK Android versi cepat."},{"id":"jt-web2apk-dl","name":"Cek / Download Build APK","cat":"utilitas","catLabel":"Utilitas","desc":"Cek status & download APK dari Build ID."},{"id":"jt-luac","name":"Lua Compiler / Decompile","cat":"utilitas","catLabel":"Utilitas","desc":"Compile atau decompile source code Lua."},{"id":"prem-cf-session","name":"CF Session Bypass","cat":"premium","catLabel":"Premium","desc":"Bypass Cloudflare WAF IUAM untuk dapat cookies & headers valid."},{"id":"prem-cf-source","name":"CF Source HTML","cat":"premium","catLabel":"Premium","desc":"Bypass Cloudflare dan ambil source code HTML utuh."},{"id":"prem-cf-stats","name":"CF Engine Stats","cat":"premium","catLabel":"Premium","desc":"Cek kondisi real-time engine Cloudflare Bypass."},{"id":"prem-cf-ts-fast","name":"CF Turnstile Fast","cat":"premium","catLabel":"Premium","desc":"Bypass Cloudflare Turnstile mode cepat."},{"id":"prem-cf-ts-full","name":"CF Turnstile Full","cat":"premium","catLabel":"Premium","desc":"Bypass Cloudflare Turnstile (Full Browser Render)."},{"id":"prem-cfturnstile","name":"Turnstile Solver","cat":"premium","catLabel":"Premium","desc":"Solve Cloudflare Turnstile mode min / max."},{"id":"prem-cfwaf","name":"CF WAF Challenge","cat":"premium","catLabel":"Premium","desc":"Bypass tantangan Cloudflare WAF / Captcha."},{"id":"prem-sitekey","name":"Extract Sitekey","cat":"premium","catLabel":"Premium","desc":"Ambil Sitekey Cloudflare / Turnstile / reCaptcha dari URL."},{"id":"prem-swhd","name":"Status WA HD (SWHD)","cat":"premium","catLabel":"Premium","desc":"Tingkatkan video jadi kualitas HD Status WhatsApp."},{"id":"prem-webbuilder","name":"Web Builder Source","cat":"premium","catLabel":"Premium","desc":"Generate source code website (Portfolio / Downloader) 5 tema."},{"id":"ai-aichat","name":"AI Chat","cat":"ai","catLabel":"AI","desc":"Obrolan AI serbaguna dengan pilihan model & sesi."},{"id":"ai-aiw3","name":"AI W3","cat":"ai","catLabel":"AI","desc":"Asisten AI W3 cepat untuk tanya jawab."},{"id":"ai-artikel","name":"Generator Artikel AI","cat":"ai","catLabel":"AI","desc":"Buat artikel otomatis berdasarkan topik & bahasa."},{"id":"ai-beautyplus","name":"BeautyPlus AI Foto","cat":"ai","catLabel":"AI","desc":"Percantik & edit gaya foto otomatis dengan AI."},{"id":"ai-beautyplus-vid","name":"BeautyPlus AI Video","cat":"ai","catLabel":"AI","desc":"Tingkatkan & percantik kualitas video dengan AI."},{"id":"ai-chatai","name":"Chat AI Simple","cat":"ai","catLabel":"AI","desc":"Chat AI ringan & cepat tanpa ribet."},{"id":"ai-chatcompletion","name":"Chat Completion","cat":"ai","catLabel":"AI","desc":"Completion AI dengan role sistem & pilihan model."},{"id":"ai-chatvision","name":"Chat Vision AI","cat":"ai","catLabel":"AI","desc":"Tanya jawab AI berbasis prompt & model vision."},{"id":"ai-chatvision-v2","name":"Chat Vision V2","cat":"ai","catLabel":"AI","desc":"Analisis gambar dengan AI Vision V2."},{"id":"ai-chatx","name":"ChatX AI","cat":"ai","catLabel":"AI","desc":"Model chat AI alternatif ChatX."},{"id":"ai-colorize","name":"Colorize Foto B&W","cat":"ai","catLabel":"AI","desc":"Warnai foto hitam-putih jadi berwarna otomatis."},{"id":"ai-contentdetect","name":"Deteksi Konten AI","cat":"ai","catLabel":"AI","desc":"Cek apakah teks/konten dibuat oleh AI."},{"id":"ai-copilot","name":"Copilot AI","cat":"ai","catLabel":"AI","desc":"Tanya jawab cepat dengan AI Copilot."},{"id":"ai-deepseek","name":"DeepSeek AI","cat":"ai","catLabel":"AI","desc":"Obrolan DeepSeek AI dengan mode thinking & search."},{"id":"ai-editimage","name":"Edit Gambar AI","cat":"ai","catLabel":"AI","desc":"Edit gambar sesuai instruksi prompt AI."},{"id":"ai-editimagev5","name":"Edit Gambar AI V5","cat":"ai","catLabel":"AI","desc":"Edit foto dengan prompt AI versi V5."},{"id":"ai-enlarger","name":"Image Enlarger AI","cat":"ai","catLabel":"AI","desc":"Perbesar resolusi foto tanpa pecah."},{"id":"ai-faceswap","name":"Face Swap AI","cat":"ai","catLabel":"AI","desc":"Tukar wajah dari foto sumber ke foto target."},{"id":"ai-gemini","name":"Gemini AI Chat","cat":"ai","catLabel":"AI","desc":"Tanya jawab dengan model Gemini AI."},{"id":"ai-glm","name":"GLM AI","cat":"ai","catLabel":"AI","desc":"Asisten chat GLM AI dengan dukungan sesi."},{"id":"ai-grok","name":"Grok AI","cat":"ai","catLabel":"AI","desc":"Obrolan santai & cepat dengan Grok AI."},{"id":"ai-hdvideo","name":"HD Video Enhancer","cat":"ai","catLabel":"AI","desc":"Tingkatkan ketajaman & resolusi video."},{"id":"ai-iloveimg","name":"iLoveIMG Upscale","cat":"ai","catLabel":"AI","desc":"Perbesar gambar otomatis via engine iLoveIMG."},{"id":"ai-imgtoprompt","name":"Image to Prompt","cat":"ai","catLabel":"AI","desc":"Ubah gambar menjadi prompt deskripsi AI."},{"id":"ai-manus","name":"Manus AI","cat":"ai","catLabel":"AI","desc":"Asisten AI tugas & riset Manus."},{"id":"ai-mateai","name":"Mate AI Character","cat":"ai","catLabel":"AI","desc":"Chat karakter & roleplay dengan Mate AI."},{"id":"ai-pixa-rmbg","name":"Pixa RemoveBG","cat":"ai","catLabel":"AI","desc":"Hapus background gambar cepat via Pixa AI."},{"id":"ai-recolor","name":"Recolor Foto AI","cat":"ai","catLabel":"AI","desc":"Pewarnaan ulang foto otomatis dengan AI."},{"id":"ai-remotion","name":"Remotion Prompt","cat":"ai","catLabel":"AI","desc":"Cari atau buat prompt video Remotion."},{"id":"ai-removal","name":"Removal BG AI","cat":"ai","catLabel":"AI","desc":"Hapus latar belakang objek atau foto."},{"id":"ai-sakana","name":"Sakana AI","cat":"ai","catLabel":"AI","desc":"Model chat kreatif Sakana AI."},{"id":"ai-sharpify","name":"Sharpify AI","cat":"ai","catLabel":"AI","desc":"Pertajam detail gambar buram dengan AI."},{"id":"ai-t2m-create","name":"Text to Music (Buat)","cat":"ai","catLabel":"AI","desc":"Buat lagu/musik AI dari deskripsi teks."},{"id":"ai-t2m-get","name":"Text to Music (Cek)","cat":"ai","catLabel":"AI","desc":"Cek hasil lagu AI berdasarkan Task ID."},{"id":"ai-tts","name":"Text to Speech AI","cat":"ai","catLabel":"AI","desc":"Ubah teks menjadi suara AI natural."},{"id":"ai-textreplace","name":"Ganti Teks di Gambar","cat":"ai","catLabel":"AI","desc":"Ganti teks di dalam foto secara otomatis dengan AI."},{"id":"ai-toghibli","name":"Foto to Ghibli AI","cat":"ai","catLabel":"AI","desc":"Ubah foto biasa jadi ilustrasi gaya anime Ghibli."},{"id":"ai-turnitin","name":"Cek Plagiarisme / Turnitin","cat":"ai","catLabel":"AI","desc":"Analisis skor kemiripan & kualitas teks."},{"id":"ai-txt2img","name":"Text to Image AI","cat":"ai","catLabel":"AI","desc":"Buat gambar AI dari teks prompt."},{"id":"ai-txt2imgv2","name":"Text to Image V2","cat":"ai","catLabel":"AI","desc":"Generate gambar AI dengan pilihan gaya & rasio."},{"id":"ai-txt2video","name":"Text to Video AI","cat":"ai","catLabel":"AI","desc":"Generate video AI pendek dari teks prompt."},{"id":"ai-unblur","name":"Unblur Foto AI","cat":"ai","catLabel":"AI","desc":"Hilangkan efek buram / gerak pada foto."},{"id":"ai-unlimited","name":"Unlimited AI Chat","cat":"ai","catLabel":"AI","desc":"Obrolan AI tanpa batas panjang prompt."},{"id":"ai-unwm","name":"Remove Watermark AI","cat":"ai","catLabel":"AI","desc":"Hapus watermark dari foto otomatis."},{"id":"ai-videnhance","name":"Video Enhancer AI","cat":"ai","catLabel":"AI","desc":"Tingkatkan resolusi & kualitas video AI."},{"id":"ai-wink","name":"Wink Video AI","cat":"ai","catLabel":"AI","desc":"Perbaiki & HD-kan video dengan Wink AI."},{"id":"ai-zai","name":"Z-AI Completion","cat":"ai","catLabel":"AI","desc":"Chat AI dengan dukungan role & model kustom."},{"id":"prem-ai-agent","name":"AI Agent","cat":"ai","catLabel":"AI • Premium","desc":"Asisten AI Agent pintar dengan sesi & model pilihan."},{"id":"prem-ai-editv3","name":"Edit Gambar AI V3","cat":"ai","catLabel":"AI • Premium","desc":"Edit foto presisi tinggi dengan AI V3."},{"id":"prem-ai-editv4","name":"Edit Gambar AI V4","cat":"ai","catLabel":"AI • Premium","desc":"Edit gambar AI V4 multi-model."},{"id":"prem-ai-fixcode","name":"AI Fix Code","cat":"ai","catLabel":"AI • Premium","desc":"Perbaiki bug & rapikan kode otomatis."},{"id":"prem-ai-genmusic","name":"Gen Music AI","cat":"ai","catLabel":"AI • Premium","desc":"Generate lagu/musik AI lengkap dengan gaya & judul."},{"id":"prem-ai-livephoto","name":"Live Photo AI","cat":"ai","catLabel":"AI • Premium","desc":"Hidupkan foto statis jadi video bergerak."},{"id":"prem-ai-sora2","name":"Sora2 Video AI","cat":"ai","catLabel":"AI • Premium","desc":"Generate video sinematik dengan Sora2."},{"id":"prem-ai-tocartoon","name":"Foto to Cartoon AI","cat":"ai","catLabel":"AI • Premium","desc":"Ubah foto wajah jadi kartun dengan pilihan gaya."},{"id":"prem-ai-t2v-v2","name":"Text to Video V2","cat":"ai","catLabel":"AI • Premium","desc":"Generate video AI dengan rasio & suara AI."},{"id":"prem-ai-t2v-v3","name":"Text to Video V3","cat":"ai","catLabel":"AI • Premium","desc":"Generate video AI generasi V3."},{"id":"prem-ai-vc","name":"Voice Clone (Buat)","cat":"ai","catLabel":"AI • Premium","desc":"Proses voice clone dari Voice ID & sampel audio."},{"id":"prem-ai-vc-get","name":"Voice Clone (Cek)","cat":"ai","catLabel":"AI • Premium","desc":"Cek status & hasil task Voice Clone."},{"id":"prem-ai-vc-list","name":"Voice Clone (Daftar)","cat":"ai","catLabel":"AI • Premium","desc":"Lihat daftar hasil Voice Clone."},{"id":"prem-ai-voice-list","name":"Daftar Voice AI","cat":"ai","catLabel":"AI • Premium","desc":"Cari daftar suara AI yang tersedia."},{"id":"prem-ai-voice","name":"Voice TTS Premium","cat":"ai","catLabel":"AI • Premium","desc":"Konversi teks jadi suara dengan voice pilihan."},{"id":"prem-ai-voiceclone","name":"Voice Clone All-in-One","cat":"ai","catLabel":"AI • Premium","desc":"Menu lengkap voice clone (aksi, daftar, audio)."},{"id":"dl-aio","name":"All-in-One Downloader","cat":"downloader","catLabel":"Downloader","desc":"Download video/media dari berbagai platform sekaligus."},{"id":"dl-aiov2","name":"AIO Downloader V2","cat":"downloader","catLabel":"Downloader","desc":"Downloader multi-platform versi 2."},{"id":"dl-applemusic","name":"Apple Music DL","cat":"downloader","catLabel":"Downloader","desc":"Download lagu dari link Apple Music."},{"id":"dl-capcut","name":"CapCut Downloader","cat":"downloader","catLabel":"Downloader","desc":"Download video template CapCut tanpa watermark."},{"id":"dl-cnvmp3","name":"CNV MP3/MP4","cat":"downloader","catLabel":"Downloader","desc":"Konversi & download YouTube ke MP3 atau MP4."},{"id":"dl-curseforge","name":"CurseForge DL","cat":"downloader","catLabel":"Downloader","desc":"Cari & download mod/addon dari CurseForge."},{"id":"dl-douyin","name":"Douyin Downloader","cat":"downloader","catLabel":"Downloader","desc":"Download video Douyin tanpa watermark."},{"id":"dl-facebook","name":"Facebook Downloader","cat":"downloader","catLabel":"Downloader","desc":"Download video / Reels Facebook HD."},{"id":"dl-fastdl","name":"FastDL Instagram","cat":"downloader","catLabel":"Downloader","desc":"Download cepat Reels, post & story IG."},{"id":"dl-instagram","name":"Instagram Downloader","cat":"downloader","catLabel":"Downloader","desc":"Download foto, video & Reels Instagram."},{"id":"dl-instagram-v2","name":"Instagram DL V2","cat":"downloader","catLabel":"Downloader","desc":"Downloader Instagram versi 2 dengan opsi aksi."},{"id":"dl-mediafire","name":"MediaFire DL","cat":"downloader","catLabel":"Downloader","desc":"Ambil link download langsung dari MediaFire."},{"id":"dl-mediafiredl","name":"MediaFire DL V2","cat":"downloader","catLabel":"Downloader","desc":"Alternatif extractor file MediaFire."},{"id":"dl-mp4upload","name":"MP4Upload DL","cat":"downloader","catLabel":"Downloader","desc":"Ambil direct link video dari MP4Upload."},{"id":"dl-npm","name":"NPM Package DL","cat":"downloader","catLabel":"Downloader","desc":"Ambil file tarball/info paket NPM."},{"id":"dl-pin","name":"Pinterest DL","cat":"downloader","catLabel":"Downloader","desc":"Download gambar atau video dari Pinterest."},{"id":"dl-pin-dl","name":"Pinterest DL V2","cat":"downloader","catLabel":"Downloader","desc":"Alternatif downloader foto/video Pinterest."},{"id":"dl-pinvid","name":"Pinterest Video Search","cat":"downloader","catLabel":"Downloader","desc":"Cari & download video dari Pinterest."},{"id":"dl-pixiv","name":"Pixiv Downloader","cat":"downloader","catLabel":"Downloader","desc":"Download ilustrasi & karya dari Pixiv."},{"id":"dl-play","name":"Play / Cari Lagu","cat":"downloader","catLabel":"Downloader","desc":"Cari & download lagu langsung dari judul."},{"id":"dl-rednote","name":"RedNote (Xiaohongshu)","cat":"downloader","catLabel":"Downloader","desc":"Download video & gambar RedNote tanpa watermark."},{"id":"dl-reelsvideo","name":"ReelsVideo IG","cat":"downloader","catLabel":"Downloader","desc":"Download video Reels Instagram HD."},{"id":"dl-savefromins","name":"SaveFrom IG","cat":"downloader","catLabel":"Downloader","desc":"Download media Instagram via SaveFrom."},{"id":"dl-savett","name":"SaveTT TikTok","cat":"downloader","catLabel":"Downloader","desc":"Download video TikTok HD tanpa watermark."},{"id":"dl-savetube","name":"SaveTube YouTube","cat":"downloader","catLabel":"Downloader","desc":"Download video & audio YouTube via SaveTube."},{"id":"dl-sfile","name":"Sfile.mobi DL","cat":"downloader","catLabel":"Downloader","desc":"Ambil link download langsung dari Sfile.mobi."},{"id":"dl-snackvideo","name":"SnackVideo DL","cat":"downloader","catLabel":"Downloader","desc":"Download video SnackVideo tanpa watermark."},{"id":"dl-soundcloud","name":"SoundCloud DL","cat":"downloader","catLabel":"Downloader","desc":"Download audio/track dari SoundCloud."},{"id":"dl-spotidl","name":"SpotiDownloader","cat":"downloader","catLabel":"Downloader","desc":"Download lagu/playlist Spotify ke MP3."},{"id":"dl-spotify","name":"Spotify Downloader","cat":"downloader","catLabel":"Downloader","desc":"Download lagu dari link Spotify."},{"id":"dl-spotifyv2","name":"Spotify DL V2","cat":"downloader","catLabel":"Downloader","desc":"Downloader Spotify alternatif V2."},{"id":"dl-spotifyv3","name":"Spotify DL & Search V3","cat":"downloader","catLabel":"Downloader","desc":"Cari judul lagu atau tempel link Spotify."},{"id":"dl-spotmate","name":"SpotMate DL","cat":"downloader","catLabel":"Downloader","desc":"Download track Spotify via SpotMate."},{"id":"dl-sssthreads","name":"SSSThreads DL","cat":"downloader","catLabel":"Downloader","desc":"Download foto/video dari Threads."},{"id":"dl-ssstweet","name":"SSSTweet (X) DL","cat":"downloader","catLabel":"Downloader","desc":"Download video dari Twitter / X."},{"id":"dl-ssyt","name":"SSYouTube DL","cat":"downloader","catLabel":"Downloader","desc":"Download video YouTube dengan pilihan resolusi."},{"id":"dl-starmax","name":"StarmaxFilm DL","cat":"downloader","catLabel":"Downloader","desc":"Ambil link download video StarmaxFilm."},{"id":"dl-stickertele","name":"Sticker Telegram DL","cat":"downloader","catLabel":"Downloader","desc":"Download pack stiker dari link Telegram."},{"id":"dl-terabox","name":"Terabox DL","cat":"downloader","catLabel":"Downloader","desc":"Download file/video dari link Terabox."},{"id":"dl-terabox-dl","name":"Terabox DL V2","cat":"downloader","catLabel":"Downloader","desc":"Alternatif extractor file Terabox."},{"id":"dl-threads","name":"Threads Downloader","cat":"downloader","catLabel":"Downloader","desc":"Download media dari postingan Threads."},{"id":"dl-threadsv2","name":"Threads DL V2","cat":"downloader","catLabel":"Downloader","desc":"Downloader Threads alternatif V2."},{"id":"dl-tiktok","name":"TikTok Downloader","cat":"downloader","catLabel":"Downloader","desc":"Download video & audio TikTok tanpa watermark."},{"id":"dl-ttstiker","name":"TikTok Stiker DL","cat":"downloader","catLabel":"Downloader","desc":"Download stiker dari komentar/video TikTok."},{"id":"dl-vidssave","name":"VidsSave DL","cat":"downloader","catLabel":"Downloader","desc":"Download video multi-situs via VidsSave."},{"id":"dl-x","name":"X / Twitter DL","cat":"downloader","catLabel":"Downloader","desc":"Download video & GIF dari X (Twitter)."},{"id":"dl-y2mate","name":"Y2Mate YouTube","cat":"downloader","catLabel":"Downloader","desc":"Download YouTube MP3 / MP4 via Y2Mate."},{"id":"dl-youtube","name":"YouTube Downloader","cat":"downloader","catLabel":"Downloader","desc":"Download video atau audio YouTube."},{"id":"dl-ytmp3","name":"YouTube to MP3","cat":"downloader","catLabel":"Downloader","desc":"Konversi video YouTube ke audio MP3."},{"id":"dl-ytmp3v2","name":"YT MP3 V2","cat":"downloader","catLabel":"Downloader","desc":"Download audio YouTube MP3 versi 2."},{"id":"dl-ytmp4","name":"YouTube to MP4","cat":"downloader","catLabel":"Downloader","desc":"Download video YouTube MP4 dengan pilihan kualitas."},{"id":"dl-ytmp4is","name":"YT MP4 Instant","cat":"downloader","catLabel":"Downloader","desc":"Download video YouTube cepat dengan pilihan format."},{"id":"dl-ytmp4v2","name":"YT MP4 V2","cat":"downloader","catLabel":"Downloader","desc":"Alternatif downloader video YouTube MP4."},{"id":"toqr","name":"To QR Code","cat":"utilitas","catLabel":"Utilitas","desc":"Ubah URL atau link gambar menjadi QR Code instan."},{"id":"ampreset","name":"AM Preset TikTok","cat":"utilitas","catLabel":"Utilitas","desc":"Ambil URL preset Alight Motion dari link TikTok."},{"id":"chords","name":"Chords Search","cat":"utilitas","catLabel":"Utilitas","desc":"Cari chord / kunci gitar lagu berdasarkan judul."},{"id":"chordsdetail","name":"Chords Detail","cat":"utilitas","catLabel":"Utilitas","desc":"Ambil lirik & chord lengkap dari URL tab hasil search."}];

let cacheTools = null;
let cacheAt = 0;

export function parseZamTools(js) {
  const src = String(js || '');
  const start = src.indexOf('const ZAM_TOOLS = [');
  if (start < 0) return [];
  const end = src.indexOf('\n];', start);
  const body = src.slice(start, end < 0 ? undefined : end);
  const out = [];
  for (const line of body.split('\n')) {
    if (!/^\s*\{\s*id:/.test(line)) continue;
    const pick = (key) => {
      const m = new RegExp('\\b' + key + ":\\s*'((?:[^'\\\\]|\\\\.)*)'").exec(line);
      return m ? m[1].replace(/\\(.)/g, '$1') : '';
    };
    const t = { id: pick('id'), name: pick('name'), cat: pick('cat'), catLabel: pick('catLabel'), desc: pick('desc') };
    if (t.id && t.name && t.cat) out.push(t);
  }
  return out;
}

export async function getTools() {
  const now = Date.now();
  if (cacheTools && now - cacheAt < CACHE_MS) return cacheTools;
  try {
    const res = await fetch(SCRIPT_URL + '?t=' + now, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const tools = parseZamTools(await res.text());
    if (tools.length < 100) throw new Error('daftar tools tidak terbaca');
    cacheTools = tools;
    cacheAt = now;
    return tools;
  } catch (e) {
    if (!cacheTools) cacheTools = FALLBACK_TOOLS;
    cacheAt = now - CACHE_MS + FAIL_CACHE_MS;
    return cacheTools;
  }
}

function countByCat(tools) {
  const c = {};
  for (const t of tools) c[t.cat] = (c[t.cat] || 0) + 1;
  return c;
}

export function fmtMenu(tools) {
  const counts = countByCat(tools);
  const lines = [
    '📋 MENU TOOLS — bypasszam.web.id',
    'Total ' + tools.length + ' tools siap pakai',
    '',
    'KATEGORI',
  ];
  for (const [key, label] of CATS) {
    if (!counts[key]) continue;
    lines.push('• ' + label + ' (' + counts[key] + ') → .' + CMD_BY_CAT[key]);
  }
  lines.push(
    '',
    'CARA PAKAI',
    '.maker → daftar tools Maker',
    '.maker 1 → detail tool nomor 1',
    '.maker brat → cari tool Maker',
    '.ai / .downloader / .stalker / .pdf / .ss → daftar per kategori',
    '.all → semua ' + tools.length + ' tools',
    '.cari kata → cari tool',
  );
  return lines.join('\n');
}

export function fmtList(tools, cat, arg) {
  const list = tools.filter((t) => t.cat === cat);
  if (!list.length) return '';
  const cmd = CMD_BY_CAT[cat] || cat;
  const label = list[0].catLabel || cat;
  if (arg) {
    const q = arg.toLowerCase();
    let idx = /^\d+$/.test(q) ? Number(q) - 1 : -1;
    let found = idx >= 0 && idx < list.length ? list[idx] : null;
    if (!found) {
      idx = list.findIndex((t) => t.name.toLowerCase().includes(q) || t.id.toLowerCase().includes(q));
      if (idx >= 0) found = list[idx];
    }
    if (!found) {
      return '❌ Tool "' + arg + '" tidak ada di kategori ' + label + '.\nKetik .' + cmd + ' untuk lihat daftar.';
    }
    const lines = [
      '🔧 ' + (idx + 1) + '. ' + found.name,
      'Kategori: ' + (found.catLabel || label),
    ];
    if (found.desc) lines.push('', found.desc);
    lines.push('', 'Pakai tool ini di ' + SITE + ' → Menu Tools.');
    return lines.join('\n');
  }
  const lines = ['🔧 TOOLS ' + String(label).toUpperCase() + ' — ' + list.length + ' tools', 'bypasszam.web.id', ''];
  list.forEach((t, i) => lines.push((i + 1) + '. ' + t.name));
  lines.push('', 'Detail: .' + cmd + ' <nomor> atau .' + cmd + ' <nama>');
  return lines.join('\n');
}

export function fmtAll(tools) {
  const counts = countByCat(tools);
  const lines = ['📋 SEMUA TOOLS — bypasszam.web.id (' + tools.length + ')'];
  for (const [key, label] of CATS) {
    const list = tools.filter((t) => t.cat === key);
    if (!list.length) continue;
    lines.push('', '— ' + label + ' (' + list.length + ') —');
    list.forEach((t, i) => lines.push((i + 1) + '. ' + t.name));
  }
  lines.push('', 'Detail: .<kategori> <nomor>, contoh .maker 1');
  return lines.join('\n');
}

export function fmtSearch(tools, q) {
  const key = q.toLowerCase();
  const hits = tools.filter(
    (t) =>
      t.name.toLowerCase().includes(key) ||
      t.desc.toLowerCase().includes(key) ||
      (t.catLabel || '').toLowerCase().includes(key),
  );
  if (!hits.length) return '❌ Tidak ada tool yang cocok dengan "' + q + '".';
  const show = hits.slice(0, 40);
  const lines = ['🔎 HASIL CARI "' + q + '" — ' + hits.length + ' tool', ''];
  show.forEach((t, i) => lines.push((i + 1) + '. ' + t.name + ' (' + t.catLabel + ')'));
  if (hits.length > show.length) lines.push('', '... dan ' + (hits.length - show.length) + ' tool lain.');
  lines.push('', 'Detail: .<kategori> <nama>, contoh .maker brat');
  return lines.join('\n');
}

// Balasan otomatis untuk pesan WhatsApp berawalan titik, mis. ".menu" atau ".maker".
// Mengembalikan teks balasan, atau '' bila pesan bukan perintah tools.
export async function waToolsReply(text) {
  const m = /^\s*[.!#/]([a-z0-9]+)(?:\s+([\s\S]*))?$/i.exec(String(text || ''));
  if (!m) return '';
  const cmd = m[1].toLowerCase();
  const arg = (m[2] || '').trim();
  if (['menu', 'help', 'start', 'tools', 'bantuan', 'p'].includes(cmd)) {
    const tools = await getTools();
    return fmtMenu(tools);
  }
  if (cmd === 'all' || cmd === 'semua') {
    const tools = await getTools();
    return fmtAll(tools);
  }
  if (cmd === 'cari' || cmd === 'search' || cmd === 't') {
    const tools = await getTools();
    if (!arg) return 'Format: .cari <kata>\nContoh: .cari brat';
    return fmtSearch(tools, arg);
  }
  const cat = ALIASES[cmd];
  if (cat) {
    const tools = await getTools();
    return fmtList(tools, cat, arg);
  }
  return '';
}
