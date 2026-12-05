<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SanitizeInput
{
    /**
     * Fields that should NOT be modified (e.g., passwords and live camera base64 payloads).
     */
    protected array $except = [
        'password',
        'password_confirmation',
        'current_password',
        'new_password',
        'photo_base64',
    ];

    /**
     * Handle an incoming request.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $input = $request->all();

        if (!empty($input)) {
            $cleaned = $this->cleanArray($input);
            $request->merge($cleaned);
        }

        return $next($request);
    }

    /**
     * Recursively clean array inputs.
     */
    protected function cleanArray(array $data): array
    {
        foreach ($data as $key => $value) {
            if (in_array($key, $this->except, true)) {
                continue;
            }

            if (is_array($value)) {
                $data[$key] = $this->cleanArray($value);
            } elseif (is_string($value)) {
                $data[$key] = $this->cleanString($value);
            }
        }

        return $data;
    }

    /**
     * Clean individual string:
     * - Strip null bytes (anti-SQLi / path traversal)
     * - Strip dangerous active HTML tags, inline on* handlers, and pseudo-protocols (anti-XSS)
     */
    protected function cleanString(string $value): string
    {
        $value = str_replace(chr(0), '', $value);

        $value = preg_replace('/<\s*(script|iframe|object)\b[^>]*>.*?<\s*\/\s*\1\s*>/is', '', $value);
        $value = preg_replace('/<\s*\/?\s*(script|iframe|object|embed|form|meta|base)\b[^>]*>/is', '', $value);
        $value = preg_replace('/\s+on[a-z]+\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)/is', '', $value);
        $value = preg_replace('/(?:javascript|vbscript)\s*:/i', '', $value);
        $value = preg_replace('/data\s*:\s*text\/html/i', '', $value);

        return trim($value);
    }
}
