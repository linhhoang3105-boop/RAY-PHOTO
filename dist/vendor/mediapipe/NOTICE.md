# MediaPipe Tasks Vision

Version 0.10.21, Copyright Google LLC. Distributed under Apache License 2.0; see LICENSE.txt.

The runtime and model files are self-hosted here. Sources, sizes and SHA-256 hashes are recorded in assets.json.

- Face Landmarker model: float16, version 1.
- Hair Segmenter model: float32, version 1.
- [Official MediaPipe repository](https://github.com/google-ai-edge/mediapipe)
- [Face Landmarker documentation](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker/web_js)
- [Image Segmenter documentation](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter/web_js)

Photo data is passed to the local runtime, never to a remote inference endpoint.

Bundled additions: pose_landmarker_lite.task and selfie_multiclass_256x256.tflite, official Google MediaPipe model assets. Provenance and SHA-256 values are recorded in assets.json.

MagicTouch interactive object segmenter: official float32 version 1, Apache 2.0. Model provenance and SHA-256 are pinned in assets.json. Used only on the device for tap-selected object/person masks.

BlazeFace Short Range detector: official float16 version 1, Apache 2.0. Used by Makeup Lab V5.90 for face proposals before the existing tile/crop landmark scan. Provenance and SHA-256 are pinned in assets.json.

EfficientDet-Lite2 object detector: official int8 version 1, Apache 2.0. Used only on the device to find every person in a photo for "Xóa người". Provenance and SHA-256 are pinned in assets.json.

Selfie Segmenter (square, 256×256): official float16 version 1, Apache 2.0. Used only on the device by "Blur" for the first quick look at a photo and to follow people through a video. Provenance and SHA-256 are pinned in assets.json.
