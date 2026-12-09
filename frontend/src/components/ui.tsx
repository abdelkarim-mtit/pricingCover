import { forwardRef, type ReactNode } from 'react'
import { Text as TamaguiText, View as TamaguiView } from '@tamagui/core'
import {
  border,
  color,
  fontSize,
  fontWeight,
  lineHeight,
  radius,
  size,
  space,
  state,
} from '../theme/tokens'

/*
 * Small, reusable UI building blocks shared across every screen.
 *
 * Layout + typography + buttons use Tamagui (themed via tokens).
 * Form controls are native elements styled in index.css so they stay simple
 * and reliable. Keep app-specific components out of this file.
 *
 * Every spacing/radius/size/colour below comes from src/theme/tokens.ts — the
 * single source of truth. No magic numbers here. Colours are referenced as
 * `var(--pc-*)` (via color()) so these components and the native form controls
 * in index.css draw from exactly one palette. See /DESIGN.md for the rules.
 *
 * Typing note: Tamagui resolves style tokens at runtime. We expose a permissive
 * compile-time surface for these primitives (web units, onPress, clause
 * objects, ...) so screens stay ergonomic. Application logic stays strictly
 * typed; only inline style props on these primitives are loose.
 *
 * Tamagui v3 uses per-property "clauses" for interaction states instead of the
 * old hoverStyle/pressStyle props, e.g. opacity={{ hover: 0.92, press: 0.85 }}.
 */

type BoxProps = { children?: ReactNode; [prop: string]: unknown }
type Box = (props: BoxProps) => ReactNode

const RawView = TamaguiView as unknown as Box
const RawText = TamaguiText as unknown as Box

// --- Layout primitives -------------------------------------------------------

export const View = RawView
export const Stack = RawView

export function YStack(props: BoxProps) {
  return <RawView flexDirection="column" {...props} />
}

export function XStack(props: BoxProps) {
  return <RawView flexDirection="row" {...props} />
}

export function Card(props: BoxProps) {
  return (
    <RawView
      backgroundColor={color('surface')}
      borderWidth={border.width}
      borderColor={color('border')}
      borderRadius={radius.lg}
      padding={space[4]}
      {...props}
    />
  )
}

export function Separator(props: BoxProps) {
  return (
    <RawView height={border.width} backgroundColor={color('border')} alignSelf="stretch" {...props} />
  )
}

// --- Typography --------------------------------------------------------------

export function Text(props: BoxProps) {
  return <RawText color={color('text')} {...props} />
}

// lineHeight must carry a unit: Tamagui/CSS treats a bare number as a
// multiplier (lineHeight 26 => 26 x fontSize), which blows up every heading.
const HEADING_SIZE: Record<number, { fontSize: number; lineHeight: string }> = {
  1: { fontSize: fontSize.xl, lineHeight: lineHeight.xl },
  2: { fontSize: fontSize.lg, lineHeight: lineHeight.lg },
  3: { fontSize: fontSize.md, lineHeight: lineHeight.md },
}

export function Heading({ level = 2, ...props }: BoxProps & { level?: 1 | 2 | 3 }) {
  return (
    <RawText
      color={color('text')}
      fontWeight={fontWeight.bold}
      {...HEADING_SIZE[level]}
      {...props}
    />
  )
}

export function Muted(props: BoxProps) {
  return <RawText color={color('muted')} fontSize={fontSize.body} {...props} />
}

// --- Spinner -----------------------------------------------------------------

export function Spinner() {
  return <span className="pc-spinner" role="status" aria-label="Loading" />
}

// --- Button ------------------------------------------------------------------

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANT_STYLE: Record<ButtonVariant, BoxProps> = {
  primary: { backgroundColor: color('accent') },
  secondary: {
    backgroundColor: 'transparent',
    borderWidth: border.width,
    borderColor: color('border'),
  },
  ghost: { backgroundColor: 'transparent' },
  danger: { backgroundColor: color('danger') },
}

