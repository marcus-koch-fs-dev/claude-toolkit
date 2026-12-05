#!/usr/bin/env node
// Draws Excalidraw pictures from a small JSON spec, and reads them back as short text.
//
//   node excalidraw.mjs build <spec.json> <out.excalidraw>
//   node excalidraw.mjs read  <file.excalidraw>
//
// Two kinds of spec:
// - blueprint: { "title", "tree": { "label", "note", "children": [...] }, "links": [...] }
//   a plain sketch from left to right (see skills/blueprint/SKILL.md)
// - flow:      { "title", "diagrams": [ { "title", "rows": [...], "edges": [...] } ] }
//   UML-like boxes from top to bottom (see skills/flow/SKILL.md)
// status "violation" draws a blueprint node or link in red.

import { readFileSync, writeFileSync } from 'node:fs'

// 2 = the plain "Normal" font, not the hand-drawn one. Roughness 0 = clean, straight lines.
const FONT_FAMILY = 2
const ROUGHNESS = 0
const LINE_HEIGHT = 1.25

const COLORS = { gray: { stroke: '#495057', background: '#e9ecef' } }
const VIOLATION = { stroke: '#e03131', background: '#ffc9c9' }

const hashSeed = (text) =>
  [...text].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 7) || 1

const baseElement = (id, type, box, colors) => ({
  id,
  type,
  x: box.x,
  y: box.y,
  width: box.width,
  height: box.height,
  angle: 0,
  strokeColor: colors.stroke,
  backgroundColor: colors.background,
  fillStyle: 'solid',
  strokeWidth: 2,
  strokeStyle: 'solid',
  roughness: ROUGHNESS,
  opacity: 100,
  groupIds: [],
  frameId: null,
  roundness: { type: 3 },
  seed: hashSeed(id),
  version: 1,
  versionNonce: hashSeed(`${id}-nonce`),
  isDeleted: false,
  boundElements: [],
  updated: Date.now(),
  link: null,
  locked: false,
})

const textElement = ({ id, text, box, fontSize, containerId, colors, align = 'center' }) => ({
  ...baseElement(id, 'text', box, { stroke: colors.stroke, background: 'transparent' }),
  roundness: null,
  text,
  originalText: text,
  fontSize,
  fontFamily: FONT_FAMILY,
  textAlign: align,
  verticalAlign: containerId ? 'middle' : 'top',
  containerId,
  lineHeight: LINE_HEIGHT,
  autoResize: true,
})

const textHeight = (text, fontSize) => text.split('\n').length * fontSize * LINE_HEIGHT


const anchorPoints = (from, to, horizontalOnly = false) => {
  const fromCenter = { x: from.x + from.width / 2, y: from.y + from.height / 2 }
  const toCenter = { x: to.x + to.width / 2, y: to.y + to.height / 2 }
  const vertical =
    !horizontalOnly && Math.abs(toCenter.y - fromCenter.y) > Math.abs(toCenter.x - fromCenter.x)
  if (vertical) {
    const down = toCenter.y > fromCenter.y
    return {
      start: { x: fromCenter.x, y: down ? from.y + from.height : from.y },
      end: { x: toCenter.x, y: down ? to.y : to.y + to.height },
    }
  }
  const right = toCenter.x > fromCenter.x
  return {
    start: { x: right ? from.x + from.width : from.x, y: fromCenter.y },
    end: { x: right ? to.x : to.x + to.width, y: toCenter.y },
  }
}

