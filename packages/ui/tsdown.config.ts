import { defineLumiPackage } from '../../config/tsdown.base.ts'

export default defineLumiPackage({
  entry: { 'index': 'src/react/index.ts', 'base-ui': 'src/base-ui.ts', 'designer': 'src/designer.ts', 'catalog': 'src/catalog.ts', 'charts': 'src/charts.tsx', 'agent': 'src/agent.tsx' },
  sourcemap: true,
  // Compact the published modules without renaming components or rewriting expressions.
  minify: { mangle: false, compress: false, removeWhitespace: true },
  outputOptions: {
    // The editor chunk imports the highlighter statically, and each editor
    // language chunk imports its grammar chunk statically, so their dynamic
    // imports get re-export facades. A `code-` prefix keeps the size budget's
    // `highlight-*`, `grammar-*` and `language-*` patterns on the one chunk
    // that holds each piece of code.
    chunkFileNames: (chunk) => {
      if (chunk.isDynamicEntry && chunk.facadeModuleId && !chunk.moduleIds.includes(chunk.facadeModuleId)) {
        if (chunk.facadeModuleId.includes('/src/code/'))
          return 'code-[name]-[hash].js'
        if (chunk.facadeModuleId.includes('/src/react/agent-registry'))
          return 'lazy-[name]-[hash].js'
      }
      if (!chunk.isDynamicEntry && chunk.name === 'code')
        return 'code-shared-[hash].js'
      if (!chunk.isDynamicEntry && chunk.name === 'agent')
        return 'agent-catalog-[hash].js'
      return '[name]-[hash].js'
    },
  },
})
