import {
  Activity,
  Heart,
  LayoutDashboard,
  LineChart,
  LogOut,
  Moon,
  Search,
  Settings,
  Sun,
  type LucideIcon,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { APP_NAME } from '../config/app'
import { useAuth } from '../hooks/useAuth'
import { useColorScheme } from '../theme/ThemeProvider'
import { Separator, Text, XStack, YStack } from './ui'

type NavEntry = { to: string; label: string; icon: LucideIcon }

const NAV_ITEMS: NavEntry[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/favorites', label: 'Favorites', icon: Heart },
  { to: '/monitoring', label: 'Monitoring', icon: Activity },
  { to: '/price-history', label: 'Price history', icon: LineChart },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function NavItem({ to, label, icon: Icon }: NavEntry) {
  return (
    <NavLink to={to} end={to === '/'} style={{ textDecoration: 'none' }}>
      {({ isActive }) => (
        <XStack
          alignItems="center"
          gap={10}
          paddingVertical={9}
          paddingHorizontal={12}
          borderRadius={10}
          color={isActive ? '$accent-color' : '$color'}
          backgroundColor={{
            base: isActive ? '$accent-background' : 'transparent',
            hover: isActive ? '$accent-background' : '$background-hover',
          }}
          cursor="pointer"
        >
          <Icon size={18} color="currentColor" />
          <Text
            color={isActive ? '$accent-color' : '$color'}
            fontWeight={isActive ? '600' : '500'}
            fontSize={14}
          >
            {label}
          </Text>
        </XStack>
      )}
    </NavLink>
  )
}

export function Sidebar() {
  const { user, signOut } = useAuth()
  const { scheme, toggle } = useColorScheme()

  return (
    <YStack
      width={244}
      flexShrink={0}
      height="100vh"
      padding={16}
      gap={4}
      borderRightWidth={1}
      borderRightColor="$border-color"
      backgroundColor="$background"
    >
      <XStack alignItems="center" gap={8} paddingHorizontal={8} paddingVertical={10}>
        <Text fontSize={20} fontWeight="800" color="$color">
          pricing
        </Text>
        <Text fontSize={20} fontWeight="800" color="$accent-background">
          Cover
        </Text>
      </XStack>

      <Separator marginVertical={8} />

      <YStack gap={4} flex={1}>
        {NAV_ITEMS.map((item) => (
          <NavItem key={item.to} {...item} />
        ))}
      </YStack>

      <Separator marginVertical={8} />

      <XStack
        alignItems="center"
        gap={10}
        paddingVertical={9}
        paddingHorizontal={12}
        borderRadius={10}
        color="$color"
        cursor="pointer"
        backgroundColor={{ hover: '$background-hover' }}
        onPress={toggle}
      >
        {scheme === 'dark' ? (
          <Sun size={18} color="currentColor" />
        ) : (
          <Moon size={18} color="currentColor" />
        )}
        <Text color="$color" fontSize={14} fontWeight="500">
          {scheme === 'dark' ? 'Light mode' : 'Dark mode'}
        </Text>
      </XStack>

      <XStack
        alignItems="center"
        gap={10}
        paddingVertical={9}
        paddingHorizontal={12}
        borderRadius={10}
        color="$color"
        cursor="pointer"
        backgroundColor={{ hover: '$background-hover' }}
        onPress={() => void signOut()}
      >
        <LogOut size={18} color="currentColor" />
        <Text color="$color" fontSize={14} fontWeight="500">
          Sign out
        </Text>
      </XStack>

      {user?.email ? (
        <Text
          fontSize={12}
          color="$color-10"
          paddingHorizontal={12}
          paddingTop={4}
          numberOfLines={1}
        >
          {user.email}
        </Text>
      ) : null}

      <Text fontSize={11} color="$color-9" paddingHorizontal={12} paddingTop={2}>
        {APP_NAME}
      </Text>
    </YStack>
  )
}