const layoutEdge = ({ edge, index, boxesById }) => {
  const from = boxesById.get(edge.from)
  const to = boxesById.get(edge.to)
  if (!from || !to) {
    throw new Error(`Edge ${index} points to an unknown node: ${edge.from} -> ${edge.to}`)
  }
  const colors = edge.status === 'violation' ? VIOLATION : COLORS.gray
  const { start, end } = anchorPoints(from, to, edge.kind === 'child')
  const id = `e-${index}`
  const arrow = {
    ...baseElement(
      id,
      'arrow',
      { x: start.x, y: start.y, width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) },
      { stroke: colors.stroke, background: 'transparent' },
    ),
    strokeStyle: edge.status === 'violation' || edge.kind === 'link' ? 'dashed' : 'solid',
    roundness: { type: 2 },
    points: [
      [0, 0],
      [end.x - start.x, end.y - start.y],
    ],
    startBinding: { elementId: `n-${edge.from}`, focus: 0, gap: 4 },
    endBinding: { elementId: `n-${edge.to}`, focus: 0, gap: 4 },
    startArrowhead: null,
    endArrowhead: 'arrow',
    customData: {
      from: edge.from,
      to: edge.to,
      edgeKind: edge.kind ?? 'dependency',
      status: edge.status ?? 'ok',
    },
  }
  const label = edge.label
    ? [
        textElement({
          id: `et-${index}`,
          text: edge.label,
          box: { x: (start.x + end.x) / 2 - 60, y: (start.y + end.y) / 2 - 10, width: 120, height: 18 },
          fontSize: 12,
          containerId: id,
          colors,
        }),
      ]
    : []
  return {
    elements: [{ ...arrow, boundElements: label.map((text) => ({ type: 'text', id: text.id })) }, ...label],
    binds: [
      { nodeId: edge.from, arrowId: id },
      { nodeId: edge.to, arrowId: id },
    ],
  }
}

const bindArrowsToNodes = (elements, binds) => {
  const arrowsByNode = binds.reduce(
    (map, bind) => map.set(`n-${bind.nodeId}`, [...(map.get(`n-${bind.nodeId}`) ?? []), bind.arrowId]),
    new Map(),
  )
  return elements.map((element) =>
    arrowsByNode.has(element.id)
      ? {
          ...element,
          boundElements: [
            ...element.boundElements,
            ...arrowsByNode.get(element.id).map((id) => ({ type: 'arrow', id })),
          ],
        }
      : element,
  )
}

// ---- Blueprint: a plain sketch, left to right ----

const SKETCH_FONT_SIZE = { 0: 26, 1: 22 }
const SKETCH_DEFAULT_FONT = 17
const SKETCH_CHAR_WIDTH = 0.62
const SKETCH_COLUMN_GAP = 90
const SKETCH_ROW_GAP = 10

const sketchFont = (depth) => SKETCH_FONT_SIZE[depth] ?? SKETCH_DEFAULT_FONT
const sketchLabel = (node) => (node.note ? `${node.label}\n${node.note}` : node.label)
const sketchWidth = (node, depth) =>
  Math.max(...sketchLabel(node).split('\n').map((line) => line.length)) *
    sketchFont(depth) *
    SKETCH_CHAR_WIDTH +
  20

// The widest label per depth decides where the next column starts.
const depthWidths = (node, depth, widths) => {
  const own = Object.assign([...widths], {
    [depth]: Math.max(widths[depth] ?? 0, sketchWidth(node, depth)),
  })
  return (node.children ?? []).reduce((result, child) => depthWidths(child, depth + 1, result), own)
}

const createLayout = (spec) => {
  const widths = depthWidths(spec.tree, 0, [])
  return {
    rowGap: SKETCH_ROW_GAP,
    columnX: (depth) =>
      widths.slice(0, depth).reduce((sum, width) => sum + width + SKETCH_COLUMN_GAP, 0),
    label: sketchLabel,
    fontSize: sketchFont,
    width: (node, depth) => sketchWidth(node, depth),
    height: (label, depth) => textHeight(label, sketchFont(depth)) + 12,
  }
}

const placeTree = ({ node, depth, top, parentId, path, layout }) => {
  const id = node.id ?? path
  const label = layout.label(node)
  const height = layout.height(label, depth)
  const children = (node.children ?? []).reduce(
    (state, child, index) => {
      const placed = placeTree({
        node: child,
        depth: depth + 1,
        top: state.cursor,
        parentId: id,
        path: `${id}.${index}`,
        layout,
      })
      return {
        cursor: placed.bottom + (depth === 0 ? layout.rowGap * 5 : layout.rowGap),
        entries: [...state.entries, ...placed.entries],
        direct: [...state.direct, placed.self],
      }
    },
    { cursor: top, entries: [], direct: [] },
  )
  const first = children.direct.at(0)
  const last = children.direct.at(-1)
  const spanBottom = last ? last.box.y + last.box.height : 0
  const y = first ? Math.max(top, (first.box.y + spanBottom) / 2 - height / 2) : top
  const self = {
    id,
    node,
    label,
    parentId,
    depth,
    box: { x: layout.columnX(depth), y, width: layout.width(node, depth), height },
  }
  return { self, entries: [self, ...children.entries], bottom: Math.max(y + height, spanBottom) }
}

