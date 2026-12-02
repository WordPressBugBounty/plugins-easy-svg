import { useEffect, useRef, useState } from 'react'
import { Box, Button, CloseButton, Dialog, FileUpload, Flex, Stack, Text } from '@chakra-ui/react'
import { __ } from '@wordpress/i18n'
import { mediaCanLoad, runHeld } from '../../held.js'
import { CHECKER, nameOf, readText, refOf, sanitizeSvg, scopeSvgIds } from './helpers.js'
import { Hold } from './widgets.jsx'

// One drawing beside the other, so the swap is seen before it is made.
function Drawing({ label, markup, src, scope }) {
  return (
    <Stack flex="1" minW="0" gap="2">
      <Text m="0" fontSize="ui.body" fontWeight="medium" color="ui.heading">{label}</Text>
      <Flex aspectRatio="1" align="center" justify="center" borderWidth="ui.hair" borderColor="ui.border" borderStyle="solid" borderRadius="forge" color="ui.heading" {...CHECKER}>
        {src ? (
          <Box as="img" src={src} alt="" boxSize="55%" objectFit="contain" />
        ) : markup ? (
          <Box boxSize="55%" aria-hidden="true" overflow="hidden" css={{ '& svg': { width: '100%', height: '100%' } }} dangerouslySetInnerHTML={{ __html: scopeSvgIds(sanitizeSvg(markup), scope) }} />
        ) : (
          <Text m="0" fontSize="ui.body" color="ui.muted">{__('No file chosen', 'easy-svg')}</Text>
        )}
      </Flex>
    </Stack>
  )
}

// The frame elements of the open dialogs, shared across instances on purpose: DetailsDialog's keepForMedia has no
// instance to ask. Each dialog adds and removes only its own. Kept after the frame closes: the
// dialogs see a click's pointerdown late, when the frame that took it has already closed, and that click must not close them either.
const frameBoxes = new Set()
const inFrame = (el) => !!el && [...frameBoxes].some((box) => box.contains(el))
// A click or Escape in the frame must not close the dialogs under it. Focus leaving for the frame
// and coming back as it closes is no reason to close either; both are modal, so focus only leaves for the frame.
export function keepForMedia(e) {
  if (inFrame(e.detail?.originalEvent?.target || e.target)) e.preventDefault()
}

