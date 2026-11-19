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

async function showOverlayOnActiveMeetTab(): Promise<{ ok: boolean; error?: string }> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id || !isMeetTab(tab.url)) {
    return { ok: false, error: 'Open MeetTime while a Google Meet tab is active.' }
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'SHOW_OVERLAY' })
    return { ok: true }
  } catch {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] })
      await chrome.tabs.sendMessage(tab.id, { type: 'SHOW_OVERLAY' })
      return { ok: true }
    } catch (error) {
      console.warn('[MeetTime] overlay injection failed', error)
      return { ok: false, error: 'Reload the Google Meet tab, then try Show floating timer again.' }
    }
  }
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
  if (isMeetTab(tab.url) && tab.id !== undefined) {
    await showOverlayOnActiveMeetTab()
  }
})

chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
  if (message.type === 'OPEN_SIDE_PANEL') {
    const windowId = message.windowId ?? sender.tab?.windowId
    if (windowId !== undefined) void openSidePanelFor(windowId)
    sendResponse({ ok: windowId !== undefined })
  }
  if (message.type === 'SHOW_OVERLAY') {
    void showOverlayOnActiveMeetTab()
      .then((response) => sendResponse(response))
      .catch(() => sendResponse({ ok: false, error: 'The floating timer could not be opened.' }))
  }
  return true
})