const SKETCH_INK = { stroke: '#1e1e1e', background: 'transparent' }

const treeNodeElements = (entry, layout) => {
  const isViolation = entry.node.status === 'violation'
  const fontSize = layout.fontSize(entry.depth)
  const rectangle = {
    ...baseElement(`n-${entry.id}`, 'rectangle', entry.box, SKETCH_INK),
    strokeColor: 'transparent',
    backgroundColor: 'transparent',
    strokeWidth: 2,
    boundElements: [{ type: 'text', id: `t-${entry.id}` }],
    customData: { nodeId: entry.id, status: entry.node.status ?? 'ok' },
  }
  const height = textHeight(entry.label, fontSize)
  const text = textElement({
    id: `t-${entry.id}`,
    text: entry.label,
    box: {
      x: entry.box.x + 8,
      y: entry.box.y + (entry.box.height - height) / 2,
      width: entry.box.width - 16,
      height,
    },
    fontSize,
    containerId: rectangle.id,
    colors: isViolation ? VIOLATION : SKETCH_INK,
    align: 'left',
  })
  return [rectangle, text]
}

const buildTree = (spec) => {
  const title = textElement({
    id: 'title',
    text: spec.title ?? 'Architecture',
    box: { x: 0, y: 0, width: 600, height: 36 },
    fontSize: 28,
    containerId: null,
    colors: COLORS.gray,
    align: 'left',
  })
  const layout = createLayout(spec)
  const legend = textElement({
    id: 'legend',
    text: spec.legend ?? 'Arrow: contains · Dashed arrow: uses / talks to · Red: breaks a rule',
    box: { x: 0, y: 42, width: 900, height: 18 },
    fontSize: 14,
    containerId: null,
    colors: COLORS.gray,
    align: 'left',
  })
  const placed = placeTree({
    node: spec.tree,
    depth: 0,
    top: 90,
    parentId: null,
    path: 'root',
    layout,
  })
  const boxesById = new Map(placed.entries.map((entry) => [entry.id, entry.box]))
  const childEdges = placed.entries
    .filter((entry) => entry.parentId)
    .map((entry, index) =>
      layoutEdge({ edge: { from: entry.parentId, to: entry.id, kind: 'child' }, index, boxesById }),
    )
  const linkEdges = (spec.links ?? []).map((link, index) =>
    layoutEdge({ edge: { ...link, kind: 'link' }, index: childEdges.length + index, boxesById }),
  )
  const edges = [...childEdges, ...linkEdges]
  const elements = bindArrowsToNodes(
    [
      title,
      legend,
      ...placed.entries.flatMap((entry) => treeNodeElements(entry, layout)),
      ...edges.flatMap((e) => e.elements),
    ],
    edges.flatMap((laidOut) => laidOut.binds),
  )
  return {
    type: 'excalidraw',
    version: 2,
    source: 'https://excalidraw.com',
    elements,
    appState: { viewBackgroundColor: '#ffffff', gridSize: null },
    files: {},
  }
}


// ---- Flow: UML-like boxes, top to bottom, colored by status ----

const STATUS_COLORS = {
  same: { stroke: '#868e96', background: '#f1f3f5' },
  new: { stroke: '#2f9e44', background: '#d3f9d8' },
  changed: { stroke: '#e8590c', background: '#ffe8cc' },
  removed: { stroke: '#e03131', background: '#ffe3e3' },
  shared: { stroke: '#1971c2', background: '#d0ebff' },
}
const STATUS_LABELS = {
  same: 'stays',
  new: 'new',
  changed: 'changes',
  removed: 'goes away',
  shared: 'from shared',
}