export function ReplaceDialog({ ic, busy, onClose, replaceIcon, finalFocusEl }) {
  const mediaButton = useRef(null)
  // { markup } from a file, or { attachment, src } from the media library; src only draws the preview.
  const [choice, setChoice] = useState(null)
  const [why, setWhy] = useState('')
  const [sending, setSending] = useState(false)
  const open = !!ic
  const key = ic ? refOf(ic) : ''
  // A fresh start for every icon the dialog opens on.
  useEffect(() => {
    setChoice(null)
    setWhy('')
  }, [key])
  async function take(file) {
    setWhy('')
    if (!file) return
    try {
      setChoice({ markup: await readText(file) })
    } catch (e) {
      setWhy(e.message)
    }
  }
  const frameRef = useRef(null)
  const releaseRef = useRef(() => {})
  // The frame is made once per dialog and reopened; listeners never outlive the dialog.
  const boxRef = useRef(null)
  // Without this the frame's hidden .media-modal stays in the page for every dialog that was opened: frame.remove()
  // takes down the frame's own views, but the modal that holds it is a view of its own, appended to the body.
  // The frame is made again on the next use, so a closed dialog keeps nothing.
  const dropFrame = useRef(() => {})
  dropFrame.current = () => {
    releaseRef.current()
    if (boxRef.current) frameBoxes.delete(boxRef.current)
    const frame = frameRef.current
    frameRef.current = null
    if (!frame) return
    // Listeners first, so closing does not move focus; then close, which lifts the modal's body class and aria-hidden
    // marks (a no-op when the frame is already shut), and only then take the views down.
    frame.off()
    frame.close()
    frame.modal?.remove?.()
    frame.remove?.()
    boxRef.current = null
  }
  useEffect(() => {
    if (!open) dropFrame.current()
  }, [open])
  useEffect(() => () => dropFrame.current(), [])
  // Only the id travels: the server reads the file, so an offloaded library refuses in words, not a CORS error.
  async function fromMedia() {
    await runHeld()
    const media = window.wp && window.wp.media
    if (!media) return
    if (!frameRef.current) {
      const frame = media({
        title: __('Replace SVG', 'easy-svg'),
        button: { text: __('Replace', 'easy-svg') },
        library: { type: 'image/svg+xml' },
        multiple: false,
      })
      frame.on('open', () => frame.content.mode('browse'))
      frame.on('close', () => {
        releaseRef.current()
        // Back to the button that opened the frame, once the dialogs hold the page again.
        requestAnimationFrame(() => mediaButton.current?.focus())
      })
      frame.on('select', () => {
        const item = frame.state().get('selection').first()
        if (!item?.id) return
        setWhy('')
        setChoice({ attachment: item.id, src: item.get('url') || '' })
      })
      frameRef.current = frame
    }
    const frame = frameRef.current
    frame.open()
    const box = frame.modal?.$el?.[0] || null
    if (box) {
      boxRef.current = box
      frameBoxes.add(box)
    }
    // Only the frame's own box: the modal dialogs set pointer-events: none on the body, and the rest of the page stays inert.
    if (box) box.style.pointerEvents = 'auto'
    // A reopened frame leaves focus on the button, where Escape would miss the frame's own handler.
    requestAnimationFrame(() => {
      if (box && !inFrame(document.activeElement)) frame.modal?.focusManager?.focus?.()
    })
    // The dialogs' focus traps would pull focus out of the frame. Focus in it never reaches them; Tab is handed
    // to the frame's own focus manager instead, so it still wraps inside the frame.
    const keep = (e) => {
      if (!inFrame(e.target)) return
      if ('focusin' === e.type) {
        e.stopImmediatePropagation()
      } else if ('Tab' === e.key) {
        e.stopImmediatePropagation()
        if (false === frame.modal?.focusManager?.constrainTabbing?.(e)) e.preventDefault()
      }
    }
    releaseRef.current()
    window.addEventListener('focusin', keep, true)
    window.addEventListener('keydown', keep, true)
    releaseRef.current = () => {
      window.removeEventListener('focusin', keep, true)
      window.removeEventListener('keydown', keep, true)
      releaseRef.current = () => {}
    }
  }
  async function confirm() {
    if (sending || !choice) return
    setSending(true)
    setWhy('')
    try {
      await replaceIcon(ic, 'markup' in choice ? { markup: choice.markup } : { attachment: choice.attachment })
      setChoice(null)
      onClose()
    } catch (e) {
      setWhy(e.message)
    } finally {
      setSending(false)
    }
  }
  const close = () => {
    setChoice(null)
    setWhy('')
    onClose()
  }
  return (
    <Dialog.Root open={open} finalFocusEl={finalFocusEl} onOpenChange={(e) => (e.open ? null : close())} placement="center" modal onPointerDownOutside={keepForMedia} onFocusOutside={(e) => e.preventDefault()} onEscapeKeyDown={keepForMedia}>
      <Dialog.Backdrop />
      <Dialog.Positioner>
        <Dialog.Content data-replace-dialog borderRadius="forge" bg="ui.surface" maxW="ui.dialogMd" w="full" mx="4">
          <Hold open={open}>
            <Dialog.Header borderBottomWidth="ui.hair" borderColor="ui.border" py="4">
              <Dialog.Title fontSize="ui.xl" fontWeight="bold" color="ui.heading">{__('Replace SVG', 'easy-svg')}</Dialog.Title>
            </Dialog.Header>
            <Dialog.CloseTrigger asChild top="3" insetEnd="3">
              <CloseButton size="sm" aria-label={__('Close', 'easy-svg')} />
            </Dialog.CloseTrigger>
            <Dialog.Body py="5">
              <Stack gap="4">
                <Text m="0" fontSize="ui.body" color="ui.text" truncate>{ic ? nameOf(ic) : ''}</Text>
                <Flex gap="4">
                  <Drawing label={__('Current', 'easy-svg')} markup={ic?.content} scope="replace-old" />
                  <Drawing label={__('New', 'easy-svg')} markup={choice?.markup} src={choice?.src} scope="replace-new" />
                </Flex>
                <FileUpload.Root accept={['image/svg+xml', '.svg']} maxFiles={1} disabled={busy} alignItems="stretch" onFileAccept={(d) => take(d.files[0])} onFileReject={(d) => (d.files.length ? setWhy(__('Only SVG files.', 'easy-svg')) : null)}>
                  <FileUpload.HiddenInput />
                  <FileUpload.Dropzone disableClick role="group" aria-label={__('Drag an SVG here', 'easy-svg')} borderWidth="ui.drop" borderStyle="dashed" borderColor="ui.wpBorder" borderRadius="0" bg="transparent" px="4" py="6" minH="0" gap="3" _dragging={{ borderColor: 'ui.primary', bg: 'ui.ghostHover' }}>
                    <FileUpload.DropzoneContent gap="3">
                      <Text fontSize="ui.body" color="ui.text">{__('Drop files to upload', 'easy-svg')}</Text>
                      <Flex gap="3" wrap="wrap" justify="center">
                        <FileUpload.Trigger asChild>
                          <Button variant="outline" size="sm" disabled={busy}>{__('Upload', 'easy-svg')}</Button>
                        </FileUpload.Trigger>
                        {mediaCanLoad() ? (
                          <Button ref={mediaButton} variant="outline" size="sm" disabled={busy} onClick={(e) => { e.stopPropagation(); fromMedia() }}>
                            {__('Media Library', 'easy-svg')}
                          </Button>
                        ) : null}
                      </Flex>
                    </FileUpload.DropzoneContent>
                  </FileUpload.Dropzone>
                </FileUpload.Root>
                {why ? <Text m="0" role="alert" fontSize="ui.body" color="ui.bad">{why}</Text> : null}
              </Stack>
            </Dialog.Body>
            <Dialog.Footer gap="3" borderTopWidth="ui.hair" borderColor="ui.border" pt="4">
              <Button variant="outline" size="sm" onClick={close}>{__('Cancel', 'easy-svg')}</Button>
              <Button variant="solid" size="sm" colorPalette="brand" loading={sending} disabled={busy || !choice} onClick={confirm}>{__('Replace', 'easy-svg')}</Button>
            </Dialog.Footer>
          </Hold>
        </Dialog.Content>
      </Dialog.Positioner>
    </Dialog.Root>
  )
}
