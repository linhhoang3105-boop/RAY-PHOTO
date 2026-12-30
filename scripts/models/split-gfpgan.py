"""Describe GFPGAN as a chain of small ONNX graphs that share the weights of the shipped model (v260).

Usage: python3 split-gfpgan.py dist/vendor/face-ai
Needs the onnx package. Reads model.json and the six .bin ranges, writes stages.json next to them.

One 512 x 512 face needed about 555 MB of WASM memory when the whole graph ran at once, more than an iPhone page can
spare. Each stage here is a slice of the same graph: same nodes, same weights, same order. The 256 and 512 px stages
take a horizontal strip, so their large maps never exist whole. Weights are not copied: every stage only lists
[position in the model file, offset in the stage's weight buffer, length], so nothing new has to be downloaded.
"""
import base64
import hashlib
import json
import pathlib
import sys

import onnx
from onnx import TensorProto, helper, numpy_helper

folder = pathlib.Path(sys.argv[1])
manifest = json.loads((folder / 'model.json').read_text())
raw = b''.join((folder / chunk['file']).read_bytes() for chunk in manifest['chunks'])
assert hashlib.sha256(raw).hexdigest() == manifest['sha256']
graph = onnx.load_model_from_string(raw).graph

weights = {t.name: t for t in graph.initializer}
producer = {out: node for node in graph.node for out in node.output}
constants = {n.output[0]: numpy_helper.to_array(n.attribute[0].t) for n in graph.node if n.op_type == 'Constant'}
order = {id(node): i for i, node in enumerate(graph.node)}
INLINE = 512  # weights up to this many bytes stay inside the stage graph
ROWS = {'e0': 72, 'e4': 48, 'g3': 48, 'g4': 72, 'g5': 40}  # strip height of each striped stage
PAD = 4  # rows of a strip that only feed its neighbours (3 x 3 convolutions and one 2 x resize reach less)


def locate(data):
    at = raw.find(data)
    assert at >= 0
    return at


def whole(name):
    data = weights[name].raw_data
    return [locate(data), len(data)]


def stage(inputs, outputs, shapes, noise=None):
    """inputs/outputs: {tensor of the full graph: short name}. noise: fixed noise maps, passed as INT8 strips."""
    noise = noise or {}
    alias, need, seen = {}, [], set()

    def real(tensor):
        while tensor in alias:
            tensor = alias[tensor]
        return tensor

    def walk(tensor):
        if tensor in inputs or tensor in weights or tensor == '':
            return
        node = producer[tensor]
        if id(node) in seen:
            return
        if node.op_type == 'Reshape' and len(constants[node.input[1]]) == 4 and constants[node.input[1]][0] == 1:
            # Batch 1: this only restates an image's own size, and would pin the full height.
            alias[tensor] = node.input[0]
            return walk(node.input[0])
        seen.add(id(node))
        need.append(node)
        if tensor not in noise:
            for name in node.input:
                walk(name)

    for tensor in outputs:
        walk(tensor)
    need.sort(key=lambda node: order[id(node)])

    names, used, nodes, inits, pack, extra, size = {}, set(), [], [], [], [], 0

    def short(tensor):
        tensor = real(tensor)
        if tensor == '':
            return ''
        return inputs.get(tensor) or outputs.get(tensor) or names.setdefault(tensor, 't%d' % len(names))

    for node in need:
        copy = onnx.NodeProto()
        copy.CopyFrom(node)
        copy.ClearField('name')
        copy.ClearField('doc_string')
        copy.ClearField('input')
        copy.ClearField('output')
        sources = list(node.input)
        if node.output[0] in noise:
            extra.append(noise[node.output[0]])
            copy.input.extend([noise[node.output[0]], short(node.input[1])])
            sources = [node.input[1]]
        else:
            copy.input.extend(short(name) for name in node.input)
        copy.output.extend(short(name) for name in node.output)
        nodes.append(copy)
        for name in map(real, sources):
            if name not in weights or name in used:
                continue
            used.add(name)
            tensor = weights[name]
            small = onnx.TensorProto()
            if len(tensor.raw_data) <= INLINE:
                small.CopyFrom(tensor)
                small.name = short(name)
                inits.append(small)
                continue
            size += -size % 4
            small.name = short(name)
            small.dims.extend(tensor.dims)
            small.data_type = tensor.data_type
            small.data_location = TensorProto.EXTERNAL
            for key, value in (('location', 'w'), ('offset', size), ('length', len(tensor.raw_data))):
                entry = small.external_data.add()
                entry.key, entry.value = key, str(value)
            inits.append(small)
            pack.append([locate(tensor.raw_data), size, len(tensor.raw_data)])
            size += len(tensor.raw_data)

    def port(name, kind=TensorProto.FLOAT):
        return helper.make_tensor_value_info(name, kind, shapes[name])

    model = helper.make_model(
        helper.make_graph(nodes, 'g', [port(n) for n in inputs.values()] + [port(n, TensorProto.INT8) for n in extra],
                          [port(n) for n in outputs.values()], inits),
        opset_imports=[helper.make_opsetid('', 15)], producer_name='')
    model.ir_version = 6
    return {'graph': base64.b64encode(model.SerializeToString()).decode(), 'bytes': size, 'pack': pack}


