import { clsx, type ClassValue } from './clsx.ts'

/**
 * Removes duplicate whitespace-separated class tokens while preserving order.
 * This is intentionally not a Tailwind conflict resolver.
 */
export function simpleMerge(...classes: string[]): string {
  const uniqueClasses = new Set<string>()

  for (const value of classes) {
    for (const token of value.trim().split(/\s+/)) {
      if (token) uniqueClasses.add(token)
    }
  }

  return Array.from(uniqueClasses).join(' ')
}

/** Combines conditional class values and removes exact duplicate tokens. */
export function cn(...inputs: ClassValue[]): string {
  return simpleMerge(clsx(...inputs))
}
