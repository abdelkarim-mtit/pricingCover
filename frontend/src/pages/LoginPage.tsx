import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Button, Card, Field, Input, Muted, Text, XStack, YStack } from '../components/ui'
import { color } from '../theme/tokens'
import { APP_NAME } from '../config/app'
import { useAuth } from '../hooks/useAuth'
import { errorMessage } from '../lib/errors'
import { loginFormSchema } from '../types/forms'

type Mode = 'signin' | 'reset'

export function LoginPage() {
  const { session, loading, signIn, requestPasswordReset } = useAuth()
  const navigate = useNavigate()

  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (!loading && session) return <Navigate to="/" replace />

  const submit = async () => {
    setError(null)
    setInfo(null)

    if (mode === 'reset') {
      if (!email) return setError('Enter your email first.')
      setSubmitting(true)
      try {
        await requestPasswordReset(email)
        setInfo('If that account exists, a password reset link is on its way.')
      } catch (err) {
        setError(errorMessage(err))
      } finally {
        setSubmitting(false)
      }
      return
    }

    const parsed = loginFormSchema.safeParse({ email, password })
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Invalid input')

    setSubmitting(true)
    try {
      await signIn(email, password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <XStack
      minHeight="100vh"
      alignItems="center"
      justifyContent="center"
      backgroundColor={color('bg')}
      padding={16}
    >
      <Card width="100%" maxWidth={380} gap={18}>
        <YStack gap={4}>
          <XStack alignItems="center" gap={6}>
            <Text fontSize={24} fontWeight="800" color={color('text')}>
              pricing
            </Text>
            <Text fontSize={24} fontWeight="800" color={color('accent')}>
              Cover
            </Text>
          </XStack>
          <Muted>
            {mode === 'signin'
              ? 'Sign in to your private account.'
              : 'Reset your password.'}
          </Muted>
        </YStack>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          <YStack gap={14}>
            <Field label="Email">
              <Input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
            </Field>

            {mode === 'signin' ? (
              <Field label="Password">
                <Input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                />
              </Field>
            ) : null}

            {error ? (
              <Text color={color('danger')} fontSize={13}>
                {error}
              </Text>
            ) : null}
            {info ? (
              <Text color={color('success')} fontSize={13}>
                {info}
              </Text>
            ) : null}

            <Button type="submit" block disabled={submitting} onPress={submit}>
              {submitting
                ? 'Please wait…'
                : mode === 'signin'
                  ? 'Sign in'
                  : 'Send reset link'}
            </Button>
          </YStack>
        </form>

        <XStack justifyContent="center">
          <Text
            fontSize={13}
            color={color('accent')}
            cursor="pointer"
            onPress={() => {
              setError(null)
              setInfo(null)
              setMode(mode === 'signin' ? 'reset' : 'signin')
            }}
          >
            {mode === 'signin' ? 'Forgot your password?' : 'Back to sign in'}
          </Text>
        </XStack>

        <Muted fontSize={12} textAlign="center">
          {APP_NAME} is a private app. There is no public sign-up.
        </Muted>
      </Card>
    </XStack>
  )
}
