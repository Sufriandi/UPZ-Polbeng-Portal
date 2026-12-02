<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Atur Ulang Kata Sandi - Portal UPZ Polbeng</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
                    <tr>
                        <td style="background-color:#1a5c3e;padding:28px 32px;text-align:left;">
                            <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:rgba(255,255,255,0.75);">
                                Portal Mahasiswa UPZ Polbeng
                            </p>
                            <h1 style="margin:0;font-size:20px;font-weight:800;color:#ffffff;line-height:1.3;">
                                Permintaan Atur Ulang Kata Sandi
                            </h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:28px 32px;">
                            <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
                                Assalamu'alaikum warahmatullahi wabarakatuh, <strong>{{ $nama }}</strong>.
                            </p>
                            <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                                Kami menerima permintaan untuk mengatur ulang kata sandi akun Anda pada <strong>Portal UPZ Politeknik Negeri Bengkalis</strong>. Silakan tekan tombol di bawah ini untuk membuat kata sandi baru.
                            </p>

                            <table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0;">
                                <tr>
                                    <td align="center" style="border-radius:12px;background-color:#1a5c3e;">
                                        <a href="{{ $resetUrl }}" style="display:inline-block;padding:13px 26px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;">
                                            Atur Ulang Kata Sandi
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#64748b;">
                                Tautan ini hanya berlaku selama <strong>30 menit</strong> sejak email ini dikirimkan dan hanya dapat digunakan satu kali. Jika Anda tidak merasa meminta pengaturan ulang kata sandi, Anda dapat mengabaikan email ini dengan aman.
                            </p>

                            <div style="margin-top:20px;padding:14px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
                                <p style="margin:0 0 6px;font-size:12px;font-weight:600;color:#475569;">
                                    Atau salin tautan berikut ke peramban Anda:
                                </p>
                                <p style="margin:0;font-size:11px;line-height:1.5;color:#1a5c3e;word-break:break-all;">
                                    {{ $resetUrl }}
                                </p>
                            </div>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:18px 32px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
                            Unit Pengumpul Zakat (UPZ) Politeknik Negeri Bengkalis
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