down = '/conv_body_down.{}/Add_output_0'.format
up = '/conv_body_up.{}/Add_output_0'.format
noise = 'onnx::Add_{}'.format
MIDDLE, FLAT, STYLE = '/Add_output_0', '/LeakyRelu_1_output_0', '/Reshape_1_output_0'
style = [1, 16, 512]


def drawn(level):
    return '/activate_%d/LeakyRelu_output_0' % level


r = ROWS
stages = {
    # Encoder: 512 px -> 256 px in strips, then down to 4 px.
    'e0': stage({'input': 'x'}, {down(0): 'd0'}, {'x': [1, 3, 2 * r['e0'], 512], 'd0': [1, 64, r['e0'], 256]}),
    'e1': stage({down(0): 'd0'},
                {down(1): 'd1', down(2): 'd2', down(3): 'd3', down(4): 'd4', down(5): 'd5', MIDDLE: 'm', FLAT: 'f'},
                {'d0': [1, 64, 256, 256], 'd1': [1, 128, 128, 128], 'd2': [1, 256, 64, 64], 'd3': [1, 256, 32, 32],
                 'd4': [1, 256, 16, 16], 'd5': [1, 256, 8, 8], 'm': [1, 256, 4, 4], 'f': [1, 256, 4, 4]}),
    # Back up to 256 px. The 512 px level and all condition maps are made inside the drawing stages.
    'e2': stage({MIDDLE: 'm', down(5): 'd5', down(4): 'd4', down(3): 'd3', down(2): 'd2'},
                {up(0): 'u0', up(1): 'u1', up(2): 'u2', up(3): 'u3'},
                {'m': [1, 256, 4, 4], 'd5': [1, 256, 8, 8], 'd4': [1, 256, 16, 16], 'd3': [1, 256, 32, 32],
                 'd2': [1, 256, 64, 64], 'u0': [1, 256, 8, 8], 'u1': [1, 256, 16, 16], 'u2': [1, 256, 32, 32],
                 'u3': [1, 256, 64, 64]}),
    'e3': stage({up(3): 'u3', down(2): 'd2'}, {up(4): 'u4'},
                {'u3': [1, 256, 64, 64], 'd2': [1, 256, 64, 64], 'u4': [1, 128, 128, 128]}),
    'e4': stage({up(4): 'u4', down(1): 'd1'}, {up(5): 'u5'},
                {'u4': [1, 128, r['e4'], 128], 'd1': [1, 128, r['e4'], 128], 'u5': [1, 64, 2 * r['e4'], 256]}),
    # Drawing: 4-16, 32, 64 px whole; 128, 256 and 512 px in strips.
    'g0': stage({STYLE: 'w', up(0): 'u0', up(1): 'u1'}, {drawn(4): 'a4', '/Add_28_output_0': 'r4'},
                {'w': style, 'u0': [1, 256, 8, 8], 'u1': [1, 256, 16, 16], 'a4': [1, 512, 16, 16], 'r4': [1, 3, 16, 16]}),
    'g1': stage({STYLE: 'w', up(2): 'u2', drawn(4): 'a4', '/Add_28_output_0': 'r4'}, {drawn(6): 'a6', '/Add_37_output_0': 'r6'},
                {'w': style, 'u2': [1, 256, 32, 32], 'a4': [1, 512, 16, 16], 'r4': [1, 3, 16, 16], 'a6': [1, 512, 32, 32],
                 'r6': [1, 3, 32, 32]}),
    'g2': stage({STYLE: 'w', up(3): 'u3', drawn(6): 'a6', '/Add_37_output_0': 'r6'}, {drawn(8): 'a8', '/Add_46_output_0': 'r8'},
                {'w': style, 'u3': [1, 256, 64, 64], 'a6': [1, 512, 32, 32], 'r6': [1, 3, 32, 32], 'a8': [1, 512, 64, 64],
                 'r8': [1, 3, 64, 64]}),
    'g3': stage({STYLE: 'w', up(4): 'u4', drawn(8): 'a8', '/Add_46_output_0': 'r8'}, {drawn(10): 'a10', '/Add_55_output_0': 'r10'},
                {'w': style, 'u4': [1, 128, r['g3'], 128], 'a8': [1, 512, r['g3'] // 2, 64], 'r8': [1, 3, r['g3'] // 2, 64],
                 'a10': [1, 256, r['g3'], 128], 'r10': [1, 3, r['g3'], 128], 'n0': [1, 1, r['g3'], 128],
                 'n1': [1, 1, r['g3'], 128]}, {noise(1413): 'n0', noise(1415): 'n1'}),
    'g4': stage({STYLE: 'w', up(5): 'u5', drawn(10): 'a10', '/Add_55_output_0': 'r10'}, {drawn(12): 'a12', '/Add_64_output_0': 'r12'},
                {'w': style, 'u5': [1, 64, r['g4'], 256], 'a10': [1, 256, r['g4'] // 2, 128], 'r10': [1, 3, r['g4'] // 2, 128],
                 'a12': [1, 128, r['g4'], 256], 'r12': [1, 3, r['g4'], 256], 'n0': [1, 1, r['g4'], 256],
                 'n1': [1, 1, r['g4'], 256]}, {noise(1424): 'n0', noise(1426): 'n1'}),
    'g5': stage({STYLE: 'w', up(5): 'u5', down(0): 'd0', drawn(12): 'a12', '/Add_64_output_0': 'r12'}, {'output': 'y'},
                {'w': style, 'u5': [1, 64, r['g5'], 256], 'd0': [1, 64, r['g5'], 256], 'a12': [1, 128, r['g5'], 256],
                 'r12': [1, 3, r['g5'], 256], 'y': [1, 3, 2 * r['g5'], 512], 'n0': [1, 1, 2 * r['g5'], 512],
                 'n1': [1, 1, 2 * r['g5'], 512]}, {noise(1435): 'n0', noise(1437): 'n1'}),
}
plan = {
    'version': 1, 'model': manifest['sha256'], 'rows': ROWS, 'pad': PAD,
    # The 4096 -> 8192 matrix (a third of the model) is multiplied row by row in plain JavaScript.
    'linear': {'weight': whole('final_linear.weight__q'), 'scale': whole('final_linear.weight__s'),
               'bias': whole('final_linear.bias__q'), 'biasScale': whole('final_linear.bias__s')},
    'noise': {'g3': [whole(noise(k) + '__q') for k in (1413, 1415)], 'g4': [whole(noise(k) + '__q') for k in (1424, 1426)],
              'g5': [whole(noise(k) + '__q') for k in (1435, 1437)]},
    'stages': stages,
}
data = json.dumps(plan, separators=(',', ':')).encode()
(folder / 'stages.json').write_bytes(data)
print('stages.json', len(data), 'bytes, sha256', hashlib.sha256(data).hexdigest())
