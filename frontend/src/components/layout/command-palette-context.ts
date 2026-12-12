import { createContext, useContext } from 'react'

export const CommandPaletteContext = createContext<{ open: () => void }>({ open: () => {} })

export const useCommandPalette = () => useContext(CommandPaletteContext)
