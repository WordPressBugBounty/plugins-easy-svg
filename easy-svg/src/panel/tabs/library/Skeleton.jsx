import { Box, Card, Flex, HStack, SimpleGrid, Skeleton, Stack } from '@chakra-ui/react'
import { GRID_COLUMNS } from './helpers.js'

// Tiles as the grid lays them out: the trash while it loads and the next batch of icons wait in this shape.
export function SkeletonTiles({ count = 8 }) {
  return (
    <SimpleGrid data-skeleton-tiles templateColumns={GRID_COLUMNS} gap="3" aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} aspectRatio="1" borderRadius="forge" />
      ))}
    </SimpleGrid>
  )
}

// A rail row: its icon, its name, the count on the right.
function RailRowShape({ label }) {
  return (
    <HStack gap="3" h="12" px="4">
      <Skeleton w="5" h="5" borderRadius="sm" flexShrink="0" />
      <Skeleton h="3.5" w={label} borderRadius="sm" />
      <Skeleton h="5" w="6" borderRadius="sm" ms="auto" />
    </HStack>
  )
}

// The Library screen while it loads: the same frame as the loaded one, so nothing moves when the icons arrive.
export function SkeletonLibrary() {
  return (
    <Card.Root
      data-skeleton-library
      aria-hidden
      variant="outline"
      bg="transparent"
      borderWidth="0"
      borderRadius="0"
      boxShadow="none"
      mx={{ base: '-4', md: '-6' }}
      my={{ base: '-5', md: '-6' }}
      minH="calc(max(100vh - var(--esw-admin-bar), var(--esw-menu-h, 0px)) - {sizes.ui.header} - {sizes.ui.footer})"
      display="flex"
      flexDirection="column"
    >
      <Flex direction={{ base: 'column', lg: 'row' }} align="stretch" flex="1">
        <Box
          display={{ base: 'none', lg: 'block' }}
          w="ui.rail"
          flexShrink="0"
          px="3"
          pt="8"
          bg="ui.surface"
          borderRightWidth="ui.hair"
          borderColor="ui.border"
        >
          {/* Library and Trash, the Sets heading with its plus, then the sets: the rail's own rows. */}
          <RailRowShape label="20" />
          <RailRowShape label="16" />
          <HStack justify="space-between" px="3" pt="5" pb="2" mt="3">
            <Skeleton h="3" w="10" borderRadius="sm" ms="1" />
            <Skeleton h="5" w="5" borderRadius="sm" me="2" />
          </HStack>
          <Box h="5" />
          {['24', '20', '28'].map((w) => (
            <RailRowShape key={w} label={w} />
          ))}
        </Box>
        <Stack gap="6" flex="1" minW="0" px={{ base: '4', md: '6' }} py={{ base: '5', md: '6' }}>
          {/* The toolbar's row and the room its sticky bar keeps below it. */}
          <Box pb="3">
            <Flex gap="4" flexWrap="wrap" align="center" justify="space-between" minH="14">
              <Skeleton h="11" w="24" borderRadius="forge" />
              <Box ms="auto" display={{ base: 'block', lg: 'none' }}>
                <Skeleton h="11" w="36" borderRadius="forge" />
              </Box>
              <Flex flex={{ base: '1 1 100%', md: '1' }} minW="0" justify="flex-end">
                <Skeleton h="11" w={{ base: 'full', md: 'ui.searchGrid' }} maxW="full" borderRadius="forge" />
              </Flex>
            </Flex>
          </Box>
          <SkeletonTiles count={12} />
        </Stack>
      </Flex>
    </Card.Root>
  )
}