const statusFromColor = (element) =>
  Object.keys(STATUS_COLORS).find(
    (status) => STATUS_COLORS[status].background === element.backgroundColor?.toLowerCase(),
  ) ?? 'same'


const FLOW_FONT = 15
const FLOW_CHAR_WIDTH = 0.56
const FLOW_MIN_WIDTH = 180
const FLOW_NODE_GAP = 40
const FLOW_ROW_GAP = 70
const FLOW_GROUP_PADDING = 16
const FLOW_GROUP_HEADER = 26
const FLOW_DIAGRAM_GAP = 180
const FLOW_TOP = 110

const flowText = (node) =>
  [node.kind ? `«${node.kind}»` : '', node.label, node.sub ?? ''].filter(Boolean).join('\n')

const flowNodeSize = (node) => {
  const lines = flowText(node).split('\n')
  return {
    width: Math.max(
      FLOW_MIN_WIDTH,
      Math.ceil(Math.max(...lines.map((line) => line.length)) * FLOW_FONT * FLOW_CHAR_WIDTH + 36),
    ),
    height: lines.length * FLOW_FONT * LINE_HEIGHT + 26,
  }
}

const isGroup = (item) => Boolean(item.group)

const itemSize = (item) => {
  if (!isGroup(item)) return flowNodeSize(item)
  const sizes = item.nodes.map(flowNodeSize)
  return {
    width:
      sizes.reduce((sum, size) => sum + size.width, 0) +
      FLOW_NODE_GAP * (sizes.length - 1) +
      FLOW_GROUP_PADDING * 2,
    height: Math.max(...sizes.map((size) => size.height)) + FLOW_GROUP_HEADER + FLOW_GROUP_PADDING * 2,
  }
}

const rowWidth = (row) =>
  row.reduce((sum, item) => sum + itemSize(item).width, 0) + FLOW_NODE_GAP * (row.length - 1)

const flowNodeElements = ({ node, box }) => {
  const status = node.status ?? 'same'
  const colors = STATUS_COLORS[status] ?? STATUS_COLORS.same
  const id = `n-${node.id}`
  const shape = node.kind === 'store' ? 'ellipse' : 'rectangle'
  const text = flowText(node)
  const height = textHeight(text, FLOW_FONT)
  return [
    {
      ...baseElement(id, shape, box, colors),
      ...(shape === 'ellipse' ? { roundness: null } : {}),
      strokeStyle: status === 'removed' ? 'dashed' : 'solid',
      boundElements: [{ type: 'text', id: `${id}-t` }],
      customData: { flow: true, nodeId: node.id, kind: node.kind ?? '', status },
    },
    textElement({
      id: `${id}-t`,
      text,
      box: { x: box.x + 12, y: box.y + (box.height - height) / 2, width: box.width - 24, height },
      fontSize: FLOW_FONT,
      containerId: id,
      colors: { stroke: '#1e1e1e' },
    }),
  ]
}

const layoutFlowItem = ({ item, x, y }) => {
  if (!isGroup(item)) {
    const box = { x, y, ...flowNodeSize(item) }
    return { elements: flowNodeElements({ node: item, box }), boxes: [[item.id, box]] }
  }
  const size = itemSize(item)
  const nodes = item.nodes.reduce(
    (state, node) => {
      const box = { x: state.x, y: y + FLOW_GROUP_HEADER + FLOW_GROUP_PADDING, ...flowNodeSize(node) }
      return {
        x: state.x + box.width + FLOW_NODE_GAP,
        elements: [...state.elements, ...flowNodeElements({ node, box })],
        boxes: [...state.boxes, [node.id, box]],
      }
    },
    { x: x + FLOW_GROUP_PADDING, elements: [], boxes: [] },
  )
  const frameId = `grp-${hashSeed(`${item.group}-${x}-${y}`)}`
  return {
    elements: [
      {
        ...baseElement(frameId, 'rectangle', { x, y, ...size }, { stroke: '#868e96', background: 'transparent' }),
        strokeStyle: 'dashed',
        strokeWidth: 1,
        customData: { flowGroup: item.group },
      },
      textElement({
        id: `${frameId}-t`,
        text: item.group,
        box: { x: x + FLOW_GROUP_PADDING, y: y + 6, width: size.width - 32, height: 18 },
        fontSize: 14,
        containerId: null,
        colors: { stroke: '#495057' },
        align: 'left',
      }),
      ...nodes.elements,
    ],
    boxes: nodes.boxes,
  }
}

