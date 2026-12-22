// LazyCue camera bridge. Chromium supplies top-down BGRA, the filter reads
// bottom-up RGBA. Never forward an incomplete frame or buffer stale input.
#include "shared.inl"
#include <emmintrin.h>
#include <io.h>
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>

template<int width, int height>
static int run() {
    static uint32_t input[height][width], output[height][width];
    if (_setmode(_fileno(stdin), _O_BINARY) == -1) return 1;
    SharedImageMemory channel(0);
    if (_setmode(_fileno(stdout), _O_BINARY) == -1) return 1;
    // The first frame initializes width/height before Receive can signal Want.
    // A zero heartbeat also lets an orphan exit when the parent closes stdout.
    bool bootstrap = true, requested = false;
    for (;;) {
        if (!channel.SendIsReady()) {
            if (putchar(0) == EOF || fflush(stdout)) break;
            Sleep(50);
            continue;
        }
        if (!bootstrap && !requested && !channel.WaitForRequest()) {
            if (putchar(0) == EOF || fflush(stdout)) break;
            continue;
        }
        if (putchar(1) == EOF || fflush(stdout)) break;
        const int fresh = getchar();
        if (fresh == EOF) break;
        if (fresh != 1 && (fresh != 0 || bootstrap)) return 4;
        if (fresh && fread(input, 1, sizeof input, stdin) != sizeof input) break;
        if (fresh) for (int y = 0; y < height; ++y) {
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
        bootstrap = false;
        // Send itself consumes a pending request when it returns SENDRES_OK.
        requested = status == SharedImageMemory::SENDRES_OK;
    }
    return ferror(stdin) ? 3 : 0;
}

int main(int argc, char** argv) {
    if (argc == 2 && strcmp(argv[1], "720") == 0) return run<1280,720>();
    if (argc == 1 || (argc == 2 && strcmp(argv[1], "1080") == 0)) return run<1920,1080>();
    return 5;
}
