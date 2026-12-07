"""Store GFPGAN's large float weights as per-channel INT8 + DequantizeLinear.

Usage: python3 compress-gfpgan.py gfpgan_1.4.onnx gfpgan-int8w.onnx
Only float32 initializers with more than 4096 values change; every node of the
original graph is kept and receives the same float32 tensor name as before.
"""
import sys

import numpy as np
import onnx
from onnx import helper, numpy_helper


def compress(src, dst):
    model = onnx.load(src)
    graph = model.graph
    keep, extra, nodes = [], [], []
    for tensor in graph.initializer:
        values = numpy_helper.to_array(tensor)
        if values.dtype != np.float32 or values.size <= 4096:
            keep.append(tensor)
            continue
        axis = 0 if values.shape[0] > 1 else 1
        reduce = tuple(i for i in range(values.ndim) if i != axis)
        scale = np.maximum(np.abs(values).max(axis=reduce) / 127.0, 1e-12).astype(np.float32)
        shape = [1] * values.ndim
        shape[axis] = -1
        quantized = np.clip(np.round(values / scale.reshape(shape)), -127, 127).astype(np.int8)
        q = numpy_helper.from_array(quantized, tensor.name + '__q')
        s = numpy_helper.from_array(scale, tensor.name + '__s')
        extra += [q, s]
        nodes.append(helper.make_node('DequantizeLinear', [q.name, s.name], [tensor.name], axis=axis, name=tensor.name + '__dq'))
    del graph.initializer[:]
    graph.initializer.extend(keep + extra)
    original = list(graph.node)
    del graph.node[:]
    graph.node.extend(nodes + original)
    onnx.checker.check_model(model)
    onnx.save(model, dst)


if __name__ == '__main__':
    compress(sys.argv[1], sys.argv[2])
