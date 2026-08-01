'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'

type SettingsMenuProps = {
  showRewardsCatalog?: boolean
}

export function SettingsMenu({ showRewardsCatalog = false }: SettingsMenuProps) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div className="settings-menu" ref={rootRef}>
      <button
        type="button"
        className="settings-menu__trigger"
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        Settings
      </button>
      {open ? (
        <ul id={menuId} className="settings-menu__list" role="menu">
          <li role="none">
            <Link
              role="menuitem"
              href="/settings/members"
              className="settings-menu__item"
              onClick={() => setOpen(false)}
            >
              Family & invites
            </Link>
          </li>
          {showRewardsCatalog ? (
            <li role="none">
              <Link
                role="menuitem"
                href="/settings/rewards"
                className="settings-menu__item"
                onClick={() => setOpen(false)}
              >
                Rewards catalog
              </Link>
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  )
}
