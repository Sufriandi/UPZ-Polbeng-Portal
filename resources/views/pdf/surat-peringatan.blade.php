<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>{{ $judulSurat }} - {{ $student->nama }}</title>
    <style>
        @page {
            size: A4 portrait;
            margin: 12mm 18mm 12mm 18mm;
        }
        body {
            font-family: 'Times New Roman', Times, serif;
            font-size: 10.5pt;
            line-height: 1.35;
            color: #111111;
            margin: 0;
            padding: 0;
        }
        .meta-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
            font-size: 10pt;
        }
        .meta-table td {
            vertical-align: top;
            padding: 1px 0;
        }
        .title-block {
            text-align: center;
            margin: 10px 0 12px 0;
        }
        .title-text {
            font-size: 11.5pt;
            font-weight: bold;
            text-decoration: underline;
            text-transform: uppercase;
            margin: 0;
            color: {{ $spColor ?? '#111111' }};
        }
        .nomor-text {
            font-size: 9.5pt;
            margin-top: 2px;
        }
        .identitas-table {
            width: 100%;
            border-collapse: collapse;
            margin: 6px 0 8px 14px;
            font-size: 10pt;
        }
        .identitas-table td {
            vertical-align: top;
            padding: 1.5px 0;
        }
        .sanksi-box {
            border: 1.5px solid {{ $spColor ?? '#dc2626' }};
            background-color: #fef2f2;
            padding: 6px 10px;
            margin: 8px 0;
            border-radius: 4px;
            font-size: 9.5pt;
        }
        .ttd-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
            page-break-inside: avoid;
        }
        .ttd-table td {
            vertical-align: top;
            text-align: center;
            font-size: 10pt;
            line-height: 1.25;
        }
        .ttd-space {
            height: 52px;
        }
        .ttd-name {
            font-weight: bold;
            text-decoration: underline;
        }
    </style>
