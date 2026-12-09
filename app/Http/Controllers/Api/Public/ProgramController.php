<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\ProgramPendaftaran;
use Carbon\Carbon;
use Illuminate\Http\Request;

class ProgramController extends Controller
{
    /**
     * Tampilkan katalog program pendaftaran yang dipublikasikan.
     */
    public function index()
    {
        $programs = ProgramPendaftaran::with(['tahapan', 'jenisDokumen'])
            ->aktifKatalog()
            ->orderBy('id', 'desc')
            ->get();

        $formatted = $programs->map(function ($program) {
            $tahapPendaftaran = $program->tahap_pendaftaran;

            return [
                'id' => $program->id,
                'nama_program' => $program->nama_program,
                'slug' => $program->slug,
                'deskripsi' => $program->deskripsi,
                'ketentuan_umum' => $program->ketentuan_umum,
                'status_publikasi' => $program->status_publikasi,
                'is_open' => $program->isRegistrationOpen(),
                'is_purna' => (bool) $program->is_purna,
                'registration_closed_at' => $program->registration_closed_at?->toIso8601String(),
                'tahap_pendaftaran' => $tahapPendaftaran,
                'tahapan' => $program->tahapan,
                'jenis_dokumen' => $program->jenisDokumen,
                'created_at' => $program->created_at,
            ];
        })->sortBy(function (array $item): array {
            $rank = $item['is_open']
                ? 0
                : ($item['is_purna'] ? 2 : 1);

            return [$rank, -$item['id']];
        })->values();

        return response()->json([
            'success' => true,
            'data' => $formatted,
        ]);
    }

    /**
     * Tampilkan detail satu program bantuan berdasarkan id atau slug.
     */
    public function show($idOrSlug)
    {
        $program = ProgramPendaftaran::with(['tahapan', 'jenisDokumen'])
            ->where(function ($query) use ($idOrSlug) {
                if (is_numeric($idOrSlug)) {
                    $query->where('id', $idOrSlug);
                } else {
                    $query->where('slug', $idOrSlug);
                }
            })
            ->aktifKatalog()
            ->firstOrFail();

        $tahapPendaftaran = $program->tahap_pendaftaran;

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $program->id,
                'nama_program' => $program->nama_program,
                'slug' => $program->slug,
                'deskripsi' => $program->deskripsi,
                'ketentuan_umum' => $program->ketentuan_umum,
                'status_publikasi' => $program->status_publikasi,
                'is_open' => $program->isRegistrationOpen(),
                'is_purna' => (bool) $program->is_purna,
                'registration_closed_at' => $program->registration_closed_at?->toIso8601String(),
                'tahap_pendaftaran' => $tahapPendaftaran,
                'tahapan' => $program->tahapan,
                'jenis_dokumen' => $program->jenisDokumen,
                'created_at' => $program->created_at,
            ],
        ]);
    }
}
