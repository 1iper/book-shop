import { useMutation, type UseMutationOptions } from '@tanstack/react-query'
import { useRef } from 'react'

/**
 * useMutation, который не отправит второй запрос, пока идёт первый.
 * Одного disabled={isPending} мало: он появляется только после перерисовки.
 */
export function useAction<Data, Variables = void>(options: UseMutationOptions<Data, Error, Variables>) {
  const running = useRef(false)
  const mutation = useMutation({
    ...options,
    onSettled: (...args) => {
      running.current = false
      return options.onSettled?.(...args)
    },
  })
  return {
    ...mutation,
    mutate: (variables: Variables) => {
      if (running.current) return
      running.current = true
      mutation.mutate(variables)
    },
    reset: () => { if (!running.current) mutation.reset() },
  }
}
