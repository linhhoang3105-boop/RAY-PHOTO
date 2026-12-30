# On-device face detail ("Làm nét mặt AI")

The optional "Làm nét mặt AI" layer uses GFPGAN v1.4 (Wang et al., CVPR 2021)
by Tencent ARC / [TencentARC/GFPGAN](https://github.com/TencentARC/GFPGAN).
GFPGAN is licensed under Apache-2.0 **except for the third-party components
listed in GFPGAN-LICENSE.txt** (including StyleGAN2 code under the NVIDIA
licence and DFDNet code under CC BY-NC-SA 4.0). Check those terms before any
commercial use.

The 512 × 512 ONNX export is from the facefusion assets release
`models-3.0.0`, file `gfpgan_1.4.onnx`,
SHA-256 `accc4757b26bdb89b32b4d3500d4f79c9dff97c1dd7c7104bf9dcb95e3311385`.
RAY stores its large float weights as per-channel INT8 values with one scale
per output channel; each is expanded back to float32 by a `DequantizeLinear`
node before use (scripts/models/compress-gfpgan.py). Nothing else in the graph
changes. On a test face the output differs from the float model by 55 dB PSNR.
Input: RGB in −1..1, `[1,3,512,512]`; output: RGB in −1..1, `[1,3,512,512]`.

The model is split into six byte ranges below the hosting limit. Concatenation
reproduces the converted ONNX file. `model.json` records each range's size and
SHA-256; the loader verifies every range before its first use. Since v260 the
graph runs as a chain of eleven smaller graphs, listed in `stages.json` with
the place of their weights in that file (scripts/models/split-gfpgan.py). Nodes
and weights are unchanged; the 128, 256 and 512 pixel steps work strip by strip
and one large matrix is multiplied in JavaScript, so that a phone needs about
81 MB instead of 555 MB for them. Files download only after the person agrees, on first use, and are
cached when browser storage is available. No photograph is uploaded.

ONNX Runtime Web 1.23.2 is shared with the background-repair tool
(dist/vendor/inpaint/, MIT licence).

GFPGAN invents plausible face detail; it cannot recover what the camera did not
record. RAY keeps the photo's own light and colour and takes only fine
luminance detail from the model, inside the face outline. The layer is off
until the person asks for it and can be hidden, weakened or removed.
