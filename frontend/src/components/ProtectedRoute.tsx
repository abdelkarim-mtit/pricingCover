import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { Spinner, YStack } from './ui'

/** Gate for authenticated routes: redirects to /login when signed out. */
export function ProtectedRoute() {
  const { session, loading } = useAuth()

  if (loading) {
    return (
      <YStack flex={1} alignItems="center" justifyContent="center" minHeight="100vh">
        <Spinner />
      </YStack>
    )
  }

  if (!session) return <Navigate to="/login" replace />

  return <Outlet />
}
