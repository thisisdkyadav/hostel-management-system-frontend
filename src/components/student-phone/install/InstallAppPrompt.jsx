import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { CheckCircle2, Clock, Compass, Download, ExternalLink, KeyRound, Loader2, Menu, MoreHorizontal, MoreVertical, PlusSquare, Share, X } from "lucide-react"
import useSheetDrag from "../kit/useSheetDrag"
import useLayer, { isLayerOpen } from "../kit/useLayer"
import { isPhoneDevice } from "../phoneMode"
import { appOnPhone, checkInstalled, installPrompt, iosBrowser, isChrome, isStandalone, onAppInstalled, onInstallChange, openInApp, openInChrome, platform, runInstall } from "./pwaInstall"
import "./install-prompt.css"

const SHOW_AFTER_MS = 2500
// Coming back to a tab left in the background this long counts as opening the site again
// (Chrome restores old tabs without reloading them).
const REOPEN_AFTER_MS = 30 * 60 * 1000
// After the student accepts the install, Chrome still has to build the app, and its
// "installed" signals come too early. Wait this long before even checking, then
// offer Open app once the check says it's there (re-checking every so often).
const INSTALL_WAIT_MS = 2 * 60 * 1000
// The "Installing" sheet hides itself after this; it comes back with Open app.
const INSTALLING_AUTO_HIDE_MS = 10 * 1000
const INSTALL_RECHECK_MS = 30 * 1000
// Don't drop on top of something the student is doing; check again after this.
const BUSY_RETRY_MS = 4000

const somethingOpen = () => isLayerOpen() || Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'))

// Once per page load: moving between pages inside SMS doesn't bring it back.
let shownThisLoad = false

const shouldOffer = () => isPhoneDevice() && !isStandalone()

const share = <Share size={16} aria-label="Share" />
const addStep = (
  <li>
    Scroll down, choose <PlusSquare size={16} aria-hidden="true" /> <b>Add to Home Screen</b>, then <b>Add</b>
  </li>
)

/** Add-to-home-screen steps for each iPhone browser (Share is somewhere else in each). */
const IosSteps = ({ browser }) => {
  if (browser === "inapp")
    return (
      <ol className="iap-steps">
        <li>
          Open this page in <b>Safari</b>: tap <MoreHorizontal size={16} aria-label="more" /> or <Compass size={16} aria-label="Safari" /> and choose{" "}
          <b>Open in Safari</b>
        </li>
        <li>
          In Safari, tap {share} <b>Share</b>
        </li>
        {addStep}
      </ol>
    )
  const first = {
    chrome: (
      <>
        Tap {share} <b>Share</b> at the top right, next to the address
      </>
    ),
    edge: (
      <>
        Tap <MoreHorizontal size={16} aria-label="menu" /> at the bottom, then {share} <b>Share</b>
      </>
    ),
    firefox: (
      <>
        Tap <Menu size={16} aria-label="menu" /> at the bottom, then {share} <b>Share</b>
      </>
    ),
    safari: (
      <>
        Tap {share} <b>Share</b> in the toolbar (on newer iPhones, tap <MoreHorizontal size={16} aria-label="more" /> first)
      </>
    ),
  }[browser]
  return (
    <ol className="iap-steps">
      <li>{first}</li>
      {addStep}
    </ol>
  )
}

/** Why install: the app keeps you logged in far longer than the browser (server: 60 days vs 24 hours since last use). */
const LoginPerk = () => (
  <ul className="iap-perk" aria-label="How long you stay logged in">
    <li className="iap-perk__row iap-perk__row--app">
      <KeyRound size={18} aria-hidden="true" />
      <span>
        <b>App:</b> stay logged in for <strong>60 days</strong> after you last open it
      </span>
    </li>
    <li className="iap-perk__row">
      <Clock size={18} aria-hidden="true" />
      <span>
        <b>Browser:</b> logged out after <strong>24 hours</strong> without use
      </span>
    </li>
  </ul>
)

