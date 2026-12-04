import { matchPath, matchRoutes } from 'react-router'

export interface AdminPathCandidate {
  path: string
  name?: string
}

export interface FindBestAdminPathOptions {
  routeName?: string
}

function isRootPath(path: string): boolean {
  return path === '/' || path === ''
}

function patternScore(pattern: string): number {
  return pattern
    .split('/')
    .filter(Boolean)
    .reduce((score, segment) => score + 1000 + (segment === '*' ? 1 : segment.startsWith(':') ? 10 : 100), 0)
}

function staticPathSegments(path: string): string[] {
  const segments: string[] = []
  for (const segment of path.split('/').filter(Boolean)) {
    if (segment === '*' || segment.startsWith(':'))
      break
    segments.push(segment)
  }
  return segments
}

function nameSegments(name?: string): string[] {
  return name ? name.split('.').filter(Boolean) : []
}

function sharedPrefixLength(left: readonly string[], right: readonly string[]): number {
  let count = 0
  while (count < left.length && count < right.length && left[count] === right[count])
    count++
  return count
}

function isIndexMenuName(name?: string): boolean {
  if (!name)
    return false
  const last = name.split('.').at(-1)
  return last === 'list' || last === 'index'
}

export function findAdminRouteMatch<T extends AdminPathCandidate>(candidates: readonly T[], pathname: string): T | undefined {
  const routes = candidates.map((candidate, index) => ({ id: String(index), path: candidate.path }))
  const match = matchRoutes(routes, pathname)?.at(-1)
  return match ? candidates[Number(match.route.id)] : undefined
}

export function findBestAdminPath<T extends AdminPathCandidate>(
  candidates: readonly T[],
  pathname: string,
  options?: FindBestAdminPathOptions,
): T | undefined {
  // 1. Exact route match (static, dynamic :param, or splat *).
  const routeMatch = findAdminRouteMatch(candidates, pathname)
  if (routeMatch)
    return routeMatch

  // 2. Strict non-root path prefix match (e.g. /orders/create -> /orders).
  const prefixMatch = candidates
    .filter(candidate => !isRootPath(candidate.path))
    .map(candidate => ({ candidate, match: matchPath({ path: candidate.path, end: false }, pathname) }))
    .filter(result => result.match !== null)
    .sort((left, right) => {
      const matchedLength = right.match!.pathname.length - left.match!.pathname.length
      if (matchedLength !== 0)
        return matchedLength
      const specificity = patternScore(right.candidate.path) - patternScore(left.candidate.path)
      if (specificity !== 0)
        return specificity
      return right.candidate.path.length - left.candidate.path.length
    })
    .at(0)
    ?.candidate
  if (prefixMatch)
    return prefixMatch

  const targetName = nameSegments(options?.routeName)
  const targetPath = staticPathSegments(pathname)

  // 3. Same-resource route-name hierarchy match (shared dot-segments >= 2,
  // e.g. report.definition.create -> report.definition.list).
  if (targetName.length >= 2) {
    const resourceMatch = candidates
      .map((candidate, index) => {
        const candidatePath = staticPathSegments(candidate.path)
        return {
          candidate,
          index,
          sharedName: sharedPrefixLength(nameSegments(candidate.name), targetName),
          sharedPath: sharedPrefixLength(candidatePath, targetPath),
          isIndex: isIndexMenuName(candidate.name) ? 1 : 0,
          pathLength: candidatePath.length,
        }
      })
      .filter(entry => entry.sharedName >= 2)
      .sort((left, right) =>
        (right.sharedName - left.sharedName)
        || (right.sharedPath - left.sharedPath)
        || (right.isIndex - left.isIndex)
        || (left.pathLength - right.pathLength)
        || (left.index - right.index),
      )
      .at(0)
      ?.candidate
    if (resourceMatch)
      return resourceMatch
  }

  // 4. Upward URL path ancestor match (shared leading static segments >= 1,
  // e.g. /orders/create -> /orders/list or /system/notices -> /system/*).
  if (targetPath.length >= 1) {
    const ancestorMatch = candidates
      .map((candidate, index) => {
        if (isRootPath(candidate.path))
          return undefined
        const candidatePath = staticPathSegments(candidate.path)
        const sharedPath = sharedPrefixLength(candidatePath, targetPath)
        if (sharedPath < 1)
          return undefined
        return {
          candidate,
          index,
          sharedPath,
          sharedName: targetName.length > 0 ? sharedPrefixLength(nameSegments(candidate.name), targetName) : 0,
          isIndex: isIndexMenuName(candidate.name) ? 1 : 0,
          pathLength: candidatePath.length,
        }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== undefined)
      .sort((left, right) =>
        (right.sharedPath - left.sharedPath)
        || (right.sharedName - left.sharedName)
        || (right.isIndex - left.isIndex)
        || (left.pathLength - right.pathLength)
        || (left.index - right.index),
      )
      .at(0)
      ?.candidate
    if (ancestorMatch)
      return ancestorMatch
  }

  // 5. Root '/' fallback when no closer menu association exists.
  return candidates.find(candidate => isRootPath(candidate.path) && matchPath({ path: candidate.path, end: false }, pathname) !== null)
}