</head>
<body>
    @php
        $logoCandidates = [
            public_path('UPZ_polbeng_transparent.png'),
            public_path('UPZ_polbeng.webp'),
            base_path('../backend/public/UPZ_polbeng_transparent.png'),
            base_path('../backend/public/UPZ_polbeng.webp'),
        ];
        $kopLogoData = null;
        foreach ($logoCandidates as $candidatePath) {
            if (is_file($candidatePath)) {
                $ext = strtolower(pathinfo($candidatePath, PATHINFO_EXTENSION));
                $mime = $ext === 'webp' ? 'image/webp' : 'image/png';
                $kopLogoData = 'data:' . $mime . ';base64,' . base64_encode(file_get_contents($candidatePath));
                break;
            }
        }
    @endphp

    <table style="width: 100%; border-collapse: collapse; border: none; margin: 0;">
        <tr>
            <td style="width: 78px; border: none; padding: 0; vertical-align: middle; text-align: left;">
                @if($kopLogoData)
                    <img src="{{ $kopLogoData }}" alt="Logo UPZ Polbeng" style="width: 72px; height: auto; display: block;">
                @endif
            </td>
            <td style="border: none; padding: 0 8px; vertical-align: middle; text-align: center;">
                <div style="font-family: 'Times New Roman', Times, serif; font-size: 13.5pt; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; color: #065f46; line-height: 1.2; margin: 0;">
                    UNIT PENGUMPUL ZAKAT (UPZ)
                </div>
                <div style="font-family: 'Times New Roman', Times, serif; font-size: 15pt; font-weight: bold; text-transform: uppercase; letter-spacing: 0.9px; color: #000000; line-height: 1.25; margin: 2px 0 3px 0;">
                    POLITEKNIK NEGERI BENGKALIS
                </div>
                <div style="font-family: 'Times New Roman', Times, serif; font-size: 8.5pt; color: #1f2937; line-height: 1.3; margin: 0;">
                    Gedung Utama Polbeng, Jl. Bathin Alam, Sungai Alam, Bengkalis, Riau 28711<br>
                    Telepon: (+62766) 24566 | Website: upzpolbeng.org | Email: upz@polbeng.ac.id
                </div>
            </td>
            <td style="width: 78px; border: none; padding: 0;"></td>
        </tr>
    </table>
    <div style="width: 100%; margin-top: 6px; margin-bottom: 14px;">
        <div style="border-top: 2.5px solid #000000; margin-bottom: 2px;"></div>
        <div style="border-top: 0.8px solid #000000;"></div>
    </div>

    <table class="meta-table">
        <tr>
            <td style="width: 11%;">Nomor</td>
            <td style="width: 3%;">:</td>
            <td style="width: 46%;">{{ $nomorSurat }}</td>
            <td style="width: 40%; text-align: right;">Bengkalis, {{ $tanggalSurat }}</td>
        </tr>
        <tr>
            <td>Lampiran</td>
            <td>:</td>
            <td>1 Berkas (Rekapitulasi Daftar Hadir)</td>
            <td rowspan="3" style="vertical-align: top; text-align: right;">
                Kepada Yth.<br>
                <strong>{{ $student->nama }}</strong><br>
                Mahasiswa Penerima Beasiswa<br>
                di - Tempat
            </td>
        </tr>
        <tr>
            <td>Perihal</td>
            <td>:</td>
            <td><strong>{{ $perihal }}</strong></td>
        </tr>
    </table>

    <div class="title-block">
        <div class="title-text">{{ $judulSurat }}</div>
        <div class="nomor-text">Nomor: {{ $nomorSurat }}</div>
    </div>

    <p style="text-align: justify; margin: 0 0 6px 0;">
        Berdasarkan hasil pemantauan dan evaluasi daftar hadir kegiatan pembinaan wajib bagi penerima program <strong>{{ $programName ?? 'Beasiswa UPZ Politeknik Negeri Bengkalis' }}</strong> yang diselenggarakan oleh Unit Pengumpul Zakat (UPZ) Politeknik Negeri Bengkalis, dengan ini disampaikan kepada mahasiswa:
    </p>

    <table class="identitas-table">
        <tr>
            <td style="width: 25%;">Nama Lengkap</td>
            <td style="width: 3%;">:</td>
            <td style="width: 72%;"><strong>{{ $student->nama }}</strong></td>
        </tr>
        <tr>
            <td>NIM</td>
            <td>:</td>
            <td>{{ $student->profil?->nim ?? '-' }}</td>
        </tr>
        <tr>
            <td>Program Studi</td>
            <td>:</td>
            <td>{{ $student->profil?->program_studi ?? '-' }}</td>
        </tr>
        <tr>
            <td>Program Beasiswa</td>
            <td>:</td>
            <td>{{ $programName ?? '-' }}</td>
        </tr>
        <tr>
            <td>Total Agenda Wajib</td>
            <td>:</td>
            <td>{{ $totalMandatory }} Kegiatan Terjadwal</td>
        </tr>
        <tr>
            <td>Kehadiran Efektif</td>
            <td>:</td>
            <td>
                <strong>{{ $hadirCount }} Hadir</strong>,
                {{ $izinCount }} Izin,
                {{ $sakitCount }} Sakit,
                <strong style="color: #dc2626;">{{ $alfaCount }} Alfa</strong>
                (Tingkat Partisipasi: {{ $attendanceRate }}%)
            </td>
        </tr>
    </table>

    <p style="text-align: justify; margin: 6px 0;">
        Berdasarkan rekapitulasi daftar hadir resmi, Saudara/i dinyatakan telah melalaikan kewajiban mengikuti agenda pembinaan tanpa keterangan yang sah (Alfa) sebanyak <strong>{{ $alfaCount }} kali</strong>, yang telah melampaui batas toleransi kedisiplinan yang ditetapkan oleh Pengurus UPZ Politeknik Negeri Bengkalis.
    </p>

    <div class="sanksi-box">
        <strong>PEMBERITAHUAN KONSEKUENSI &amp; TINDAKAN:</strong>
        <p style="margin: 3px 0 0 0; text-align: justify; line-height: 1.3;">
            {{ $sanksiDesc }}
        </p>
    </div>

    <p style="text-align: justify; margin: 6px 0 0 0;">
        Demikian Surat Peringatan ini diterbitkan agar menjadi perhatian serius dan bahan evaluasi diri guna menjaga komitmen, tanggung jawab, serta integritas sebagai penerima program {{ $programName ?? 'beasiswa' }} yang dikelola oleh Unit Pengumpul Zakat (UPZ) Politeknik Negeri Bengkalis.
    </p>

    @if($spLevel === 'SP-3' && $chairman)
        <table class="ttd-table" style="margin-top: 16px;">
            <tr>
                <td style="width: 50%; vertical-align: bottom; padding-bottom: 2px;">&nbsp;</td>
                <td style="width: 50%; vertical-align: bottom; padding-bottom: 2px; font-size: 10pt;">
                    Bengkalis, {{ $tanggalSurat }}<br>
                    Mengetahui,
                </td>
            </tr>
            <tr>
                <td style="width: 50%; vertical-align: top; padding-top: 0;">
                    Koordinator Bidang Pembinaan &amp; Monitoring,
                </td>
                <td style="width: 50%; vertical-align: top; padding-top: 0;">
                    Ketua Unit Pengumpul Zakat (UPZ),
                </td>
            </tr>
            <tr>
                <td style="height: 55px;">&nbsp;</td>
                <td style="height: 55px;">&nbsp;</td>
            </tr>
            <tr>
                <td style="width: 50%; vertical-align: top;">
                    <div class="ttd-name">{{ $coordinator?->nama ?? '(Koordinator Pembinaan)' }}</div>
                    <div>NIP/NIK. {{ $coordinator?->nip ?: '-' }}</div>
                </td>
                <td style="width: 50%; vertical-align: top;">
                    <div class="ttd-name">{{ $chairman->nama }}</div>
                    <div>NIP/NIK. {{ $chairman->nip ?: '-' }}</div>
                </td>
            </tr>
        </table>
    @else
        <table class="ttd-table" style="margin-top: 15px;">
            <tr>
                <td style="width: 50%;"></td>
                <td style="width: 50%;">
                    Bengkalis, {{ $tanggalSurat }}<br>
                    Koordinator Bidang Pembinaan &amp; Monitoring,
                    <div class="ttd-space"></div>
                    <div class="ttd-name">{{ $coordinator?->nama ?? '(Koordinator Pembinaan)' }}</div>
                    <div>NIP/NIK. {{ $coordinator?->nip ?: '-' }}</div>
                </td>
            </tr>
        </table>
    @endif
</body>
</html>