const layoutDiagram = ({ diagram, left }) => {
  const width = Math.max(...diagram.rows.map(rowWidth))
  const title = textElement({
    id: `dt-${hashSeed(`${diagram.title}-${left}`)}`,
    text: diagram.title,
    box: { x: left, y: FLOW_TOP - 46, width, height: 26 },
    fontSize: 20,
    containerId: null,
    colors: { stroke: '#1e1e1e' },
    align: 'left',
  })
  const rows = diagram.rows.reduce(
    (state, row) => {
      const placed = row.reduce(
        (rowState, item) => {
          const laidOut = layoutFlowItem({ item, x: rowState.x, y: state.y })
          return {
            x: rowState.x + itemSize(item).width + FLOW_NODE_GAP,
            elements: [...rowState.elements, ...laidOut.elements],
            boxes: [...rowState.boxes, ...laidOut.boxes],
          }
        },
        { x: left + (width - rowWidth(row)) / 2, elements: [], boxes: [] },
      )
      return {
        y: state.y + Math.max(...row.map((item) => itemSize(item).height)) + FLOW_ROW_GAP,
        elements: [...state.elements, ...placed.elements],
        boxes: [...state.boxes, ...placed.boxes],
      }
    },
    { y: FLOW_TOP, elements: [], boxes: [] },
  )
  return { elements: [title, ...rows.elements], boxes: rows.boxes, width }
}

const buildFlow = (spec) => {
  const diagrams = spec.diagrams.reduce(
    (state, diagram) => {
      const laidOut = layoutDiagram({ diagram, left: state.left })
      return {
        left: state.left + laidOut.width + FLOW_DIAGRAM_GAP,
        elements: [...state.elements, ...laidOut.elements],
        boxes: [...state.boxes, ...laidOut.boxes],
      }
    },
    { left: 0, elements: [], boxes: [] },
  )
  const boxesById = new Map(diagrams.boxes)
  const edges = spec.diagrams
    .flatMap((diagram) => diagram.edges ?? [])
    .map((edge, index) =>
      layoutEdge({
        edge: { ...edge, kind: edge.dashed ? 'link' : 'flow' },
        index,
        boxesById,
      }),
    )
  const title = textElement({
    id: 'title',
    text: spec.title ?? 'Feature',
    box: { x: 0, y: 0, width: 900, height: 36 },
    fontSize: 28,
    containerId: null,
    colors: COLORS.gray,
    align: 'left',
  })
  const legend = textElement({
    id: 'legend',
    text: 'gray: stays · green: new · orange: changes / merge · red dashed: goes away · blue: shared · dashed arrow: uses a helper',
    box: { x: 0, y: 38, width: 1000, height: 18 },
    fontSize: 14,
    containerId: null,
    colors: COLORS.gray,
    align: 'left',
  })
  return {
    type: 'excalidraw',
    version: 2,
    source: 'https://excalidraw.com',
    elements: bindArrowsToNodes(
      [title, legend, ...diagrams.elements, ...edges.flatMap((laidOut) => laidOut.elements)],
      edges.flatMap((laidOut) => laidOut.binds),
    ),
    appState: { viewBackgroundColor: '#ffffff', gridSize: null },
    files: {},
  }
}