const appIcon = <img className="iap-icon" src="/pwa-192.png" alt="" width="56" height="56" />

/**
 * Phones only, students only (mounted from StudentLayout): after login, offer to
 * install the SMS app, or, when it's already installed, to open this in the app.
 * Shown each time the site is opened (a page load, or returning to a tab that sat in
 * the background for 30+ min); "Not now" only closes it for this visit.
 */
const InstallAppPrompt = () => {
  const [open, setOpen] = useState(false)
  const [installed, setInstalled] = useState(null) // true | false | null (unknown)
  const [canPrompt, setCanPrompt] = useState(() => Boolean(installPrompt()))
  const [openTried, setOpenTried] = useState(false)
  const [phase, setPhase] = useState(null) // null | "installing" | "ready"
  const phaseRef = useRef(null)
  const fallbackRef = useRef(0)
  const waitingRef = useRef(false)
  // "Not now" (or closing the sheet any way): nothing more until SMS is reopened.
  const dismissedRef = useRef(false)
  const toPhase = useCallback((next) => {
    phaseRef.current = next
    setPhase(next)
  }, [])
  // Show "Installing" (it hides itself after a few seconds); after INSTALL_WAIT_MS
  // check the app is really on the phone and only then bring the sheet back with
  // "Open app". Hiding it while installing doesn't stop this; "Not now" elsewhere does.
  const waitUntilOnPhone = useCallback(() => {
    if (dismissedRef.current || waitingRef.current || phaseRef.current === "ready") return
    waitingRef.current = true
    toPhase("installing")
    const check = async () => {
      if (dismissedRef.current) return
      const there = await appOnPhone() // null: this browser can't tell, so trust the wait
      if (dismissedRef.current) return
      if (there === false) {
        fallbackRef.current = window.setTimeout(check, INSTALL_RECHECK_MS)
        return
      }
      // Don't drop on top of something the student is doing.
      if (somethingOpen() && !document.querySelector(".iap-layer")) {
        fallbackRef.current = window.setTimeout(check, BUSY_RETRY_MS)
        return
      }
      waitingRef.current = false
      toPhase("ready")
      setOpenTried(false)
      setOpen(true)
    }
    window.clearTimeout(fallbackRef.current)
    fallbackRef.current = window.setTimeout(check, INSTALL_WAIT_MS)
  }, [toPhase])
  const os = platform()
  // Android browsers other than Chrome (Edge…) only add a shortcut that opens in
  // themselves: never offer Install there, send students to Chrome for it. Opening
  // an app already installed from Chrome works from them, so that stays.
  const otherAndroidBrowser = os === "android" && !isChrome()

  useEffect(() => {
    if (!shouldOffer()) return undefined
    let alive = true
    let timer = 0
    const offer = (delay = SHOW_AFTER_MS) => {
      window.clearTimeout(timer)
      timer = window.setTimeout(async () => {
        if (!alive || !shouldOffer()) return
        if (somethingOpen()) return offer(BUSY_RETRY_MS)
        const state = await checkInstalled()
        if (!alive || !shouldOffer()) return
        shownThisLoad = true
        dismissedRef.current = false // opened again: a past "Not now" no longer holds
        if (!waitingRef.current && phaseRef.current === "installing") toPhase(null)
        setInstalled(state)
        setCanPrompt(Boolean(installPrompt()))
        setOpenTried(false)
        setOpen(true)
      }, delay)
    }
    if (!shownThisLoad) offer()

    let hiddenAt = 0
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt > REOPEN_AFTER_MS) offer()
    }
    document.addEventListener("visibilitychange", onVisibility)
    const off = onInstallChange(async () => {
      setCanPrompt(Boolean(installPrompt()))
      setInstalled(await checkInstalled())
    })
    // The browser says installed, but the app may still be being built.
    const offInstalled = onAppInstalled(() => {
      setInstalled(true)
      waitUntilOnPhone()
    })
    return () => {
      alive = false
      window.clearTimeout(timer)
      window.clearTimeout(fallbackRef.current)
      document.removeEventListener("visibilitychange", onVisibility)
      off()
      offInstalled()
    }
  }, [waitUntilOnPhone, toPhase])

  const close = useCallback(() => {
    // While installing, closing only hides it: it comes back with Open app.
    if (phaseRef.current === "installing") return setOpen(false)
    dismissedRef.current = true
    waitingRef.current = false
    window.clearTimeout(fallbackRef.current)
    setOpen(false)
  }, [])
  // The Installing sheet counts down and hides itself (it comes back with Open app).
  const [hideIn, setHideIn] = useState(0) // seconds left
  useEffect(() => {
    if (!open || phase !== "installing") return undefined
    const hideAt = Date.now() + INSTALLING_AUTO_HIDE_MS
    const tick = () => {
      const left = Math.ceil((hideAt - Date.now()) / 1000)
      if (left <= 0) return setOpen(false)
      setHideIn(left)
    }
    tick()
    const timer = window.setInterval(tick, 250)
    return () => window.clearInterval(timer)
  }, [open, phase])
  const { sheetRef, backdropRef } = useSheetDrag(close, open)
  useLayer(close, sheetRef, open) // Back / Escape close it; focus stays inside

  if (!open) return null

  const install = async () => {
    if (!(await runInstall())) return
    waitUntilOnPhone()
  }

  const tryChrome = () => {
    openInChrome(window.location.pathname + window.location.search)
    window.setTimeout(() => {
      if (document.visibilityState === "visible") setOpenTried(true)
    }, 1500)
  }

  const tryOpen = () => {
    openInApp(window.location.pathname + window.location.search)
    // If we're still here a moment later, the system didn't hand it over.
    window.setTimeout(() => {
      if (document.visibilityState === "visible") setOpenTried(true)
    }, 1500)
  }

  let body
  if (phase === "installing") {
    body = (
      <>
        <div className="iap-head">
          {appIcon}
          <div>
            <h2 className="iap-title">Installing the SMS app…</h2>
            <p className="iap-text">This will take a while. Meanwhile, you can keep using SMS here in the browser.</p>
          </div>
        </div>
        <div className="iap-progress" role="status">
          <Loader2 size={20} className="iap-spin" aria-hidden="true" /> Installing
        </div>
        <div className="iap-actions">
          <p className="iap-note" aria-live="off">
            This closes by itself in <b>{hideIn} s</b>
          </p>
          <button type="button" className="iap-btn iap-btn--countdown" style={{ "--iap-countdown": `${INSTALLING_AUTO_HIDE_MS}ms` }} onClick={close}>
            <span>Use browser</span>
            <span className="iap-btn__secs" aria-hidden="true">
              {hideIn}
            </span>
          </button>
        </div>
      </>
    )
  } else if (phase === "ready") {
    body = (
      <>
        <div className="iap-head">
          {appIcon}
          <div>
            <h2 className="iap-title">
              <CheckCircle2 size={20} className="iap-done" aria-hidden="true" /> SMS app installed
            </h2>
            <p className="iap-text">It&apos;s on your home screen as <b>SMS - IITI</b>. Open it now to carry on there.</p>
          </div>
        </div>
        {openTried && <p className="iap-note">Didn&apos;t switch? Open <b>SMS - IITI</b> from your home screen.</p>}
        <div className="iap-actions">
          {os === "ios" ? (
            <p className="iap-note">Open <b>SMS - IITI</b> from your home screen.</p>
          ) : (
            <button type="button" className="iap-btn iap-btn--primary" onClick={tryOpen}>
              <ExternalLink size={18} /> Open app
            </button>
          )}
          <button type="button" className="iap-btn" onClick={close}>
            Stay in browser
          </button>
        </div>
      </>
    )
  } else if (installed === true) {
    body = (
      <>
        <div className="iap-head">
          {appIcon}
          <div>
            <h2 className="iap-title">You have the SMS app</h2>
            <p className="iap-text">It opens full screen. Continue there?</p>
          </div>
        </div>
        <LoginPerk />
        {openTried && <p className="iap-note">Didn't switch? Open <b>SMS - IITI</b> from your home screen.</p>}
        <div className="iap-actions">
          {os === "android" ? (
            <button type="button" className="iap-btn iap-btn--primary" onClick={tryOpen}>
              <ExternalLink size={18} /> Open in app
            </button>
          ) : (
            <p className="iap-note">Open <b>SMS - IITI</b> from your home screen.</p>
          )}
          <button type="button" className="iap-btn" onClick={close}>
            Stay in browser
          </button>
        </div>
      </>
    )
  } else if (otherAndroidBrowser) {
    // Even when this browser offers its own install, it only makes a shortcut
    // that opens back in this browser, so send students to Chrome.
    body = (
      <>
        <div className="iap-head">
          {appIcon}
          <div>
            <h2 className="iap-title">Get the SMS app</h2>
            <p className="iap-text">
              This browser can&apos;t install apps. Open SMS in <b>Chrome</b> to install it: one tap from your home screen, full screen.
            </p>
          </div>
        </div>
        <LoginPerk />
        <ol className="iap-steps">
          <li>
            Tap <b>Open in Chrome</b> and log in there
          </li>
          <li>
            Tap <b>Install app</b> when Chrome offers it
          </li>
        </ol>
        {openTried && <p className="iap-note">Didn&apos;t switch? Open Chrome and go to <b>{window.location.host}</b>.</p>}
        <div className="iap-actions">
          <button type="button" className="iap-btn iap-btn--primary" onClick={tryChrome}>
            <ExternalLink size={18} /> Open in Chrome
          </button>
          <button type="button" className="iap-btn" onClick={close}>
            Not now
          </button>
          {/* This browser can't tell whether Chrome installed the app, so always offer it. */}
          <button type="button" className="iap-link" onClick={tryOpen}>
            Already installed? Open in app
          </button>
        </div>
      </>
    )
  } else {
    const steps =
      os === "ios" ? (
        <IosSteps browser={iosBrowser()} />
      ) : (
        <ol className="iap-steps">
          <li>
            Tap the browser menu <MoreVertical size={16} aria-label="menu" />
          </li>
          <li>
            Choose <b>Install app</b> or <b>Add to Home screen</b>
          </li>
        </ol>
      )
    body = (
      <>
        <div className="iap-head">
          {appIcon}
          <div>
            <h2 className="iap-title">Get the SMS app</h2>
            <p className="iap-text">One tap from your home screen, full screen. Takes a few seconds.</p>
          </div>
        </div>
        <LoginPerk />
        {!canPrompt && steps}
        <div className="iap-actions">
          {canPrompt && (
            <button type="button" className="iap-btn iap-btn--primary" onClick={install}>
              <Download size={18} /> Install app
            </button>
          )}
          <button type="button" className="iap-btn" onClick={close}>
            Not now
          </button>
          {os === "android" && installed === null && !canPrompt && (
            <button type="button" className="iap-link" onClick={tryOpen}>
              Already installed? Open in app
            </button>
          )}
        </div>
        {openTried && <p className="iap-note">Didn&apos;t switch? Open <b>SMS - IITI</b> from your home screen, or install it with the steps above.</p>}
        {os === "ios" && <p className="iap-note">Already have it? Open <b>SMS - IITI</b> from your home screen.</p>}
      </>
    )
  }

  return createPortal(
    <div className="iap-layer" role="dialog" aria-modal="true" aria-label="SMS app">
      <div ref={backdropRef} className="iap-backdrop" onClick={close} />
      <div ref={sheetRef} tabIndex={-1} className="iap-sheet">
        <div className="iap-grip" aria-hidden="true" />
        <button type="button" className="iap-close" onClick={close} aria-label="Close">
          <X size={20} />
        </button>
        {body}
      </div>
    </div>,
    document.body
  )
}

export default InstallAppPrompt
