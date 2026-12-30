export interface CodingReference { offset?: number; path: string; start: number; end: number; text: string }
export function codingFileName(path: string) { return path.split('/').at(-1) ?? path }

export function codingLanguage(path: string) {
  if (/\.[cm]?[jt]sx?$/.test(path)) return /\.[cm]?tsx?$/.test(path) ? 'TypeScript' : 'JavaScript'
  if (path.endsWith('.vue')) return 'Vue'
  if (path.endsWith('.html')) return 'HTML'
  if (path.endsWith('.css')) return 'CSS'
  if (path.endsWith('.json')) return 'JSON'
  if (path.endsWith('.md')) return 'Markdown'
  return '纯文本'
}

export function codingFileMark(path: string) {
  const marks: Record<string, string> = { TypeScript: 'TS', JavaScript: 'JS', Markdown: 'MD', JSON: '{}', Vue: 'V', HTML: '<>', CSS: '#' }
  return marks[codingLanguage(path)] ?? '·'
}

interface CodingTreeEntry { path: string; name: string; depth: number; folder: boolean }
export function codingTree(paths: string[], closed: Set<string>, folders: string[]) {
  const tree = new Map<string, CodingTreeEntry>()
  const folderPaths = new Set(folders)
  for (const path of [...folders, ...paths]) {
    const parts = path.split('/')
    for (const [index, name] of parts.entries()) {
      const key = parts.slice(0, index + 1).join('/')
      if (!tree.has(key)) tree.set(key, { path: key, name, depth: index, folder: index < parts.length - 1 || folderPaths.has(key) })
      if (closed.has(key)) break
    }
  }
  return [...tree.values()].sort((left, right) => {
    const first = left.path.split('/')
    const second = right.path.split('/')
    const index = first.findIndex((part, i) => part !== second[i])
    if (index < 0 || second[index] === undefined) return first.length - second.length
    const leftFolder = index < first.length - 1 || left.folder
    const rightFolder = index < second.length - 1 || right.folder
    return Number(rightFolder) - Number(leftFolder) || first[index]!.localeCompare(second[index]!)
  })
}

export function codingSearch(files: Record<string, string>, query: string) {
  const term = query.trim().toLowerCase()
  if (!term) return []
  return Object.entries(files).flatMap(([path, text]) => {
    const hits = text.split('\n').flatMap((line, index) => {
      const column = line.toLowerCase().indexOf(term)
      return column < 0 ? [] : [{ path, line: index + 1, column, preview: line.trim().slice(0, 140) }]
    })
    return !hits.length && path.toLowerCase().includes(term) ? [{ path, line: 0, column: 0, preview: '' }] : hits
  }).slice(0, 80)
}

type DiffKind = 'same' | 'added' | 'removed'
interface CodingDiffLine { kind: DiffKind; text: string; left?: number; right?: number }
export function codingDiff(before: string, after: string): CodingDiffLine[] {
  const oldLines = before ? before.split('\n') : []
  const newLines = after ? after.split('\n') : []
  if (oldLines.length * newLines.length > 360_000) {
    return [
      ...oldLines.map((text, index) => ({ kind: 'removed' as const, text, left: index + 1 })),
      ...newLines.map((text, index) => ({ kind: 'added' as const, text, right: index + 1 })),
    ]
  }
  const lengths = Array.from({ length: oldLines.length + 1 }, () => new Int32Array(newLines.length + 1))
  for (let i = oldLines.length - 1; i >= 0; i--) {
    for (let j = newLines.length - 1; j >= 0; j--) {
      lengths[i]![j] = oldLines[i] === newLines[j] ? lengths[i + 1]![j + 1]! + 1 : Math.max(lengths[i + 1]![j]!, lengths[i]![j + 1]!)
    }
  }
  const rows: CodingDiffLine[] = []
  let i = 0
  let j = 0
  while (i < oldLines.length || j < newLines.length) {
    if (i < oldLines.length && j < newLines.length && oldLines[i] === newLines[j]) {
      rows.push({ kind: 'same', text: oldLines[i]!, left: ++i, right: ++j })
    } else if (i < oldLines.length && (j === newLines.length || lengths[i + 1]![j]! >= lengths[i]![j + 1]!)) {
      rows.push({ kind: 'removed', text: oldLines[i]!, left: ++i })
    } else {
      rows.push({ kind: 'added', text: newLines[j]!, right: ++j })
    }
  }
  return rows
}
