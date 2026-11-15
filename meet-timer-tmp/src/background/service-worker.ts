/// <reference types="chrome" />

type OpenPanelMessage = { type: 'OPEN_SIDE_PANEL'; windowId?: number }
type ShowOverlayMessage = { type: 'SHOW_OVERLAY' }

type ExtensionMessage = OpenPanelMessage | ShowOverlayMessage

const isMeetTab = (url?: string): boolean => !!url && url.startsWith('https://meet.google.com/')

async function openSidePanelFor(windowId: number) {
  try {
    await chrome.sidePanel.open({ windowId })
  } catch (error) {
    console.warn('[MeetTime] sidePanel.open failed', error)
  }
}

async function showOverlayOnActiveMeetTab(): Promise<boolean> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id || !isMeetTab(tab.url)) return false
  await chrome.tabs.sendMessage(tab.id, { type: 'SHOW_OVERLAY' })
  return true
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error: unknown) => console.warn('[MeetTime] setPanelBehavior failed', error))
})

chrome.runtime.onMessage.addListener((message: ExtensionMessage | { type: 'SHOW_NOTIFICATION'; title: string; message: string }) => {
  if (message.type === 'SHOW_NOTIFICATION') {
    void chrome.notifications?.create({
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: message.title,
      message: message.message,
    })
  }
})

chrome.action.onClicked.addListener(async (tab) => {
  if (tab.windowId !== undefined) await openSidePanelFor(tab.windowId)
  if (isMeetTab(tab.url)) await chrome.tabs.sendMessage(tab.id!, { type: 'TOGGLE_OVERLAY' }).catch(() => {})
})

chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
  if (message.type === 'OPEN_SIDE_PANEL') {
    const windowId = message.windowId ?? sender.tab?.windowId
    if (windowId !== undefined) void openSidePanelFor(windowId)
    sendResponse({ ok: windowId !== undefined })
  }
  if (message.type === 'SHOW_OVERLAY') {
    void showOverlayOnActiveMeetTab()
      .then((ok) => sendResponse({ ok }))
      .catch(() => sendResponse({ ok: false }))
  }
  return true
})
