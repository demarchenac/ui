// @vitest-environment jsdom
import * as React from "react"
import { flushSync } from "react-dom"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, expect, test, vi } from "vitest"
import {
  createImageCropperController,
  ImageCropper,
  ImageCropperImage,
  ImageCropperViewport,
} from "../src/image-cropper"

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

let root: Root | undefined
afterEach(async () => {
  await React.act(async () => root?.unmount())
  root = undefined
  document.body.replaceChildren()
})

const initial = { x: 100, y: 60, width: 800, height: 480 }

test.each(["box", "frame"] as const)(
  "consecutive commands keep their order across a %s render",
  async (mode) => {
    const controller = createImageCropperController()
    const onCropCommit = vi.fn()
    const results: boolean[] = []
    function Editor() {
      const [crop, setCrop] =
        React.useState<React.ComponentProps<typeof ImageCropper>["crop"]>(
          initial
        )
      const [label, setLabel] = React.useState("A")
      function apply() {
        flushSync(() => setLabel("B"))
        results.push(
          controller.setCrop({ ...initial, y: 43 }),
          controller.flip()
        )
      }
      return (
        <>
          <button type="button" onClick={apply}>
            Apply
          </button>
          <ImageCropper
            src="photo.png"
            aria-label={label}
            controller={controller}
            crop={crop}
            mode={mode}
            onCropChange={setCrop}
            onCropCommit={onCropCommit}
          >
            <ImageCropperViewport>
              <ImageCropperImage alt="Photo" />
            </ImageCropperViewport>
          </ImageCropper>
        </>
      )
    }
    root = createRoot(document.body.appendChild(document.createElement("div")))
    await React.act(async () => root!.render(<Editor />))
    const image = document.querySelector("img")!
    Object.defineProperties(image, {
      naturalWidth: { value: 1000 },
      naturalHeight: { value: 600 },
    })
    await React.act(async () => {
      image.dispatchEvent(new Event("load"))
    })
    await React.act(async () => document.querySelector("button")!.click())
    expect(results).toEqual([true, true])
    expect(onCropCommit.mock.calls.map(([crop]) => crop)).toMatchObject([
      { y: 43, flipX: false },
      { y: 43, flipX: true },
    ])
    expect(controller.getCrop()).toMatchObject({ y: 43, flipX: true })
  }
)
