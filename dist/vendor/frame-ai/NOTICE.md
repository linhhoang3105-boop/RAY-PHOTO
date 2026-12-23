# On-device whole-photo sharpening ("Cứu nét cả ảnh")

The optional "Cứu nét cả ảnh" layer uses realesr-general-x4v3 by Xintao Wang et al.,
[xinntao/Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN), release v0.2.5.0.
Real-ESRGAN is licensed under BSD 3-Clause; see REALESRGAN-LICENSE.txt.

The float32 ONNX export is the file `models/general-x4v3.fp32.onnx` of the npm
package `webgpu-video-upscaler` 0.1.1 (package code MIT, weights as above),
unmodified, SHA-256
`3439a9e4cd26c4cdfff28f82f00411a7a4f06e7f72a1efdc664479f1e2bf0690`.
Input: RGB in 0..1, `[1,3,h,w]`; output: RGB in 0..1, `[1,3,4h,4w]`.

The worker verifies the file's size and SHA-256 before use. It is downloaded on
first use and cached when browser storage is available. No photograph is uploaded.
ONNX Runtime Web 1.23.2 is shared with the background-repair tool
(dist/vendor/inpaint/, MIT licence).

The model redraws edges and texture that an out-of-focus or shaken photo has lost;
it cannot recover what the camera did not record. RAY keeps the photo's own light,
colour and grain and takes only the brightness ratio near edges from the model.
