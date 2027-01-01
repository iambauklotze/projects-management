import { createContext } from 'react'

export const ToastContext = createContext<{ push: (message: string, undo?: () => void) => void } | null>(null)
