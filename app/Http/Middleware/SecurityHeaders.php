<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SecurityHeaders
{
    /**
     * Handle an incoming request.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        // Prevent MIME sniffing
        $response->headers->set('X-Content-Type-Options', 'nosniff');

        // Prevent Clickjacking
        $response->headers->set('X-Frame-Options', 'SAMEORIGIN');

        // Browser XSS Protection
        $response->headers->set('X-XSS-Protection', '1; mode=block');

        // Strict Referrer Policy
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');

        // Allow camera & geolocation on self domain for attendance capture
        $response->headers->set('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');

        // Content Security Policy (compatible with React & Vite dev server in local)
        $viteOrigins = app()->isLocal()
            ? "http: ws: "
            : "";

        $csp = "default-src 'self' {$viteOrigins}; " .
               "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https: {$viteOrigins}; " .
               "worker-src 'self' blob:; " .
               "style-src 'self' 'unsafe-inline' https: {$viteOrigins}; " .
               "img-src 'self' data: https: blob: {$viteOrigins}; " .
               "font-src 'self' data: https: {$viteOrigins}; " .
               "connect-src 'self' https: {$viteOrigins}; " .
               "frame-ancestors 'self';";

        $response->headers->set('Content-Security-Policy', $csp);

        return $response;
    }
}
