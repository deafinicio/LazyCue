// LazyCue camera bridge. Chromium supplies top-down BGRA, the filter reads
// bottom-up RGBA. Never forward an incomplete frame or buffer stale input.
#include "shared.inl"
#include <emmintrin.h>
#include <io.h>
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>

constexpr int width = 1920, height = 1080;
static uint32_t input[height][width], output[height][width];

int main() {
    if (_setmode(_fileno(stdin), _O_BINARY) == -1) return 1;
    SharedImageMemory channel(0);
    while (fread(input, 1, sizeof input, stdin) == sizeof input) {
        if (!channel.SendIsReady()) continue;
        for (int y = 0; y < height; ++y) {
            // SSE2 is baseline on x64. Convert four pixels and flip rows in one pass.
            const __m128i green = _mm_set1_epi32(0xff00);
            const __m128i red = _mm_set1_epi32(0xff0000);
            const __m128i alpha = _mm_set1_epi32(-16777216);
            for (int x = 0; x < width; x += 4) {
                const auto p = _mm_loadu_si128(reinterpret_cast<const __m128i*>(&input[y][x]));
                const auto rb = _mm_or_si128(_mm_srli_epi32(_mm_and_si128(p, red), 16),
                                            _mm_and_si128(_mm_slli_epi32(p, 16), red));
                const auto rgba = _mm_or_si128(rb, _mm_or_si128(alpha, _mm_and_si128(p, green)));
                _mm_storeu_si128(reinterpret_cast<__m128i*>(&output[height - 1 - y][x]), rgba);
            }
        }
        auto status = channel.Send(width, height, width, sizeof output,
            SharedImageMemory::FORMAT_UINT8, SharedImageMemory::RESIZEMODE_LINEAR,
            SharedImageMemory::MIRRORMODE_DISABLED, 1000,
            reinterpret_cast<const uint8_t*>(output));
        if (status == SharedImageMemory::SENDRES_TOOLARGE) return 2;
    }
    return ferror(stdin) ? 3 : 0;
}
