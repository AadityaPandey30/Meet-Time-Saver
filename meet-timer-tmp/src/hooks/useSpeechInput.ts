import { useEffect, useRef, useState } from 'react'

interface SpeechRecognitionEventLike extends Event {
  results: SpeechRecognitionResultList
  resultIndex: number
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean
  interimResults: boolean
  lang: string
  start(): void
  stop(): void
  onend: (() => void) | null
  onerror: ((event: Event & { error?: string }) => void) | null
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionLike
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
}

export function useSpeechInput(onText: (text: string) => void) {
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const nextResultIndexRef = useRef(0)
  const [listening, setListening] = useState(false)
  const [requestingPermission, setRequestingPermission] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const supported =
    typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop()
    }
  }, [])

  async function requestMicrophonePermission() {
    if (!navigator.mediaDevices?.getUserMedia) return true
    setRequestingPermission(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach((track) => track.stop())
      return true
    } catch (reason) {
      const name = reason instanceof DOMException ? reason.name : ''
      setError(
        name === 'NotAllowedError' || name === 'SecurityError'
          ? 'Microphone access was denied. Allow it in Chrome and try again.'
          : 'Microphone could not be opened. Try again.',
      )
      return false
    } finally {
      setRequestingPermission(false)
    }
  }

  async function toggle() {
    if (!supported) return
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }

    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition
    if (!Recognition) return
    if (!(await requestMicrophonePermission())) return

    const recognition = new Recognition()
    setError(null)
    nextResultIndexRef.current = 0
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = navigator.language || 'en-US'
    recognition.onresult = (event) => {
      const firstChangedResult = Math.max(event.resultIndex, nextResultIndexRef.current)
      const finalWords: string[] = []
      for (let index = firstChangedResult; index < event.results.length; index += 1) {
        const result = event.results[index]
        if (result?.isFinal) {
          const transcript = result[0]?.transcript?.trim()
          if (transcript) finalWords.push(transcript)
          nextResultIndexRef.current = index + 1
        }
      }
      if (finalWords.length > 0) onText(finalWords.join(' '))
    }
    recognition.onerror = (event) => {
      setListening(false)
      const message =
        event.error === 'not-allowed' || event.error === 'service-not-allowed'
          ? 'Microphone access was denied. Allow it in Chrome site settings and try again.'
          : event.error === 'no-speech'
            ? 'No speech detected. Try again when you are ready.'
            : 'Voice input stopped. Try again.'
      setError(message)
    }
    recognition.onend = () => setListening(false)
    recognitionRef.current = recognition
    setListening(true)
    try {
      recognition.start()
    } catch {
      setListening(false)
      setError('Microphone could not start. Try again.')
    }
  }

  function openMicrophoneSettings() {
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
      void chrome.tabs.create({ url: 'chrome://settings/content/microphone' })
    }
  }

  const microphoneOrigin =
    typeof chrome !== 'undefined' && chrome.runtime?.getURL
      ? chrome.runtime.getURL('/')
      : window.location.origin

  return {
    supported,
    listening,
    requestingPermission,
    error,
    microphoneOrigin,
    toggle,
    openMicrophoneSettings,
  }
}
