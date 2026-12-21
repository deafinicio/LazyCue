// LazyCue camera bridge. Chromium supplies top-down BGRA, the filter reads
// bottom-up RGBA. Never forward an incomplete frame or buffer stale input.
#include "shared.inl"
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
            for (int x = 0; x < width; ++x) {
                const uint32_t pixel = input[y][x];
                output[height - 1 - y][x] = 0xff000000u | (pixel & 0xff00u)
                    | ((pixel & 255u) << 16) | ((pixel >> 16) & 255u);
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
