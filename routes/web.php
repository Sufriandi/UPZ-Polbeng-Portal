<?php

use Illuminate\Support\Facades\Route;

Route::get('/storage/pengumuman-portal/{filename}', [App\Http\Controllers\Api\Public\AnnouncementController::class, 'storageFile'])
    ->where('filename', '[A-Za-z0-9._-]+');

// Menyajikan React SPA untuk semua rute non-API & non-aset statis
Route::get('/{any?}', function () {
    return view('app');
})->where('any', '^(?!api|storage|build|css|js|images|fonts|logos).*$');
