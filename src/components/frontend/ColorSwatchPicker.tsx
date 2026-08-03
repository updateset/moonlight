'use client'

import { COLOR_OPTIONS } from '@/fields/color'

type ColorValue = (typeof COLOR_OPTIONS)[number]

type ColorSwatchPickerProps = {
  id: string
  name?: string
  value: ColorValue
  onChange: (color: ColorValue) => void
}

export function resolveColorOption(value: string | null | undefined): ColorValue {
  if (value && (COLOR_OPTIONS as readonly string[]).includes(value)) {
    return value as ColorValue
  }
  return COLOR_OPTIONS[0]
}

export function ColorSwatchPicker({ id, name = 'color', value, onChange }: ColorSwatchPickerProps) {
  const labelId = `${id}-label`

  return (
    <div className="auth-form__field">
      <span className="auth-form__field-label" id={labelId}>
        Color
      </span>
      <input type="hidden" name={name} value={value} />
      <div className="color-swatch-picker" role="radiogroup" aria-labelledby={labelId}>
        {COLOR_OPTIONS.map((colorValue) => {
          const selected = value === colorValue
          return (
            <button
              key={colorValue}
              type="button"
              className={
                selected
                  ? 'color-swatch-picker__swatch color-swatch-picker__swatch--selected'
                  : 'color-swatch-picker__swatch'
              }
              style={{ backgroundColor: colorValue }}
              aria-label={colorValue}
              aria-checked={selected}
              role="radio"
              onClick={() => onChange(colorValue)}
            />
          )
        })}
      </div>
    </div>
  )
}