// Reads boxes and arrows, also ones the user drew or recolored by hand.
const readFlow = (live) => {
  const textOf = new Map(
    live
      .filter((element) => element.type === 'text' && element.containerId)
      .map((element) => [element.containerId, element.text]),
  )
  const boxes = live
    .filter((element) => ['rectangle', 'ellipse', 'diamond'].includes(element.type) && textOf.has(element.id))
    .sort((a, b) => a.x - b.x || a.y - b.y)
  const groups = live.filter((element) => element.customData?.flowGroup)
  const describe = (box) => {
    const status = statusFromColor(box)
    const group = groups.find((frame) => contains(frame, box))?.customData.flowGroup
    return `${textOf.get(box.id).replaceAll('\n', ' ')}${group ? ` (in ${group})` : ''}${
      status === 'same' ? '' : ` [${STATUS_LABELS[status]}]`
    }`
  }
  const label = (id) => textOf.get(id)?.split('\n').find((line) => !line.startsWith('«')) ?? '(unbound)'
  const arrows = live
    .filter((element) => element.type === 'arrow')
    .map(
      (arrow) =>
        `- ${label(arrow.startBinding?.elementId)} ${arrow.strokeStyle === 'dashed' ? '-.->' : '-->'} ${label(
          arrow.endBinding?.elementId,
        )}`,
    )
  return ['# Boxes', ...boxes.map((box) => `- ${describe(box)}`), '', '# Arrows', ...arrows].join('\n')
}

const build = (spec) => (spec.diagrams ? buildFlow(spec) : buildTree(spec))

const contains = (outer, inner) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height

const isRed = (element) => element.strokeColor?.toLowerCase() === VIOLATION.stroke

// Tree whiteboard: arrows go parent -> child. Dashed arrows marked as links are shared use.
const readTree = (live) => {
  const textOf = new Map(
    live
      .filter((element) => element.type === 'text' && element.containerId)
      .map((element) => [element.containerId, element.text]),
  )
  const nodes = live.filter((element) => element.type === 'rectangle' && textOf.has(element.id))
  const arrows = live.filter((element) => element.type === 'arrow')
  const isLink = (arrow) => arrow.customData?.edgeKind === 'link'
  const childArrows = arrows.filter((arrow) => !isLink(arrow))
  const label = (id) => textOf.get(id)?.replaceAll('\n', ' ') ?? '(unbound)'
  const redMark = (element) => (isRed(element) ? '  [VIOLATION]' : '')
  const childrenOf = (id) =>
    childArrows
      .filter((arrow) => arrow.startBinding?.elementId === id)
      .map((arrow) => nodes.find((node) => node.id === arrow.endBinding?.elementId))
      .filter(Boolean)
      .sort((a, b) => a.y - b.y)
  const hasParent = new Set(childArrows.map((arrow) => arrow.endBinding?.elementId))
  const lines = (node, depth, seen) =>
    seen.has(node.id)
      ? []
      : [
          `${'  '.repeat(depth)}- ${label(node.id)}${redMark(node)}`,
          ...childrenOf(node.id).flatMap((child) => lines(child, depth + 1, new Set([...seen, node.id]))),
        ]
  const roots = nodes.filter((node) => !hasParent.has(node.id)).sort((a, b) => a.y - b.y || a.x - b.x)
  const links = arrows
    .filter(isLink)
    .map(
      (arrow) =>
        `- ${label(arrow.startBinding?.elementId)} -> ${label(arrow.endBinding?.elementId)}${
          textOf.get(arrow.id) ? ` (${textOf.get(arrow.id)})` : ''
        }`,
    )
  return [
    '# Tree (feature -> code places and data stores)',
    ...roots.flatMap((root) => lines(root, 0, new Set())),
    '',
    '# Shared use (dashed arrows)',
    ...links,
  ].join('\n')
}

// Flow pictures and hand-drawn boxes are read as boxes and arrows; blueprints as a tree.
const read = (scene) => {
  const live = scene.elements.filter((element) => !element.isDeleted)
  const isTree = live.some((element) => element.type === 'arrow' && element.customData?.edgeKind === 'child')
  return isTree ? readTree(live) : readFlow(live)
}

const [command, input, output] = process.argv.slice(2)
const commands = {
  build: () => {
    if (!output) throw new Error('Usage: excalidraw.mjs build <spec.json> <out.excalidraw>')
    writeFileSync(output, `${JSON.stringify(build(JSON.parse(readFileSync(input, 'utf8'))), null, 2)}\n`)
    console.log(`Wrote ${output}`)
  },
  read: () => console.log(read(JSON.parse(readFileSync(input, 'utf8')))),
}

if (!commands[command] || !input) {
  console.error('Usage: excalidraw.mjs build <spec.json> <out.excalidraw> | read <file.excalidraw>')
  process.exit(1)
}
commands[command]()
