import { forwardRef, type ReactNode } from 'react'
import { Text as TamaguiText, View as TamaguiView } from '@tamagui/core'

/*
 * Small, reusable UI building blocks shared across every screen.
 *
 * Layout + typography + buttons use Tamagui (themed via tokens).
 * Form controls are native elements styled in index.css so they stay simple
 * and reliable. Keep app-specific components out of this file.
 *
 * Typing note: Tamagui resolves style tokens at runtime. We expose a permissive
 * compile-time surface for these primitives (web units, "$" tokens, onPress,
 * clause objects, ...) so screens stay ergonomic. Application logic stays
 * strictly typed; only inline style props on these primitives are loose.
 *
 * Tamagui v3 uses per-property "clauses" for interaction states instead of the
 * old hoverStyle/pressStyle props, e.g. backgroundColor={{ hover: '$x' }}.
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
      backgroundColor="$background"
      borderWidth={1}
      borderColor="$border-color"
      borderRadius={14}
      padding={16}
      {...props}
    />
  )
}

export function Separator(props: BoxProps) {
  return (
    <RawView height={1} backgroundColor="$border-color" alignSelf="stretch" {...props} />
  )
}

// --- Typography --------------------------------------------------------------

export function Text(props: BoxProps) {
  return <RawText color="$color" {...props} />
}

// lineHeight must carry a unit: Tamagui/CSS treats a bare number as a
// multiplier (lineHeight 26 => 26 x fontSize), which blows up every heading.
const HEADING_SIZE: Record<number, { fontSize: number; lineHeight: string }> = {
  1: { fontSize: 26, lineHeight: '32px' },
  2: { fontSize: 20, lineHeight: '26px' },
  3: { fontSize: 16, lineHeight: '22px' },
}

export function Heading({ level = 2, ...props }: BoxProps & { level?: 1 | 2 | 3 }) {
  return <RawText color="$color" fontWeight="700" {...HEADING_SIZE[level]} {...props} />
}

export function Muted(props: BoxProps) {
  return <RawText color="$color-10" fontSize={14} {...props} />
}

// --- Spinner -----------------------------------------------------------------

export function Spinner() {
  return <span className="pc-spinner" role="status" aria-label="Loading" />
}

// --- Button ------------------------------------------------------------------

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANT_STYLE: Record<ButtonVariant, BoxProps> = {
  primary: { backgroundColor: '$accent-background' },
  secondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '$border-color' },
  ghost: { backgroundColor: 'transparent' },
  danger: { backgroundColor: '$red-600' },
}

const SIZE_STYLE: Record<ButtonSize, BoxProps> = {
  sm: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8 },
  md: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10 },
  lg: { paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10 },
}

const BUTTON_TEXT_COLOR: Record<ButtonVariant, string> = {
  primary: '$accent-color',
  secondary: '$color',
  ghost: '$color',
  danger: 'white',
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
  size = 'md',
  block,
  disabled,
  onPress,
}: ButtonProps) {
  return (
    <RawView
      flexDirection="row"
      alignItems="center"
      justifyContent="center"
      gap={8}
      cursor="pointer"
      userSelect="none"
      {...VARIANT_STYLE[variant]}
      {...SIZE_STYLE[size]}
      width={block ? '100%' : undefined}
      opacity={disabled ? 0.5 : { hover: 0.92, press: 0.85 }}
      pointerEvents={disabled ? 'none' : undefined}
      onPress={disabled ? undefined : onPress}
    >
      {typeof children === 'string' ? (
        <RawText
          color={BUTTON_TEXT_COLOR[variant]}
          fontWeight="600"
          fontSize={size === 'sm' ? 13 : 15}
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
  neutral: { bg: '$color-3', color: '$color-11' },
  accent: { bg: '$accent-background', color: '$accent-color' },
  success: { bg: '$green-600', color: 'white' },
  danger: { bg: '$red-600', color: 'white' },
  warning: { bg: '$amber-500', color: 'black' },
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
      paddingVertical={3}
      paddingHorizontal={9}
      borderRadius={999}
    >
      <RawText color={style.color} fontSize={12} fontWeight="600">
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
    <YStack gap={6}>
      <Text fontSize={13} fontWeight="600" color="$color-10">
        {label}
      </Text>
      {children}
      {error ? (
        <Text fontSize={12} color="$red-600">
          {error}
        </Text>
      ) : null}
    </YStack>
  )
}
