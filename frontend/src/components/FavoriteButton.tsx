import { Heart } from 'lucide-react'
import { useToggleFavorite } from '../hooks/useFavorites'
import { color } from '../theme/tokens'
import { View } from './ui'

/** Heart toggle used on listing cards and the details page. */
export function FavoriteButton({
  listingId,
  isFavorite,
  size = 20,
}: {
  listingId: string
  isFavorite: boolean
  size?: number
}) {
  const toggle = useToggleFavorite()

  return (
    <View
      onPress={(event: { stopPropagation?: () => void }) => {
        // Avoid triggering the parent card navigation.
        event.stopPropagation?.()
        toggle.mutate({ listingId, isFavorite })
      }}
      cursor="pointer"
      padding={6}
      borderRadius={999}
      backgroundColor={{ hover: color('surfaceAlt') }}
      aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
    >
      <Heart
        size={size}
        color={isFavorite ? 'var(--pc-danger)' : 'currentColor'}
        fill={isFavorite ? 'var(--pc-danger)' : 'none'}
      />
    </View>
  )
}
