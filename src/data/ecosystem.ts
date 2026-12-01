import type { EcosystemPartnerInfo, PartnerRole } from '../types/dhid';

export const ECOSYSTEM_PARTNERS: EcosystemPartnerInfo[] = [
  {
    role: 'entrepreneur',
    title: 'Calon Entrepreneur / Brand Owner',
    shortTitle: 'Brand Owner',
    codePrefix: 'DHID-ENT',
    summary:
      'Luncurkan produk fisik maupun digital bermerek sendiri mulai MOQ 10–50 pcs dengan dukungan formulasi, pengurusan BPOM/HAKI, dan bank escrow terintegrasi.',
    keyBenefit: 'Hemat hingga 99% CapEx dibanding membangun fasilitas pabrik mandiri',
    verificationFocus: 'Profil Usaha, Kategori Produk & Estimasi Batch Awal',
    ctaLabel: 'Daftar sebagai Brand Owner',
  },
  {
    role: 'factory',
    title: 'Pemilik Micro-Factory UMKM',
    shortTitle: 'Micro-Factory',
    codePrefix: 'DHID-FAC',
    summary:
      'Terima order produksi terkurasi (OEM/ODM) yang sesuai kapasitas lini mesin Anda dengan pembayaran bertahap yang dijamin oleh sistem rekening bersama bank.',
    keyBenefit: 'Utilisasi lini produksi lebih stabil tanpa biaya akuisisi klien',
    verificationFocus: 'Sertifikasi Produksi (CPKB/GMP/ISO) & Kapasitas Harian',
    ctaLabel: 'Daftar sebagai Micro-Factory',
  },
  {
    role: 'warehouse',
    title: 'Pemilik Gudang & Lahan Hub',
    shortTitle: 'Gudang Hub',
    codePrefix: 'DHID-WHS',
    summary:
      'Monetisasi ruang penyimpanan idle menjadi simpul fulfillment regional berstandar WMS dengan pencatatan stok masuk-keluar otomatis dan kontrak sewa transparan.',
    keyBenefit: 'Okupansi rak gudang optimal dengan manajemen inventori digital',
    verificationFocus: 'Luas Lahan, Zona Suhu (Ambient/Cold) & Lokasi Strategis',
    ctaLabel: 'Daftar sebagai Pemilik Gudang',
  },
  {
    role: 'logistics',
    title: 'Mitra Logistik & Freight Forwarder',
    shortTitle: 'Mitra Logistik',
    codePrefix: 'DHID-LOG',
    summary:
      'Kelola konsolidasi muatan antar-pabrik, pengantaran last-mile domestik, hingga pengiriman ekspor lintas negara melalui satu manifest terpadu.',
    keyBenefit: 'Jadwal rute terjadwal dengan konsolidasi muatan penuh',
    verificationFocus: 'Armada Operasional, Izin Angkutan & Cakupan Rute',
    ctaLabel: 'Daftar sebagai Mitra Logistik',
  },
  {
    role: 'legal',
    title: 'Konsultan Legalitas & Notaris',
    shortTitle: 'Legal & Notaris',
    codePrefix: 'DHID-LGL',
    summary:
      'Tangani pengajuan pendirian PT, NIB, merek dagang HAKI, sertifikasi Halal, dan registrasi BPOM secara terstruktur dalam antrean kerja digital.',
    keyBenefit: 'Alur dokumen terstandar dengan kepastian termin pencairan jasa',
    verificationFocus: 'Nomor SK Kemenkumham / Lisensi Praktik & Spesialisasi',
    ctaLabel: 'Daftar sebagai Konsultan Legal',
  },
  {
    role: 'investor',
    title: 'Investor / Mitra Perbankan',
    shortTitle: 'Investor & Bank',
    codePrefix: 'DHID-INV',
    summary:
      'Salurkan pembiayaan rantai pasok berbasis Purchase Order (PO) terverifikasi dengan kontrol penuh atas aliran dana melalui mekanisme bank escrow.',
    keyBenefit: 'Pembiayaan teragunkan kontrak produksi nyata & teraudit',
    verificationFocus: 'Profil Institusi Keuangan / Mandat Pembiayaan Rantai Pasok',
    ctaLabel: 'Daftar sebagai Mitra Pembiayaan',
  },
];

export const PARTNER_MAP: Record<PartnerRole, EcosystemPartnerInfo> = ECOSYSTEM_PARTNERS.reduce(
  (acc, item) => {
    acc[item.role] = item;
    return acc;
  },
  {} as Record<PartnerRole, EcosystemPartnerInfo>
);
