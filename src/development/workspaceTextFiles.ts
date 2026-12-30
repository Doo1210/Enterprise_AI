export function validWorkspaceEntryName(name: string) {
  return !!name && !/[<>:"/\\|?*\x00-\x1f\x7f]/.test(name) && !name.endsWith('.')
    && !/^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(name)
}
const codeExtensions = 'txt md mdx ts tsx js jsx cts mts cjs mjs vue svelte json jsonc yaml yml toml ini css scss less html htm xml svg csv tsv graphql proto sql py rb php java kt go rs swift cs cpp c h sh ps1 bat gradle properties'.split(' ')
export const workspaceTextFileAccept = codeExtensions.map(extension => `.${extension}`).concat('.gitignore', '.dockerignore', '.editorconfig', '.env.example').join(',')
const textNames = new Set(['readme', 'license', 'dockerfile', 'makefile', '.gitignore', '.dockerignore', '.editorconfig', '.env.example'])

export function isWorkspaceTextFileName(name: string) {
  const normalized = name.toLowerCase()
  return textNames.has(normalized) || codeExtensions.some(extension => normalized.endsWith(`.${extension}`))
}

export const workspaceFileSizeLimit = 1024 * 1024
export const workspaceTotalSizeLimit = 2 * workspaceFileSizeLimit
