<?php

use Illuminate\Support\Facades\Route;

// Menyajikan React SPA untuk semua rute non-API & non-aset statis
Route::get('/{any?}', function () {
    return view('app');
})->where('any', '^(?!api|storage|build|css|js|images|fonts|logos).*$');
