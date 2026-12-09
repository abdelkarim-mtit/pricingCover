import { Outlet } from 'react-router-dom'
import { color } from '../theme/tokens'
import { Sidebar } from './Sidebar'
import { XStack, YStack } from './ui'

/** Two-column shell: fixed sidebar + scrollable, centered content area. */
export function AppLayout() {
  return (
    <XStack minHeight="100vh" backgroundColor={color('bg')}>
      <Sidebar />
      <YStack flex={1} height="100vh" overflow="scroll">
        <YStack
          width="100%"
          maxWidth={1120}
          alignSelf="center"
          padding={28}
          gap={24}
        >
          <Outlet />
        </YStack>
      </YStack>
    </XStack>
  )
}
