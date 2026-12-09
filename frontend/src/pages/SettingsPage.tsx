import { useEffect, useState } from 'react'
import { PageHeader } from '../components/common'
import { CountryCheckboxes } from '../components/filters'
import {
  Badge,
  Button,
  Card,
  Field,
  Heading,
  Input,
  Muted,
  Separator,
  Text,
  XStack,
  YStack,
} from '../components/ui'
import { DEFAULT_CURRENCY, DEFAULT_LOCATION } from '../config/app'
import { useAuth } from '../hooks/useAuth'
import { useProfile, useUpdateProfile } from '../hooks/useProfile'
import { useMarketplaces } from '../hooks/useReference'
import { errorMessage } from '../lib/errors'
import { useColorScheme } from '../theme/ThemeProvider'
import { color } from '../theme/tokens'
import { settingsFormSchema } from '../types/forms'

function PreferencesCard() {
  const profile = useProfile()
  const updateProfile = useUpdateProfile()

  const [location, setLocation] = useState('')
  const [countries, setCountries] = useState<string[]>([])
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  // Load the profile into the form once it arrives.
  useEffect(() => {
    if (!profile.data) return
    setLocation(profile.data.default_location ?? DEFAULT_LOCATION.label)
    setCountries(profile.data.countries ?? [])
    setCurrency(profile.data.currency ?? DEFAULT_CURRENCY)
  }, [profile.data])

  const save = async () => {
    setError(null)
    setSaved(false)
    const parsed = settingsFormSchema.safeParse({
      default_location: location.trim(),
      countries,
      currency: currency.trim(),
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid input')
      return
    }
    try {
      await updateProfile.mutateAsync(parsed.data)
      setSaved(true)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Card gap={16}>
      <Heading level={3}>Location & sources</Heading>

      <Field label="Default location">
        <Input
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          placeholder={DEFAULT_LOCATION.label}
        />
      </Field>

      <Field label="Countries to watch">
        <CountryCheckboxes value={countries} onChange={setCountries} />
      </Field>

      <Field label="Currency">
        <Input
          value={currency}
          onChange={(event) => setCurrency(event.target.value.toUpperCase())}
          maxLength={3}
        />
      </Field>

      {error ? (
        <Text color={color('danger')} fontSize={13}>
          {error}
        </Text>
      ) : null}
      {saved ? (
        <Text color={color('success')} fontSize={13}>
          Settings saved.
        </Text>
      ) : null}

      <XStack>
        <Button onPress={save} disabled={updateProfile.isPending}>
          {updateProfile.isPending ? 'Saving…' : 'Save settings'}
        </Button>
      </XStack>
    </Card>
  )
}

function AccountCard() {
  const { user, updatePassword } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  const change = async () => {
    setError(null)
    setDone(false)
    if (password.length < 6) return setError('Password must be at least 6 characters.')
    if (password !== confirm) return setError('Passwords do not match.')
    setBusy(true)
    try {
      await updatePassword(password)
      setPassword('')
      setConfirm('')
      setDone(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card gap={16}>
      <Heading level={3}>Account</Heading>
      <Field label="Signed in as">
        <Text fontSize={14}>{user?.email ?? '—'}</Text>
      </Field>

      <Separator />

      <Text fontWeight="600" fontSize={14}>
        Change password
      </Text>
      <XStack gap={12} flexWrap="wrap">
        <YStack flex={1} minWidth={180}>
          <Field label="New password">
            <Input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Field>
        </YStack>
        <YStack flex={1} minWidth={180}>
          <Field label="Confirm password">
            <Input
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
          </Field>
        </YStack>
      </XStack>

      {error ? (
        <Text color={color('danger')} fontSize={13}>
          {error}
        </Text>
      ) : null}
      {done ? (
        <Text color={color('success')} fontSize={13}>
          Password updated.
        </Text>
      ) : null}

      <XStack>
        <Button variant="secondary" onPress={change} disabled={busy}>
          {busy ? 'Updating…' : 'Update password'}
        </Button>
      </XStack>
    </Card>
  )
}

function AppearanceCard() {
  const { scheme, setScheme } = useColorScheme()
  return (
    <Card gap={14}>
      <Heading level={3}>Appearance</Heading>
      <XStack gap={10}>
        <Button
          variant={scheme === 'light' ? 'primary' : 'secondary'}
          onPress={() => setScheme('light')}
        >
          Light
        </Button>
        <Button
          variant={scheme === 'dark' ? 'primary' : 'secondary'}
          onPress={() => setScheme('dark')}
        >
          Dark
        </Button>
      </XStack>
    </Card>
  )
}

function MarketplacesCard() {
  const marketplaces = useMarketplaces()
  return (
    <Card gap={12}>
      <Heading level={3}>Marketplaces</Heading>
      {(marketplaces.data?.length ?? 0) === 0 ? (
        <Muted fontSize={13}>
          No marketplaces configured yet. The collector seeds these on first run.
        </Muted>
      ) : (
        <YStack gap={8}>
          {marketplaces.data?.map((marketplace) => (
            <XStack key={marketplace.id} justifyContent="space-between" alignItems="center">
              <Text fontSize={14}>{marketplace.name}</Text>
              <Badge tone={marketplace.is_active ? 'success' : 'neutral'}>
                {marketplace.is_active ? 'Active' : 'Inactive'}
              </Badge>
            </XStack>
          ))}
        </YStack>
      )}
    </Card>
  )
}

export function SettingsPage() {
  return (
    <YStack gap={24}>
      <PageHeader title="Settings" subtitle="Configure your location, sources and account." />
      <PreferencesCard />
      <AppearanceCard />
      <AccountCard />
      <MarketplacesCard />
    </YStack>
  )
}
