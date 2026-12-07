'use client'

import { useMemo } from 'react'
import parse, {
  domToReact,
  Element,
  type DOMNode,
  type HTMLReactParserOptions,
} from 'html-react-parser'

import { ProtectedFileLink } from '@/components/shared/ProtectedFileLink'
import { ProtectedImage } from '@/components/shared/ProtectedImage'
import { ReadOnlyCodeBlock } from '@/components/shared/tiptap/ReadOnlyCodeBlock'
import { parseProtectedFileReference } from '@/lib/files/parse-protected-file-reference'
import { sanitizeInlineHtml, sanitizeRichHtml } from '@/lib/security/sanitize-html'
import { cn } from '@/lib/utils'

type SanitizedHtmlProps = {
  html: string
  className?: string
  variant?: 'rich' | 'inline'
}

function readNodeText(node: DOMNode): string {
  if (node.type === 'text') return node.data
  if ('children' in node) return (node.children as DOMNode[]).map(readNodeText).join('')
  return ''
}

function findElement(node: DOMNode, tagName: string): Element | null {
  if (node.type === 'tag') {
    const element = node as Element
    if (element.name === tagName) return element
  }
  if ('children' in node) {
    for (const child of (node.children as DOMNode[])) {
      const found = findElement(child, tagName)
      if (found) return found
    }
  }
  return null
}

function readLanguage(codeNode: Element | null): string | null {
  const className = codeNode?.attribs.class ?? ''
  const match = className.match(/(?:^|\s)language-([^\s]+)/)
  return match?.[1] ?? null
}

function renderRichHtml(clean: string) {
  const options: HTMLReactParserOptions = {
    replace: (domNode) => {
      if (domNode.type !== 'tag') return

      if (domNode.name === 'pre') {
        const codeNode = findElement(domNode, 'code')
        const code = codeNode ? readNodeText(codeNode) : readNodeText(domNode)
        const title = domNode.attribs['data-code-title'] ?? null
        return (
          <ReadOnlyCodeBlock
            code={code}
            language={readLanguage(codeNode)}
            title={title}
          />
        )
      }

      if (domNode.name === 'img') {
        const {
          src,
          alt,
          width,
          height,
          class: className,
          title,
          'data-align': dataAlign,
        } = domNode.attribs
        if (!src) return
        return (
          <ProtectedImage
            src={src}
            alt={alt}
            width={width}
            height={height}
            className={className}
            title={title}
            data-align={dataAlign ?? undefined}
          />
        )
      }

      if (domNode.name === 'a') {
        const { href, class: className, title } = domNode.attribs
        if (!href || !parseProtectedFileReference(href)) return
        return (
          <ProtectedFileLink href={href} className={className} fileName={title}>
            {domToReact(domNode.children as DOMNode[], options)}
          </ProtectedFileLink>
        )
      }
    },
  }

  return parse(clean, options)
}

export function SanitizedHtml({ html, className, variant = 'rich' }: SanitizedHtmlProps) {
  const clean = useMemo(
    () => (variant === 'inline' ? sanitizeInlineHtml(html) : sanitizeRichHtml(html)),
    [html, variant],
  )
  const parsed = useMemo(
    () => (variant === 'rich' ? renderRichHtml(clean) : null),
    [clean, variant],
  )

  if (variant === 'inline') {
    return <div className={cn(className)} dangerouslySetInnerHTML={{ __html: clean }} />
  }

  return <div className={cn(className)}>{parsed}</div>
}
