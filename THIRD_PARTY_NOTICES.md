# Third-Party Notices

This application bundles the following third-party software and assets.

## Real-ESRGAN ncnn Vulkan

- Project: <https://github.com/xinntao/Real-ESRGAN>
- Bundled binary: `src-tauri/binaries/realesrgan-ncnn-vulkan-aarch64-apple-darwin`
- License: BSD 3-Clause

```
BSD 3-Clause License

Copyright (c) 2021, Xintao Wang
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors
   may be used to endorse or promote products derived from this software
   without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## Real-ESRGAN Model Weights

Bundled model files:

- `src-tauri/resources/models/realesrgan-x4plus.{bin,param}`
- `src-tauri/resources/models/realesrgan-x4plus-anime.{bin,param}`

These weights are released by Xintao Wang et al. as part of the Real-ESRGAN
project under the BSD 3-Clause License (same as above).

## ncnn

`realesrgan-ncnn-vulkan` is built on top of the ncnn neural network inference
framework by Tencent.

- Project: <https://github.com/Tencent/ncnn>
- License: BSD 3-Clause

## Tauri / Rust / React / Tailwind

This application is built with several open-source frameworks:

- Tauri (Apache-2.0 / MIT): <https://tauri.app/>
- React (MIT): <https://react.dev/>
- Vite (MIT): <https://vite.dev/>
- TailwindCSS (MIT): <https://tailwindcss.com/>
- Zustand (MIT): <https://github.com/pmndrs/zustand>

Each dependency is governed by its own license, which can be found in the
respective project's `LICENSE` file. The full transitive dependency tree is
defined in `package.json` / `package-lock.json` and `src-tauri/Cargo.toml` /
`src-tauri/Cargo.lock`.
