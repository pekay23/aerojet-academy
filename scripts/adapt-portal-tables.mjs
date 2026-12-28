// Annotate straightforward tables for the small-screen card layout.
// Complex tables are deliberately left for individual review.
import ts from 'typescript'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const write = process.argv.includes('--write')
const roots = ['app/staff', 'app/student', 'app/instructor', 'app/applicant', 'app/examiner', 'app/(public)']
let count = 0
async function visitDirectory(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) { await visitDirectory(path); continue }
    if (!path.endsWith('.tsx')) continue
    if (path.includes('/shortlisting/')) continue // Already has a dedicated card view.
    const source = await readFile(path, 'utf8')
    if (!source.includes('<table') && !(source.includes('<Table') && source.includes('@/components/ui/table'))) continue
    const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const edits = []
    const aliases = { Table: 'table', TableHeader: 'thead', TableBody: 'tbody', TableRow: 'tr', TableHead: 'th', TableCell: 'td' }
    const tag = node => {
      if (!ts.isJsxElement(node)) return ''
      const name = node.openingElement.tagName.getText(ast)
      return aliases[name] ?? name
    }
    const children = node => node.children.filter(ts.isJsxElement)
    const attr = (node, name) => node.openingElement.attributes.properties.find(p => ts.isJsxAttribute(p) && p.name.getText(ast) === name)
    function label(node, index, total) {
      if (tag(node) === 'SortHeader') {
        const value = attr(node, 'label')?.initializer
        return value && ts.isStringLiteral(value) ? value.text : null
      }
      if (tag(node) !== 'th') return null
      const readText = n => ts.isJsxText(n) ? n.text.trim() : ts.isJsxElement(n) ? n.children.map(readText).filter(Boolean).join(' ') : ''
      const text = node.children.map(readText).filter(Boolean).join(' ')
      return text || (node.children.some(ts.isJsxExpression) ? null : index === total - 1 ? 'Actions' : 'Select')
    }
    function inspect(node) {
      if (ts.isJsxElement(node) && tag(node) === 'table' && !attr(node, 'data-responsive-table')) {
        const sections = children(node)
        const head = sections.find(n => tag(n) === 'thead')
        const body = sections.find(n => tag(n) === 'tbody')
        const headRows = head && children(head).filter(n => tag(n) === 'tr')
        if (headRows?.length === 1 && body) {
          const headers = headRows[0].children.filter(n => ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n))
          const labels = headers.map((n, index) => {
            if (ts.isJsxSelfClosingElement(n) && ['SortHeader', 'SortableTh'].includes(n.tagName.getText(ast))) {
              const a = n.attributes.properties.find(p => ts.isJsxAttribute(p) && p.name.getText(ast) === 'label')
              return a?.initializer && ts.isStringLiteral(a.initializer) ? a.initializer.text : null
            }
            return label(n, index, headers.length)
          })
          const rows = []
          function findRows(n) {
            if (ts.isJsxElement(n) && tag(n) === 'tr') { rows.push(n); return }
            ts.forEachChild(n, findRows)
          }
          findRows(body)
          const dataRows = rows.map(r => children(r)).filter(c => c.length === labels.length && c.every(n => tag(n) === 'td' && !attr(n, 'colSpan') && !attr(n, 'rowSpan')))
          // Require a uniform data row and avoid complex nested tables.
          if (labels.length >= 2 && labels.every(Boolean) && dataRows.length && !node.getText(ast).slice(7).includes('<table')) {
            edits.push([node.openingElement.tagName.end, ' data-responsive-table="cards"'])
            for (const cells of dataRows) cells.forEach((cell, i) => edits.push([cell.openingElement.tagName.end, ` data-cell-label=${JSON.stringify(labels[i])}`]))
            count++
          }
        }
      }
      ts.forEachChild(node, inspect)
    }
    inspect(ast)
    if (edits.length) {
      console.log(path)
      if (write) {
        let output = source
        for (const [offset, value] of edits.sort((a, b) => b[0] - a[0])) output = output.slice(0, offset) + value + output.slice(offset)
        await writeFile(path, output)
      }
    }
  }
}
for (const root of roots) await visitDirectory(root)
console.log(`${count} tables ${write ? 'annotated' : 'eligible'}`)