const SIZE_STYLE: Record<ButtonSize, BoxProps> = {
  sm: { height: size.buttonSm, paddingHorizontal: space[3], borderRadius: radius.sm },
  md: { height: size.buttonMd, paddingHorizontal: space[4], borderRadius: radius.md },
  lg: { height: size.buttonLg, paddingHorizontal: space[5], borderRadius: radius.md },
}

const BUTTON_TEXT_COLOR: Record<ButtonVariant, string> = {
  primary: color('accentText'),
  secondary: color('text'),
  ghost: color('text'),
  danger: color('dangerText'),
}

type ButtonProps = {
  children: ReactNode
  variant?: ButtonVariant
  size?: ButtonSize
  block?: boolean
  disabled?: boolean
  onPress?: () => void
  type?: 'button' | 'submit'
}

export function Button({
  children,
  variant = 'primary',
  size: sizeProp = 'md',
  block,
  disabled,
  onPress,
}: ButtonProps) {
  return (
    <RawView
      flexDirection="row"
      alignItems="center"
      justifyContent="center"
      gap={space[2]}
      cursor="pointer"
      userSelect="none"
      {...VARIANT_STYLE[variant]}
      {...SIZE_STYLE[sizeProp]}
      width={block ? '100%' : undefined}
      opacity={
        disabled
          ? state.disabledOpacity
          : { hover: state.hoverOpacity, press: state.pressOpacity }
      }
      pointerEvents={disabled ? 'none' : undefined}
      onPress={disabled ? undefined : onPress}
    >
      {typeof children === 'string' ? (
        <RawText
          color={BUTTON_TEXT_COLOR[variant]}
          fontWeight={fontWeight.medium}
          fontSize={sizeProp === 'sm' ? fontSize.sm : fontSize.md}
        >
          {children}
        </RawText>
      ) : (
        children
      )}
    </RawView>
  )
}

// --- Badge -------------------------------------------------------------------

type BadgeTone = 'neutral' | 'accent' | 'success' | 'danger' | 'warning'

const BADGE_STYLE: Record<BadgeTone, { bg: string; color: string }> = {
  neutral: { bg: color('surfaceAlt'), color: color('text') },
  accent: { bg: color('accent'), color: color('accentText') },
  success: { bg: color('success'), color: color('successText') },
  danger: { bg: color('danger'), color: color('dangerText') },
  warning: { bg: color('warning'), color: color('warningText') },
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: BadgeTone
}) {
  const style = BADGE_STYLE[tone]
  return (
    <RawView
      alignSelf="flex-start"
      backgroundColor={style.bg}
      paddingVertical={space[1]}
      paddingHorizontal={space[2]}
      borderRadius={radius.pill}
    >
      <RawText color={style.color} fontSize={fontSize.xs} fontWeight={fontWeight.medium}>
        {children}
      </RawText>
    </RawView>
  )
}

// --- Form controls (native, styled in index.css) -----------------------------

export const Input = forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  (props, ref) => <input ref={ref} className="pc-input" {...props} />,
)
Input.displayName = 'Input'

export const TextArea = forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<'textarea'>
>((props, ref) => <textarea ref={ref} className="pc-textarea" {...props} />)
TextArea.displayName = 'TextArea'

export const Select = forwardRef<HTMLSelectElement, React.ComponentProps<'select'>>(
  (props, ref) => <select ref={ref} className="pc-select" {...props} />,
)
Select.displayName = 'Select'

export function Checkbox(props: React.ComponentProps<'input'>) {
  return <input type="checkbox" className="pc-checkbox" {...props} />
}

/** Label + optional error message wrapper for a form control. */
export function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: ReactNode
}) {
  return (
    <YStack gap={space[2]}>
      <Text fontSize={fontSize.sm} fontWeight={fontWeight.medium} color={color('muted')}>
        {label}
      </Text>
      {children}
      {error ? (
        <Text fontSize={fontSize.xs} color={color('danger')}>
          {error}
        </Text>
      ) : null}
    </YStack>
  )
}
